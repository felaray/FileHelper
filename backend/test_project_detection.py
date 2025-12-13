"""Test script to debug project detection"""
import sys
sys.path.insert(0, ".")

from app.prompts.project_detection import build_tree_text, format_project_detection_prompt

# Test folders
folders = ['E:\\Dev\\344532', 'E:\\Dev\\BlazorApp1', 'E:\\Dev\\flutter', 'E:\\Dev\\AMB82']

# Build tree
tree = build_tree_text(folders)
prompt = format_project_detection_prompt(tree)

print("=" * 60)
print("TREE OUTPUT:")
print(tree)
print("=" * 60)
print("PROMPT LENGTH:", len(prompt))
print("=" * 60)

# Import and use the LLM service
from app.services.folder_service import FolderAnalysisService
service = FolderAnalysisService()

response = service._generate(prompt)
print("AI RESPONSE:")
print(response)
print("=" * 60)

# Try to parse
import re
import json

# Parse array
match = re.search(r'\[[\s\S]*\]', response)
if match:
    projects = json.loads(match.group())
    print("PARSED PROJECTS:")
    for p in projects:
        print(f"  - {p}")
else:
    print("Could not parse JSON array from response")
