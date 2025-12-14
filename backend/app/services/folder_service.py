"""
Smart Folder Analysis Service
Uses LM Studio's OpenAI-compatible API for folder-based file classification
"""
import json
import re
import httpx
from pathlib import Path
from typing import Optional

from app.prompts.folder_analysis import format_folder_prompt, format_txt_content_prompt


class SmartClassification:
    """Rich classification result with file_type, project, tags"""
    def __init__(
        self,
        path: str,
        filename: str,
        file_type: str,
        project: Optional[str],
        purpose: str,
        tags: list[str],
        category: str,
        confidence: float,
        llm_used: bool = True,
    ):
        self.path = path
        self.filename = filename
        self.file_type = file_type
        self.project = project
        self.purpose = purpose
        self.tags = tags
        self.category = category
        self.confidence = confidence
        self.llm_used = llm_used
    
    def to_dict(self) -> dict:
        return {
            "path": self.path,
            "filename": self.filename,
            "file_type": self.file_type,
            "project": self.project,
            "purpose": self.purpose,
            "tags": self.tags,
            "category": self.category,
            "confidence": self.confidence,
            "llm_used": self.llm_used,
        }


class FolderAnalysisService:
    """Service for smart folder-based file classification using LM Studio"""
    
    LM_STUDIO_BASE_URL = "http://localhost:1234/v1"
    
    def __init__(self, base_url: Optional[str] = None):
        """Initialize the service"""
        self.base_url = base_url or self.LM_STUDIO_BASE_URL
        self.client = httpx.Client(timeout=120.0)
        
        print(f"🖥️ Folder Analysis Service initialized (LM Studio)")
        print(f"🌐 Endpoint: {self.base_url}")
    
    def is_gpu_available(self) -> bool:
        """Check if LM Studio server is available"""
        try:
            response = self.client.get(f"{self.base_url}/models")
            return response.status_code == 200
        except Exception:
            return False
    
    # Adaptive batch settings
    INITIAL_BATCH_SIZE = 100  # Start optimistic
    BATCH_SIZE_STEP = 20      # Reduce by this amount on failure
    MIN_BATCH_SIZE = 10       # Don't go below this
    
    # Cache the last successful batch size
    _current_batch_size = INITIAL_BATCH_SIZE
    
    # Track discovered projects for consistency across batches
    _known_projects: set[str] = set()
    
    def analyze_folder(
        self,
        folder_path: str,
        filenames: list[str],
        file_paths: list[str],
    ) -> list[SmartClassification]:
        """Analyze all files in a folder using adaptive batch sizing"""
        if not filenames:
            return []
        
        # Clear known projects for new folder analysis
        FolderAnalysisService._known_projects.clear()
        
        # Use adaptive batch size
        batch_size = self._current_batch_size
        
        if len(filenames) <= batch_size:
            # Small enough for single batch
            return self._analyze_with_adaptive_retry(folder_path, filenames, file_paths)
        
        # Process in batches
        print(f"📦 Large folder ({len(filenames)} files), batch size: {batch_size}")
        all_results = []
        for i in range(0, len(filenames), batch_size):
            batch_names = filenames[i:i + batch_size]
            batch_paths = file_paths[i:i + batch_size]
            batch_num = i // batch_size + 1
            total_batches = (len(filenames) + batch_size - 1) // batch_size
            print(f"   Batch {batch_num}/{total_batches}: {len(batch_names)} files")
            results = self._analyze_with_adaptive_retry(folder_path, batch_names, batch_paths)
            all_results.extend(results)
        
        # Post-processing: fill in null projects based on discovered projects
        all_results = self._fill_missing_projects(all_results)
        
        return all_results
    
    def _fill_missing_projects(self, results: list[SmartClassification]) -> list[SmartClassification]:
        """Post-process results to fill in missing project names based on filename patterns"""
        if not FolderAnalysisService._known_projects:
            return results
        
        # Build a mapping of filename prefixes to projects
        project_prefixes = {}
        for result in results:
            if result.project:
                # Extract a prefix from the filename (first N characters or up to first number/date)
                prefix = self._extract_filename_prefix(result.filename)
                if prefix and len(prefix) >= 5:
                    project_prefixes[prefix] = result.project
        
        # Fill in missing projects
        for result in results:
            if not result.project:
                prefix = self._extract_filename_prefix(result.filename)
                if prefix:
                    # Try to find a matching project
                    for known_prefix, project in project_prefixes.items():
                        if prefix.startswith(known_prefix[:10]) or known_prefix.startswith(prefix[:10]):
                            result.project = project
                            break
        
        return results
    
    def _extract_filename_prefix(self, filename: str) -> str:
        """Extract a meaningful prefix from filename for matching"""
        # Remove extension
        name = filename.rsplit('.', 1)[0] if '.' in filename else filename
        # Find where the date/numbers start (often indicates variable part)
        match = re.search(r'[\d]{4}[-_]?\d', name)
        if match:
            prefix = name[:match.start()].strip('_- ')
            return prefix
        return name[:30]  # First 30 chars if no date pattern
    
    def _analyze_with_adaptive_retry(
        self,
        folder_path: str,
        filenames: list[str],
        file_paths: list[str],
    ) -> list[SmartClassification]:
        """Try to analyze, reducing batch size on failure"""
        current_names = filenames
        current_paths = file_paths
        
        while len(current_names) >= self.MIN_BATCH_SIZE:
            try:
                results = self._analyze_folder_batch(folder_path, current_names, current_paths)
                # Success! Update cached batch size if we had to reduce
                if len(current_names) < self._current_batch_size:
                    FolderAnalysisService._current_batch_size = len(current_names)
                    print(f"   ✅ Adjusted batch size to {len(current_names)}")
                return results
            except Exception as e:
                # Failure - reduce batch size and split
                new_size = max(len(current_names) - self.BATCH_SIZE_STEP, self.MIN_BATCH_SIZE)
                print(f"   ⚠️ Batch failed ({e}), reducing to {new_size} files")
                
                if len(current_names) <= self.MIN_BATCH_SIZE:
                    # Already at minimum, return error results
                    break
                
                # Split and process smaller batches
                all_results = []
                for i in range(0, len(filenames), new_size):
                    batch_names = filenames[i:i + new_size]
                    batch_paths = file_paths[i:i + new_size]
                    try:
                        results = self._analyze_folder_batch(folder_path, batch_names, batch_paths)
                        all_results.extend(results)
                        FolderAnalysisService._current_batch_size = new_size
                    except Exception as inner_e:
                        # Even smaller batch failed, return error for this batch
                        all_results.extend(self._create_error_results(batch_names, batch_paths, folder_path, str(inner_e)))
                return all_results
        
        # Minimum batch still failing
        return self._create_error_results(current_names, current_paths, folder_path, "Batch too small")
    
    def _create_error_results(self, filenames, file_paths, folder_path, error_msg):
        """Create error results for failed analysis"""
        return [
            SmartClassification(
                path=file_paths[i] if i < len(file_paths) else folder_path,
                filename=name,
                file_type="解析失敗",
                project=None,
                purpose=f"LLM 解析失敗: {error_msg[:40]}",
                tags=[],
                category="unknown",
                confidence=0.2,
                llm_used=True,
            )
            for i, name in enumerate(filenames)
        ]
    
    def _analyze_folder_batch(
        self,
        folder_path: str,
        filenames: list[str],
        file_paths: list[str],
    ) -> list[SmartClassification]:
        """Analyze a batch of files in a folder"""
        # Pass known projects to prompt for consistency
        known_projects_list = list(FolderAnalysisService._known_projects)[:10]
        prompt = format_folder_prompt(folder_path, filenames, known_projects_list)
        response = self._generate(prompt)
        
        try:
            results_data = self._parse_json_array(response)
            results = []
            
            for i, item in enumerate(results_data):
                path = file_paths[i] if i < len(file_paths) else folder_path
                project = item.get("project")
                
                # Track discovered projects for future batches
                if project and isinstance(project, str) and project.lower() != "null":
                    FolderAnalysisService._known_projects.add(project)
                
                results.append(SmartClassification(
                    path=path,
                    filename=item.get("filename", filenames[i] if i < len(filenames) else ""),
                    file_type=item.get("file_type", "未知"),
                    project=project if project and project.lower() != "null" else None,
                    purpose=item.get("purpose", ""),
                    tags=item.get("tags", []),
                    category=item.get("category", "unknown"),
                    confidence=float(item.get("confidence", 0.5)),
                    llm_used=True,
                ))
            
            return results
            
        except Exception as e:
            print(f"⚠️ Failed to parse folder analysis: {e}")
            print(f"   Response was: {response[:500]}")
            return [
                SmartClassification(
                    path=file_paths[i] if i < len(file_paths) else folder_path,
                    filename=name,
                    file_type="解析失敗",
                    project=None,
                    purpose=f"LLM 解析失敗: {str(e)[:50]}",
                    tags=[],
                    category="unknown",
                    confidence=0.2,
                    llm_used=True,
                )
                for i, name in enumerate(filenames)
            ]
    
    def analyze_txt_content(
        self,
        file_path: str,
        content: str,
    ) -> SmartClassification:
        """Analyze a .txt file by reading its content"""
        filename = Path(file_path).name
        prompt = format_txt_content_prompt(file_path, content)
        response = self._generate(prompt)
        
        try:
            result = self._parse_json_object(response)
            return SmartClassification(
                path=file_path,
                filename=filename,
                file_type=result.get("file_type", "文字檔"),
                project=result.get("project"),
                purpose=result.get("purpose", ""),
                tags=result.get("tags", []),
                category=result.get("category", "work_docs"),
                confidence=float(result.get("confidence", 0.6)),
                llm_used=True,
            )
        except Exception as e:
            print(f"⚠️ Failed to parse txt analysis: {e}")
            return SmartClassification(
                path=file_path,
                filename=filename,
                file_type="文字檔",
                project=None,
                purpose=f"內容分析失敗: {str(e)[:50]}",
                tags=[],
                category="work_docs",
                confidence=0.3,
                llm_used=True,
            )
    
    def _generate(self, prompt: str) -> str:
        """Generate LLM response via LM Studio API"""
        payload = {
            "messages": [
                {"role": "system", "content": "你是檔案分類助手。只輸出 JSON，不要其他文字。"},
                {"role": "user", "content": prompt},
            ],
            "max_tokens": 1024,
            "temperature": 0.1,
            "stream": False,
        }
        
        # Retry up to 3 times
        last_error = None
        for attempt in range(3):
            try:
                response = self.client.post(
                    f"{self.base_url}/chat/completions",
                    json=payload,
                )
                response.raise_for_status()
                data = response.json()
                return data["choices"][0]["message"]["content"]
            except Exception as e:
                last_error = e
                print(f"⚠️ LM Studio API error (attempt {attempt + 1}/3): {e}")
                if attempt < 2:
                    import time
                    time.sleep(1)  # Wait 1 second before retry
        
        raise RuntimeError(f"LM Studio API failed after 3 attempts: {last_error}")
    
    def _parse_json_array(self, response: str) -> list[dict]:
        """Parse JSON array from LLM response with repair logic"""
        response = response.strip()
        
        # Extract JSON array
        match = re.search(r'\[[\s\S]*\]', response)
        if match:
            json_str = match.group()
        else:
            json_str = response
        
        # Try direct parse first
        try:
            return json.loads(json_str)
        except json.JSONDecodeError:
            pass
        
        # Attempt repairs
        repaired = json_str
        # Remove trailing commas before ] or }
        repaired = re.sub(r',\s*]', ']', repaired)
        repaired = re.sub(r',\s*}', '}', repaired)
        # Fix unescaped newlines in strings
        repaired = repaired.replace('\n', '\\n')
        
        try:
            return json.loads(repaired)
        except json.JSONDecodeError:
            pass
        
        # Last resort: try to extract individual objects
        objects = []
        for obj_match in re.finditer(r'\{[^{}]*\}', json_str):
            try:
                obj = json.loads(obj_match.group())
                objects.append(obj)
            except:
                pass
        
        if objects:
            return objects
        
        raise json.JSONDecodeError("Could not parse JSON array", json_str, 0)
    
    def _parse_json_object(self, response: str) -> dict:
        """Parse JSON object from LLM response"""
        response = response.strip()
        
        match = re.search(r'\{[\s\S]*\}', response)
        if match:
            return json.loads(match.group())
        
        return json.loads(response)
    
    def __del__(self):
        """Cleanup"""
        if hasattr(self, 'client'):
            self.client.close()
