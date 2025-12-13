"""
Smart folder-based classification prompts
Analyzes entire folder context for better understanding
"""

FOLDER_ANALYSIS_PROMPT = """你是一個智慧檔案分類助手。分析以下資料夾中的檔案列表。

資料夾路徑: {folder_path}
檔案列表:
{file_list}

請為每個檔案判斷：
1. file_type: 這個檔案是什麼（例如：SSL憑證、設定檔、原始碼、文件等）
2. project: 從路徑推斷這屬於哪個專案/項目（如果無法判斷則為 null）
3. purpose: 這個檔案的用途（簡短描述）
4. tags: 相關標籤，請使用繁體中文，每個標籤限2至4個字（例如：資安、設定、網頁、後端、前端、資料庫、憑證、金鑰、文件、測試、建置）
5. category: 歸類到以下其中一個類別：
   - work_docs (工作文件)
   - spreadsheets_finance (表格/財務)
   - presentations (簡報)
   - images (圖片)
   - videos (影片)
   - audio (音訊)
   - code (程式碼)
   - archives (壓縮檔)
   - apps_installers (安裝檔)
   - temp_cache (暫存/快取)
   - backups (備份)
   - certificates (憑證/安全)
   - config (設定檔)
   - data (資料檔)
   - unknown (無法判斷)

只輸出 JSON 陣列，格式如下：
[
  {{
    "filename": "檔案名稱",
    "file_type": "檔案類型",
    "project": "專案名稱或null",
    "purpose": "用途說明",
    "tags": ["標籤1", "標籤2"],
    "category": "類別",
    "confidence": 0.0-1.0
  }}
]
"""

TXT_CONTENT_PROMPT = """這個 .txt 檔案的內容如下（前500字）：

路徑: {file_path}
內容:
{content}

請判斷這個文字檔的用途和類型。輸出 JSON：
{{
  "file_type": "檔案類型",
  "purpose": "用途說明",
  "tags": ["tag1", "tag2"],
  "category": "類別",
  "confidence": 0.0-1.0
}}
"""


def format_folder_prompt(folder_path: str, filenames: list[str]) -> str:
    """Format prompt for folder-based batch analysis"""
    file_list = "\n".join(f"- {name}" for name in filenames)
    return FOLDER_ANALYSIS_PROMPT.format(
        folder_path=folder_path,
        file_list=file_list,
    )


def format_txt_content_prompt(file_path: str, content: str) -> str:
    """Format prompt for .txt file content analysis"""
    # Limit content to 500 chars
    truncated = content[:500] if len(content) > 500 else content
    return TXT_CONTENT_PROMPT.format(
        file_path=file_path,
        content=truncated,
    )
