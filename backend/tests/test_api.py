"""
HTTP API Test for Project Detection
Can run while the backend is running - no need to stop uvicorn
Uses requests to call the API directly

Usage:
    python tests/test_api.py
"""
import requests
import json


BASE_URL = "http://localhost:8000"


def test_health():
    """Test backend health"""
    print("=" * 50)
    print("Testing /health endpoint...")
    
    response = requests.get(f"{BASE_URL}/health")
    print(f"Status: {response.status_code}")
    print(f"Response: {response.json()}")
    
    assert response.status_code == 200
    print("PASS: Health check OK")
    print("=" * 50)


def test_detect_projects():
    """Test project detection API"""
    print("=" * 50)
    print("Testing /api/folder/detect-projects endpoint...")
    
    # Test data
    folders = [
        "E:\\Dev\\344532",
        "E:\\Dev\\BlazorApp1", 
        "E:\\Dev\\flutter",
        "E:\\Dev\\AMB82"
    ]
    
    print(f"\nInput folders: {len(folders)}")
    for f in folders:
        print(f"  - {f}")
    
    # Call API
    print("\nCalling API...")
    response = requests.post(
        f"{BASE_URL}/api/folder/detect-projects",
        json={"folders": folders},
        timeout=60
    )
    
    print(f"\nStatus: {response.status_code}")
    
    if response.status_code == 200:
        data = response.json()
        projects = data.get("projects", [])
        print(f"\nDetected {len(projects)} projects:")
        for p in projects:
            print(f"  - {p}")
        
        # Verify all folders are detected
        assert len(projects) == len(folders), f"Expected {len(folders)} projects, got {len(projects)}"
        print("\nPASS: All folders detected as projects")
    else:
        print(f"FAIL: {response.text}")
    
    print("=" * 50)


def test_analyze_single_folder():
    """Test single folder analysis API"""
    print("=" * 50)
    print("Testing /api/folder/analyze-single-folder endpoint...")
    
    # Test data
    folder_path = "E:\\Dev\\FileHelper\\backend"
    filenames = ["main.py", "requirements.txt"]
    
    print(f"\nFolder: {folder_path}")
    print(f"Files: {filenames}")
    
    # Call API
    print("\nCalling API...")
    response = requests.post(
        f"{BASE_URL}/api/folder/analyze-single-folder",
        json={
            "folder_path": folder_path,
            "filenames": filenames
        },
        timeout=60
    )
    
    print(f"\nStatus: {response.status_code}")
    
    if response.status_code == 200:
        data = response.json()
        results = data.get("results", [])
        print(f"\nAnalyzed {len(results)} files:")
        for r in results:
            print(f"  - {r.get('filename')}: {r.get('file_type')} ({r.get('tags')})")
        print("\nPASS: Folder analysis completed")
    else:
        print(f"FAIL: {response.text}")
    
    print("=" * 50)


if __name__ == "__main__":
    print("\n" + "=" * 50)
    print("FileHelper API Tests")
    print("Make sure backend is running on localhost:8000")
    print("=" * 50 + "\n")
    
    try:
        test_health()
        print()
        test_detect_projects()
        print()
        # test_analyze_single_folder()  # Uncomment to test folder analysis
        
        print("\n" + "=" * 50)
        print("All tests passed!")
        print("=" * 50)
        
    except requests.exceptions.ConnectionError:
        print("\nERROR: Cannot connect to backend")
        print("Make sure uvicorn is running: uvicorn app.main:app --reload --port 8000")
    except Exception as e:
        print(f"\nERROR: {e}")
