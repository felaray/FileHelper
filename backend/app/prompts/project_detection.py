"""
Project Detection Prompts - Analyze folder structure to identify meaningful groupings
"""

PROJECT_DETECTION_PROMPT = """請列出以下目錄結構中所有「第一層資料夾」作為分組單位。

規則：
1. 選擇根目錄下的所有直接子資料夾
2. 不要選擇這些資料夾的子資料夾
3. 每個第一層資料夾都是一個獨立的分組

目錄結構：
{tree_structure}

只輸出 JSON 陣列，包含所有第一層資料夾的完整路徑：
["path1", "path2", ...]
"""


def format_project_detection_prompt(tree_structure: str) -> str:
    """Format prompt for project detection"""
    return PROJECT_DETECTION_PROMPT.format(tree_structure=tree_structure)


def build_tree_text(folders: list[str], max_depth: int = 3, max_items: int = 50) -> str:
    """
    Build a list of folder paths for AI to analyze.
    
    Args:
        folders: List of folder paths
        max_depth: Maximum depth from scan root
        max_items: Maximum items to include
    
    Returns:
        Formatted folder list string
    """
    if not folders:
        return "(empty)"
    
    # Find common root prefix
    sorted_folders = sorted(folders)
    first = sorted_folders[0].replace("/", "\\").split("\\")
    
    # Find minimum common prefix length
    min_prefix = len(first)
    for folder in sorted_folders[1:]:
        parts = folder.replace("/", "\\").split("\\")
        for i in range(min(len(first), len(parts))):
            if i >= min_prefix:
                break
            if first[i] != parts[i]:
                min_prefix = i
                break
    
    # Collect unique folders at each depth level
    result_folders = set()
    
    for folder in sorted_folders:
        parts = folder.replace("/", "\\").split("\\")
        
        # Add folders at each depth level up to max_depth
        for d in range(1, max_depth + 1):
            depth_index = min_prefix + d
            if depth_index <= len(parts):
                path = "\\".join(parts[:depth_index])
                result_folders.add(path)
    
    # Sort and limit
    sorted_results = sorted(result_folders)
    if len(sorted_results) > max_items:
        sorted_results = sorted_results[:max_items]
    
    # Format as a simple list with full paths
    lines = []
    root = "\\".join(first[:min_prefix])
    lines.append(f"根目錄: {root}")
    lines.append("")
    lines.append("資料夾列表:")
    
    for path in sorted_results:
        # Show relative part for readability, but full path in parentheses
        relative = path[len(root):].lstrip("\\")
        depth = relative.count("\\")
        indent = "  " * depth
        name = path.split("\\")[-1]
        lines.append(f"{indent}- {name}  ({path})")
    
    return "\n".join(lines)
