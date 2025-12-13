"""
Prompts for file classification using LLM
"""

CATEGORIES_DESCRIPTION = """
可用分類：
- work_docs: 工作文件 (doc, docx, pdf, md, txt 等)
- spreadsheets_finance: 表格/財務 (xlsx, csv, 發票, 報表等)
- presentations: 簡報 (pptx, key, odp 等)
- images: 圖片 (png, jpg, gif, svg, webp 等)
- videos: 影片 (mp4, mov, mkv, avi 等)
- audio: 音訊 (mp3, wav, m4a, flac 等)
- code: 程式碼 (ts, js, py, cs, go, java 等)
- archives: 壓縮檔 (zip, 7z, rar, tar.gz 等)
- apps_installers: 安裝檔 (exe, msi, dmg, apk 等)
- temp_cache: 暫存/快取 (tmp, cache, node_modules, __pycache__ 等)
- backups: 備份 (bak, backup, 包含日期的備份檔等)
- unknown: 無法判斷時使用
"""

PATH_ANALYSIS_PROMPT = """你是一個檔案分類助手。請分析以下檔案的路徑、檔名和副檔名，判斷這個檔案最可能屬於哪個分類。

檔案資訊：
- 完整路徑: {path}
- 檔案名稱: {filename}
- 副檔名: {extension}
- 檔案大小: {size} bytes

{categories}

請仔細分析路徑中的資料夾名稱，它們通常會透露檔案的用途。例如：
- 「發票」「報稅」「財務」→ spreadsheets_finance
- 「工作」「專案」「報告」→ work_docs
- 「截圖」「照片」「圖片」→ images
- 「下載」「Downloads」單獨出現 → 需要看檔案本身類型
- 「node_modules」「.cache」「temp」→ temp_cache

請用以下 JSON 格式回答（只輸出 JSON，不要其他文字）：
{{"category": "分類名稱", "confidence": 0.0到1.0的數字, "reason": "判斷原因"}}
"""

BATCH_ANALYSIS_PROMPT = """你是一個檔案分類助手。請分析以下檔案列表，為每個檔案判斷分類。

{categories}

檔案列表：
{file_list}

請用以下 JSON 格式回答（只輸出 JSON 陣列，不要其他文字）：
[
  {{"path": "檔案路徑", "category": "分類名稱", "confidence": 0.0到1.0, "reason": "判斷原因"}},
  ...
]
"""


def format_path_prompt(path: str, filename: str, extension: str, size: int) -> str:
    """Format the path analysis prompt with file info"""
    return PATH_ANALYSIS_PROMPT.format(
        path=path,
        filename=filename,
        extension=extension,
        size=size,
        categories=CATEGORIES_DESCRIPTION,
    )


def format_batch_prompt(files: list[dict]) -> str:
    """Format the batch analysis prompt with file list"""
    file_list = "\n".join(
        f"- {f['path']} (副檔名: {f['ext']}, 大小: {f['size']} bytes)"
        for f in files
    )
    return BATCH_ANALYSIS_PROMPT.format(
        categories=CATEGORIES_DESCRIPTION,
        file_list=file_list,
    )
