"""
Smart Folder Analysis Service
Analyzes files in folder context for better classification
"""
import json
import re
import torch
from pathlib import Path
from typing import Optional
from transformers import AutoModelForCausalLM, AutoTokenizer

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
    """Service for smart folder-based file classification"""
    
    DEFAULT_MODEL = "Qwen/Qwen2.5-3B-Instruct"
    
    def __init__(self, model_name: Optional[str] = None):
        """Initialize the service and load the model"""
        self.model_name = model_name or self.DEFAULT_MODEL
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        
        print(f"📦 Loading model: {self.model_name}")
        print(f"🎮 Device: {self.device}")
        
        if self.device == "cuda":
            print(f"🎮 GPU: {torch.cuda.get_device_name(0)}")
            print(f"💾 VRAM: {torch.cuda.get_device_properties(0).total_memory / 1024**3:.1f} GB")
        
        self.tokenizer = AutoTokenizer.from_pretrained(
            self.model_name,
            trust_remote_code=True,
        )
        
        self.model = AutoModelForCausalLM.from_pretrained(
            self.model_name,
            torch_dtype=torch.float16 if self.device == "cuda" else torch.float32,
            device_map="auto",
            trust_remote_code=True,
        )
        
        print(f"✅ Model loaded successfully!")
    
    def is_gpu_available(self) -> bool:
        return self.device == "cuda"
    
    def analyze_folder(
        self,
        folder_path: str,
        filenames: list[str],
        file_paths: list[str],
    ) -> list[SmartClassification]:
        """
        Analyze all files in a folder in one LLM call
        
        Args:
            folder_path: The folder path
            filenames: List of filenames in the folder
            file_paths: Full paths for each file
            
        Returns:
            List of SmartClassification results
        """
        if not filenames:
            return []
        
        # Format the prompt
        prompt = format_folder_prompt(folder_path, filenames)
        
        # Generate response
        response = self._generate(prompt)
        
        # Parse results
        try:
            results_data = self._parse_json_array(response)
            results = []
            
            for i, item in enumerate(results_data):
                path = file_paths[i] if i < len(file_paths) else folder_path
                results.append(SmartClassification(
                    path=path,
                    filename=item.get("filename", filenames[i] if i < len(filenames) else ""),
                    file_type=item.get("file_type", "未知"),
                    project=item.get("project"),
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
            # Return basic results on error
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
        """
        Analyze a .txt file by reading its content
        
        Args:
            file_path: Path to the file
            content: Text content of the file
            
        Returns:
            SmartClassification result
        """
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
        """Generate LLM response"""
        messages = [
            {"role": "system", "content": "你是檔案分類助手。只輸出 JSON，不要其他文字。"},
            {"role": "user", "content": prompt},
        ]
        
        text = self.tokenizer.apply_chat_template(
            messages,
            tokenize=False,
            add_generation_prompt=True,
        )
        
        model_inputs = self.tokenizer([text], return_tensors="pt").to(self.device)
        
        with torch.no_grad():
            generated_ids = self.model.generate(
                **model_inputs,
                max_new_tokens=1024,  # Increased for larger folder outputs
                temperature=0.1,
                do_sample=False,
                pad_token_id=self.tokenizer.eos_token_id,
            )
        
        generated_ids = [
            output_ids[len(input_ids):]
            for input_ids, output_ids in zip(model_inputs.input_ids, generated_ids)
        ]
        
        return self.tokenizer.batch_decode(generated_ids, skip_special_tokens=True)[0]
    
    def _parse_json_array(self, response: str) -> list[dict]:
        """Parse JSON array from LLM response"""
        response = response.strip()
        
        # Try to find JSON array
        match = re.search(r'\[[\s\S]*\]', response)
        if match:
            return json.loads(match.group())
        
        return json.loads(response)
    
    def _parse_json_object(self, response: str) -> dict:
        """Parse JSON object from LLM response"""
        response = response.strip()
        
        match = re.search(r'\{[\s\S]*\}', response)
        if match:
            return json.loads(match.group())
        
        return json.loads(response)
    
    def __del__(self):
        """Cleanup"""
        if hasattr(self, 'model'):
            del self.model
        if hasattr(self, 'tokenizer'):
            del self.tokenizer
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
