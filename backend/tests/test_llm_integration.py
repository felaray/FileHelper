"""
LLM Integration test for project detection - writes output to file
"""
import sys
sys.path.insert(0, ".")

from app.prompts.project_detection import build_tree_text, format_project_detection_prompt
from app.services.folder_service import FolderAnalysisService
import json
import re


def test_llm_project_detection():
    """Test actual LLM project detection"""
    
    output_file = open("llm_test_result.txt", "w", encoding="utf-8")
    
    def log(msg):
        print(msg)
        output_file.write(msg + "\n")
    
    # Test folders
    folders = [
        'E:\\Dev\\344532', 
        'E:\\Dev\\BlazorApp1', 
        'E:\\Dev\\flutter', 
        'E:\\Dev\\AMB82'
    ]
    
    log("=" * 60)
    log("LLM Project Detection Test")
    log("=" * 60)
    
    # Step 1: Build tree text
    tree = build_tree_text(folders)
    log("\nInput tree structure:")
    log("-" * 40)
    log(tree)
    log("-" * 40)
    
    # Step 2: Format prompt
    prompt = format_project_detection_prompt(tree)
    log(f"\nPrompt length: {len(prompt)} chars")
    log("-" * 40)
    log(prompt)
    log("-" * 40)
    
    # Step 3: Load LLM and generate
    log("\nLoading LLM...")
    service = FolderAnalysisService()
    log("LLM loaded")
    
    # Generate response using the service's _generate method
    log("\nGenerating response...")
    response = service._generate(prompt)
    
    log("\n>>> RAW LLM RESPONSE <<<")
    log("-" * 40)
    log(response)
    log("-" * 40)
    
    # Step 4: Try to parse
    log("\nParsing response...")
    try:
        match = re.search(r'\[[\s\S]*\]', response)
        if match:
            projects = json.loads(match.group())
            log(f"Parsed {len(projects)} projects:")
            for p in projects:
                log(f"   - {p}")
        else:
            log("Could not find JSON array in response")
    except Exception as e:
        log(f"Parse error: {e}")
    
    log("\n" + "=" * 60)
    log("Test complete!")
    log("=" * 60)
    
    output_file.close()


if __name__ == "__main__":
    test_llm_project_detection()
