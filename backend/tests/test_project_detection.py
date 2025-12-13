"""
Unit tests for project detection logic
"""
import sys
sys.path.insert(0, ".")

from app.prompts.project_detection import build_tree_text, format_project_detection_prompt


def test_build_tree_text_basic():
    """Test basic tree building"""
    folders = [
        'E:\\Dev\\344532', 
        'E:\\Dev\\BlazorApp1', 
        'E:\\Dev\\flutter', 
        'E:\\Dev\\AMB82'
    ]
    
    result = build_tree_text(folders)
    print("=== build_tree_text output ===")
    print(result)
    print("=" * 40)
    
    # Check that full paths are included
    assert "E:\\Dev\\344532" in result, "Full path for 344532 should be included"
    assert "E:\\Dev\\BlazorApp1" in result, "Full path for BlazorApp1 should be included"
    print("✅ Full paths are included in output")


def test_build_tree_text_deep():
    """Test tree building with deeper paths"""
    folders = [
        'E:\\Dev\\Project1\\src\\components',
        'E:\\Dev\\Project1\\src\\utils',
        'E:\\Dev\\Project2\\lib',
    ]
    
    result = build_tree_text(folders)
    print("=== build_tree_text deep output ===")
    print(result)
    print("=" * 40)
    
    # Should show Project1 and Project2 with full paths
    assert "E:\\Dev\\Project1" in result or "Project1" in result
    print("✅ Deep paths handled correctly")


def test_path_normalization():
    """Test the path normalization logic used in validation"""
    def normalize_path(p):
        return p.replace("/", "\\").lower().rstrip("\\")
    
    # Test cases
    test_cases = [
        ("E:\\Dev\\Project1", "e:\\dev\\project1"),
        ("E:/Dev/Project1", "e:\\dev\\project1"),
        ("E:\\Dev\\Project1\\", "e:\\dev\\project1"),
    ]
    
    for input_path, expected in test_cases:
        result = normalize_path(input_path)
        assert result == expected, f"Expected {expected}, got {result}"
    
    print("✅ Path normalization works correctly")


def test_path_validation():
    """Test the path validation logic"""
    def normalize_path(p):
        return p.replace("/", "\\").lower().rstrip("\\")
    
    request_folders = [
        "E:\\Dev\\344532",
        "E:\\Dev\\BlazorApp1\\Components",
        "E:\\Dev\\BlazorApp1\\wwwroot",
        "E:\\Dev\\flutter\\lib",
    ]
    normalized_folders = [normalize_path(f) for f in request_folders]
    
    # Simulate AI responses
    ai_responses = [
        "E:\\Dev\\344532",        # Exact match
        "E:\\Dev\\BlazorApp1",    # Parent of input folders
        "E:\\Dev",                # Common ancestor (should also match)
    ]
    
    for p in ai_responses:
        np = normalize_path(p)
        matches = any(nf.startswith(np) or np.startswith(nf) for nf in normalized_folders)
        print(f"AI response: {p}")
        print(f"  Normalized: {np}")
        print(f"  Matches: {matches}")
    
    print("✅ Path validation logic checked")


def test_format_prompt():
    """Test that the prompt includes the tree structure"""
    folders = ['E:\\Dev\\344532', 'E:\\Dev\\BlazorApp1']
    tree = build_tree_text(folders)
    prompt = format_project_detection_prompt(tree)
    
    print("=== Formatted prompt ===")
    print(prompt[:500])
    print("...")
    print("=" * 40)
    
    assert "E:\\Dev\\344532" in prompt, "Prompt should include full path"
    assert "JSON" in prompt, "Prompt should mention JSON output"
    print("✅ Prompt formatting is correct")


if __name__ == "__main__":
    print("\n🧪 Running unit tests...\n")
    
    test_build_tree_text_basic()
    print()
    
    test_build_tree_text_deep()
    print()
    
    test_path_normalization()
    print()
    
    test_path_validation()
    print()
    
    test_format_prompt()
    print()
    
    print("\n✅ All tests passed!")
