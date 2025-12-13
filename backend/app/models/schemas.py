"""
Pydantic schemas for API requests and responses
"""
from pydantic import BaseModel
from typing import Optional


class FileInfo(BaseModel):
    """Information about a single file"""
    path: str
    name: str
    ext: str
    size: int
    mtime: Optional[str] = None


class Classification(BaseModel):
    """Classification result for a file"""
    path: str
    category: str
    subcategory: Optional[str] = None
    confidence: float
    reasons: list[str]
    llm_used: bool = False


class ClassifyRequest(BaseModel):
    """Request to classify multiple files"""
    files: list[FileInfo]
    use_llm: bool = True  # Whether to use LLM for low-confidence results


class ClassifyResponse(BaseModel):
    """Response containing classification results"""
    results: list[Classification]
    total_files: int
    llm_classifications: int  # How many used LLM


class SingleClassifyRequest(BaseModel):
    """Request to classify a single file with LLM"""
    path: str
    name: str
    ext: str
    size: int
    force_llm: bool = True


class HealthResponse(BaseModel):
    """Health check response"""
    status: str
    llm_loaded: bool
    gpu_available: bool


# Available categories
CATEGORIES = {
    "work_docs": "工作文件",
    "spreadsheets_finance": "表格/財務",
    "presentations": "簡報",
    "images": "圖片",
    "videos": "影片",
    "audio": "音訊",
    "code": "程式碼",
    "archives": "壓縮檔",
    "apps_installers": "安裝檔",
    "temp_cache": "暫存/快取",
    "backups": "備份",
    "unknown": "未分類",
}
