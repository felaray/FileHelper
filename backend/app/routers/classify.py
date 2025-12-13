"""
Classification router - API endpoints for file classification
"""
from fastapi import APIRouter, Depends, HTTPException
from typing import Annotated

from app.models.schemas import (
    FileInfo,
    Classification,
    ClassifyRequest,
    ClassifyResponse,
    SingleClassifyRequest,
)
from app.services.llm_service import LLMService

router = APIRouter()


def get_llm_service() -> LLMService:
    """Get the global LLM service instance"""
    from app.main import llm_service
    if llm_service is None:
        raise HTTPException(status_code=503, detail="LLM service not initialized")
    return llm_service


# Extension to category mapping for quick rule-based classification
EXTENSION_MAP = {
    # Work documents
    ".doc": "work_docs", ".docx": "work_docs", ".pdf": "work_docs",
    ".md": "work_docs", ".txt": "work_docs", ".rtf": "work_docs",
    ".odt": "work_docs",
    
    # Spreadsheets / Finance
    ".xlsx": "spreadsheets_finance", ".xls": "spreadsheets_finance",
    ".csv": "spreadsheets_finance", ".ods": "spreadsheets_finance",
    
    # Presentations
    ".pptx": "presentations", ".ppt": "presentations",
    ".key": "presentations", ".odp": "presentations",
    
    # Images
    ".png": "images", ".jpg": "images", ".jpeg": "images",
    ".gif": "images", ".webp": "images", ".svg": "images",
    ".bmp": "images", ".ico": "images", ".tiff": "images",
    ".psd": "images", ".ai": "images",
    
    # Videos
    ".mp4": "videos", ".mov": "videos", ".mkv": "videos",
    ".avi": "videos", ".wmv": "videos", ".flv": "videos",
    ".webm": "videos", ".m4v": "videos",
    
    # Audio
    ".mp3": "audio", ".wav": "audio", ".m4a": "audio",
    ".flac": "audio", ".aac": "audio", ".ogg": "audio",
    ".wma": "audio",
    
    # Code
    ".ts": "code", ".js": "code", ".py": "code",
    ".cs": "code", ".go": "code", ".java": "code",
    ".cpp": "code", ".c": "code", ".h": "code",
    ".rs": "code", ".swift": "code", ".kt": "code",
    ".rb": "code", ".php": "code", ".vue": "code",
    ".jsx": "code", ".tsx": "code", ".json": "code",
    ".yaml": "code", ".yml": "code", ".xml": "code",
    ".html": "code", ".css": "code", ".scss": "code",
    ".sql": "code", ".sh": "code", ".bat": "code",
    ".ps1": "code",
    
    # Archives
    ".zip": "archives", ".7z": "archives", ".rar": "archives",
    ".tar": "archives", ".gz": "archives", ".bz2": "archives",
    ".xz": "archives",
    
    # Apps / Installers
    ".exe": "apps_installers", ".msi": "apps_installers",
    ".dmg": "apps_installers", ".pkg": "apps_installers",
    ".deb": "apps_installers", ".rpm": "apps_installers",
    ".apk": "apps_installers", ".app": "apps_installers",
    
    # Temp / Cache
    ".tmp": "temp_cache", ".cache": "temp_cache",
    ".log": "temp_cache",
    
    # Backups
    ".bak": "backups", ".backup": "backups",
    ".old": "backups",
    
    # Certificates / Security
    ".crt": "certificates", ".cer": "certificates", ".pem": "certificates",
    ".key": "certificates", ".p12": "certificates", ".pfx": "certificates",
    ".csr": "certificates", ".ca-bundle": "certificates",
}

# Path keywords that indicate specific categories
# Note: keywords should be specific to avoid false matches
PATH_KEYWORDS = {
    "spreadsheets_finance": [
        "invoice", "發票", "receipt", "收據", "tax", "報稅", "財務",
        "finance", "accounting", "會計", "報表", "salary", "薪資",
    ],
    "work_docs": [
        "work", "工作", "project", "專案", "report", "報告",
        "document", "文件", "meeting", "會議", "contract", "合約",
    ],
    "images": [
        "photo", "照片", "picture", "圖片", "screenshot", "截圖",
        "image", "wallpaper", "桌布", "avatar", "頭像",
    ],
    "temp_cache": [
        "node_modules", "__pycache__", ".cache", "temp", "tmp",
        "cache", "logs", ".git", ".vscode",
    ],
    "backups": [
        "backup", "備份", "archive", "old", "舊版",
    ],
    "code": [
        # More specific patterns - use directory separators to avoid false matches
        "\\src\\", "/src/", "\\lib\\", "/lib/", "\\packages\\", "/packages/",
        "\\components\\", "/components/", "\\utils\\", "/utils/",
    ],
    "certificates": [
        "ssl", "tls", "cert", "憑證", "certificate", "security",
    ],
}


