"""
Smart Folder Analysis Router - API endpoints for folder-based classification
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from pathlib import Path
from collections import defaultdict

router = APIRouter()

# Global service instance (will be set by main.py)
folder_service = None


class FolderAnalyzeRequest(BaseModel):
    """Request to analyze files grouped by folder"""
    files: list[dict]  # List of {path, name, ext, size}


class SmartClassificationResult(BaseModel):
    """Rich classification result"""
    path: str
    filename: str
    file_type: str
    project: str | None
    purpose: str
    tags: list[str]
    category: str
    confidence: float
    llm_used: bool


class FolderAnalyzeResponse(BaseModel):
    """Response with all classifications"""
    results: list[SmartClassificationResult]
    folders_processed: int
    total_files: int


def get_folder_service():
    """Get the global folder service instance"""
    if folder_service is None:
        raise HTTPException(status_code=503, detail="Folder service not initialized")
    return folder_service


@router.post("/analyze", response_model=FolderAnalyzeResponse)
async def analyze_by_folders(request: FolderAnalyzeRequest) -> FolderAnalyzeResponse:
    """
    Smart folder-based analysis
    Groups files by folder and analyzes each folder in one LLM call
    """
    service = get_folder_service()
    
    # Group files by folder
    folder_files: dict[str, list[dict]] = defaultdict(list)
    for file in request.files:
        folder = str(Path(file["path"]).parent)
        folder_files[folder].append(file)
    
    all_results = []
    
    # Analyze each folder
    for folder_path, files in folder_files.items():
        filenames = [f["name"] for f in files]
        file_paths = [f["path"] for f in files]
        
        # Check for .txt files that need content analysis
        txt_files = [f for f in files if f.get("ext", "").lower() == ".txt"]
        other_files = [f for f in files if f.get("ext", "").lower() != ".txt"]
        
        # Analyze non-txt files as a batch
        if other_files:
            other_names = [f["name"] for f in other_files]
            other_paths = [f["path"] for f in other_files]
            
            results = service.analyze_folder(folder_path, other_names, other_paths)
            all_results.extend([r.to_dict() for r in results])
        
        # Analyze .txt files individually with content (special handling)
        for txt_file in txt_files:
            try:
                # Read first 500 chars of content
                txt_path = Path(txt_file["path"])
                if txt_path.exists() and txt_path.stat().st_size < 100000:  # Only read if < 100KB
                    content = txt_path.read_text(encoding="utf-8", errors="ignore")[:500]
                    result = service.analyze_txt_content(txt_file["path"], content)
                    all_results.append(result.to_dict())
                else:
                    # Too large or doesn't exist, analyze by name only
                    results = service.analyze_folder(folder_path, [txt_file["name"]], [txt_file["path"]])
                    all_results.extend([r.to_dict() for r in results])
            except Exception as e:
                print(f"⚠️ Failed to read txt file: {e}")
                # Fallback to name-only analysis
                results = service.analyze_folder(folder_path, [txt_file["name"]], [txt_file["path"]])
                all_results.extend([r.to_dict() for r in results])
    
    return FolderAnalyzeResponse(
        results=all_results,
        folders_processed=len(folder_files),
        total_files=len(all_results),
    )


class SingleFolderRequest(BaseModel):
    """Request to analyze a single folder"""
    folder_path: str
    filenames: list[str]


@router.post("/analyze-single-folder")
async def analyze_single_folder(request: SingleFolderRequest):
    """
    Analyze a single folder with given filenames
    Useful for streaming/progressive analysis
    """
    service = get_folder_service()
    
    # Construct full paths
    folder = Path(request.folder_path)
    file_paths = [str(folder / name) for name in request.filenames]
    
    results = service.analyze_folder(request.folder_path, request.filenames, file_paths)
    
    return {
        "folder": request.folder_path,
        "results": [r.to_dict() for r in results],
    }

