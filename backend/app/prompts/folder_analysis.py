"""
Smart folder-based classification prompts
Analyzes entire folder context for better understanding
"""

FOLDER_ANALYSIS_PROMPT = """你是一個智慧檔案分類助手。分析以下資料夾中的檔案列表。

資料夾路徑: {folder_path}
{known_projects_section}
檔案列表:
{file_list}

請為每個檔案判斷：
1. file_type: 這個檔案是什麼（例如：螢幕截圖、遊戲錄影、設定檔、原始碼等）
2. project: 從檔案名推斷所屬專案/遊戲（優先使用已知專案名稱，如果無法判斷則為 null）
3. purpose: 這個檔案的用途（簡短描述）
4. tags: 相關標籤，繁體中文，2-4字（如：遊戲、螢幕、快照、截圖、錄影）
5. category: 類別（images/videos/audio/code/work_docs/config/data/unknown）

重要：相同遊戲/專案的檔案請使用相同的 project 名稱。

只輸出 JSON 陣列：
[{{"filename":"","file_type":"","project":null,"purpose":"","tags":[],"category":"","confidence":0.9}}]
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


def format_folder_prompt(folder_path: str, filenames: list[str], known_projects: list[str] = None) -> str:
    """Format prompt for folder-based batch analysis"""
    file_list = "\n".join(f"- {name}" for name in filenames)
    
    # Add known projects section if available
    if known_projects and len(known_projects) > 0:
        projects_str = ", ".join(known_projects[:10])  # Limit to 10
        known_projects_section = f"已知專案名稱（請盡量使用這些名稱）: {projects_str}"
    else:
        known_projects_section = ""
    
    return FOLDER_ANALYSIS_PROMPT.format(
        folder_path=folder_path,
        file_list=file_list,
        known_projects_section=known_projects_section,
    )


def format_txt_content_prompt(file_path: str, content: str) -> str:
    """Format prompt for .txt file content analysis"""
    # Limit content to 500 chars
    truncated = content[:500] if len(content) > 500 else content
    return TXT_CONTENT_PROMPT.format(
        file_path=file_path,
        content=truncated,
    )