def classify_by_rules(file: FileInfo) -> Classification:
    """
    Quick rule-based classification without LLM
    Returns classification with confidence based on rule strength
    """
    ext = file.ext.lower()
    path_lower = file.path.lower()
    
    reasons = []
    category = "unknown"
    confidence = 0.0
    
    # Check extension first - high confidence for known extensions
    if ext in EXTENSION_MAP:
        category = EXTENSION_MAP[ext]
        confidence = 0.85  # High confidence for known extensions
        reasons.append(f"副檔名 {ext} → {category}")
    
    # Check path keywords for higher confidence
    for cat, keywords in PATH_KEYWORDS.items():
        for keyword in keywords:
            if keyword.lower() in path_lower:
                # Path keyword match increases confidence
                if category == cat:
                    confidence = min(confidence + 0.2, 0.9)
                    reasons.append(f"路徑包含「{keyword}」")
                elif category == "unknown":
                    category = cat
                    confidence = 0.5
                    reasons.append(f"路徑包含「{keyword}」→ {cat}")
                break
    
    # If still unknown, set low confidence
    if category == "unknown":
        confidence = 0.2
        reasons.append("無法透過規則判斷")
    
    return Classification(
        path=file.path,
        category=category,
        confidence=confidence,
        reasons=reasons,
        llm_used=False,
    )


@router.post("/classify", response_model=ClassifyResponse)
async def classify_files(
    request: ClassifyRequest,
    llm: Annotated[LLMService, Depends(get_llm_service)],
) -> ClassifyResponse:
    """
    Classify multiple files
    Uses rule-based classification first, then LLM for low-confidence results
    """
    results = []
    llm_count = 0
    
    for file in request.files:
        # First try rule-based classification
        result = classify_by_rules(file)
        
        # If confidence is low and LLM is enabled, use LLM
        if request.use_llm and result.confidence < 0.7:
            try:
                llm_result = llm.classify_path(
                    path=file.path,
                    filename=file.name,
                    ext=file.ext,
                    size=file.size,
                )
                # Merge reasons
                llm_result.reasons = result.reasons + llm_result.reasons
                result = llm_result
                llm_count += 1
            except Exception as e:
                # Keep rule-based result if LLM fails
                result.reasons.append(f"LLM 分析失敗: {str(e)}")
        
        results.append(result)
    
    return ClassifyResponse(
        results=results,
        total_files=len(results),
        llm_classifications=llm_count,
    )


@router.post("/classify/single", response_model=Classification)
async def classify_single(
    request: SingleClassifyRequest,
    llm: Annotated[LLMService, Depends(get_llm_service)],
) -> Classification:
    """
    Classify a single file, optionally forcing LLM usage
    """
    file = FileInfo(
        path=request.path,
        name=request.name,
        ext=request.ext,
        size=request.size,
    )
    
    if request.force_llm:
        # Use LLM directly
        return llm.classify_path(
            path=file.path,
            filename=file.name,
            ext=file.ext,
            size=file.size,
        )
    else:
        # Use rule-based with LLM fallback
        result = classify_by_rules(file)
        if result.confidence < 0.7:
            llm_result = llm.classify_path(
                path=file.path,
                filename=file.name,
                ext=file.ext,
                size=file.size,
            )
            llm_result.reasons = result.reasons + llm_result.reasons
            return llm_result
        return result


@router.post("/classify/rules-only", response_model=ClassifyResponse)
async def classify_rules_only(request: ClassifyRequest) -> ClassifyResponse:
    """
    Classify files using rules only (no LLM)
    Faster but less accurate for ambiguous cases
    """
    results = [classify_by_rules(file) for file in request.files]
    
    return ClassifyResponse(
        results=results,
        total_files=len(results),
        llm_classifications=0,
    )
