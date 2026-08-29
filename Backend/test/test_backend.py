"""
Comprehensive test script for the AI Resource Allocation Backend
Tests all major endpoints and Ollama integration
"""

import requests
import json
import time
from pathlib import Path
from typing import Dict, Any

# Configuration
BASE_URL = "http://localhost:8000"
OLLAMA_URL = "http://localhost:11434"

# Color codes for output
GREEN = '\033[92m'
YELLOW = '\033[93m'
RED = '\033[91m'
BLUE = '\033[94m'
RESET = '\033[0m'

def print_test(name: str, status: bool, message: str = ""):
    """Print test result with color"""
    symbol = f"{GREEN}✓{RESET}" if status else f"{RED}✗{RESET}"
    print(f"{symbol} {name}: {message}")

def test_ollama_connection() -> bool:
    """Test if Ollama is running"""
    try:
        resp = requests.get(f"{OLLAMA_URL}/api/tags", timeout=2)
        return resp.status_code == 200
    except:
        return False

def test_backend_health() -> bool:
    """Test backend health endpoint"""
    try:
        resp = requests.get(f"{BASE_URL}/health", timeout=5)
        data = resp.json()
        return resp.status_code == 200 and data.get("status") == "healthy"
    except:
        return False

def test_create_project() -> Dict[str, Any]:
    """Test project creation"""
    project_data = {
        "name": "Q4 Marketing Campaign",
        "client": "Test Client",
        "description": "Multi-channel marketing campaign for Q4",
        "teams": ["SEO", "SEM", "Paid Social"],
        "total_sold_hours": 200
    }
    
    try:
        resp = requests.post(f"{BASE_URL}/projects", json=project_data)
        if resp.status_code == 200:
            return resp.json()
        return None
    except Exception as e:
        print(f"Error creating project: {e}")
        return None

def test_task_estimation() -> Dict[str, Any]:
    """Test AI task estimation"""
    task_data = {
        "task_name": "SEO Keyword Research",
        "description": "Research and identify 50 high-value keywords for the campaign",
        "team": "SEO",
        "required_skills": ["SEO", "Analytics", "Research"],
        "complexity": "Medium"
    }
    
    try:
        resp = requests.post(f"{BASE_URL}/tasks/estimate", json=task_data)
        if resp.status_code == 200:
            return resp.json()
        return None
    except Exception as e:
        print(f"Error estimating task: {e}")
        return None

def test_create_task(project_id: str = None) -> Dict[str, Any]:
    """Test task creation"""
    task_data = {
        "name": "Setup Google Ads Campaign",
        "description": "Create and configure Google Ads campaign structure",
        "team": "SEM",
        "required_skills": ["Google Ads", "SEM", "Analytics"],
        "estimated_hours": 12,
        "status": "Not Started"
    }
    
    try:
        resp = requests.post(f"{BASE_URL}/tasks", json=task_data)
        if resp.status_code == 200:
            return resp.json()
        return None
    except Exception as e:
        print(f"Error creating task: {e}")
        return None

def test_get_teams() -> bool:
    """Test getting all teams"""
    try:
        resp = requests.get(f"{BASE_URL}/teams")
        if resp.status_code == 200:
            teams = resp.json()
            return len(teams) > 0
        return False
    except:
        return False

def test_analyze_team_staffing() -> Dict[str, Any]:
    """Test team staffing analysis"""
    try:
        resp = requests.post(f"{BASE_URL}/teams/SEO/analyze")
        if resp.status_code == 200:
            return resp.json()
        return None
    except Exception as e:
        print(f"Error analyzing team: {e}")
        return None

def test_get_available_pool() -> bool:
    """Test getting available resources from pool"""
    try:
        resp = requests.get(f"{BASE_URL}/employees/pool/available")
        if resp.status_code == 200:
            employees = resp.json()
            return len(employees) > 0
        return False
    except:
        return False

def test_suggest_allocations(project_id: str) -> Dict[str, Any]:
    """Test AI allocation suggestions"""
    try:
        resp = requests.post(f"{BASE_URL}/allocate/suggest/{project_id}")
        if resp.status_code == 200:
            return resp.json()
        return None
    except Exception as e:
        print(f"Error getting allocation suggestions: {e}")
        return None

def test_utilization_report() -> bool:
    """Test utilization report generation"""
    try:
        resp = requests.get(f"{BASE_URL}/reports/utilization")
        if resp.status_code == 200:
            report = resp.json()
            return "overall" in report and "by_team" in report
        return False
    except:
        return False

def test_skills_gap_analysis() -> bool:
    """Test skills gap analysis"""
    try:
        resp = requests.get(f"{BASE_URL}/reports/skills-gap")
        if resp.status_code == 200:
            report = resp.json()
            return "skills_analysis" in report
        return False
    except:
        return False

def run_all_tests():
    """Run all backend tests"""
    print(f"\n{BLUE}═══════════════════════════════════════════════════════{RESET}")
    print(f"{BLUE}  AI Resource Allocation Backend - Test Suite{RESET}")
    print(f"{BLUE}═══════════════════════════════════════════════════════{RESET}\n")
    
    # Test Ollama
    ollama_ok = test_ollama_connection()
    print_test("Ollama Connection", ollama_ok, 
              f"{GREEN}Connected{RESET}" if ollama_ok else f"{YELLOW}Not running (AI features will use fallbacks){RESET}")
    
    # Test Backend Health
    backend_ok = test_backend_health()
    print_test("Backend Health", backend_ok,
              f"{GREEN}Healthy{RESET}" if backend_ok else f"{RED}Not responding{RESET}")
    
    if not backend_ok:
        print(f"\n{RED}Backend is not running. Please start it with: python main.py{RESET}")
        return
    
    print(f"\n{BLUE}Testing Core Features:{RESET}")
    
    # Test Project Creation
    project = test_create_project()
    print_test("Create Project", project is not None,
              f"Created: {project.get('name', 'Unknown')}" if project else "Failed")
    
    # Test Task Estimation
    estimation = test_task_estimation()
    print_test("Task Estimation", estimation is not None,
              f"Estimated: {estimation.get('estimated_hours', 0)} hours" if estimation else "Failed")
    
    # Test Task Creation
    task = test_create_task()
    print_test("Create Task", task is not None,
              f"Created: {task.get('name', 'Unknown')}" if task else "Failed")
    
    # Test Team Operations
    teams_ok = test_get_teams()
    print_test("Get Teams", teams_ok, "Teams retrieved" if teams_ok else "Failed")
    
    # Test Team Analysis
    team_analysis = test_analyze_team_staffing()
    print_test("Team Staffing Analysis", team_analysis is not None,
              f"Status: {team_analysis.get('status', 'Unknown')}" if team_analysis else "Failed")
    
    # Test Resource Pool
    pool_ok = test_get_available_pool()
    print_test("Get Available Resources", pool_ok,
              "Resources available" if pool_ok else "No resources or failed")
    
    # Test Allocation Suggestions
    if project:
        suggestions = test_suggest_allocations(project["id"])
        print_test("Allocation Suggestions", suggestions is not None,
                  f"Generated {len(suggestions.get('suggested_moves', []))} moves" if suggestions else "Failed")
    
    print(f"\n{BLUE}Testing Reports:{RESET}")
    
    # Test Reports
    util_ok = test_utilization_report()
    print_test("Utilization Report", util_ok,
              "Report generated" if util_ok else "Failed")
    
    skills_ok = test_skills_gap_analysis()
    print_test("Skills Gap Analysis", skills_ok,
              "Analysis complete" if skills_ok else "Failed")
    
    print(f"\n{BLUE}═══════════════════════════════════════════════════════{RESET}")
    print(f"{GREEN}Test suite complete!{RESET}")
    
    # API Documentation reminder
    print(f"\n{YELLOW}📚 API Documentation available at: {BASE_URL}/docs{RESET}")
    print(f"{YELLOW}📊 Interactive API testing at: {BASE_URL}/redoc{RESET}\n")

def test_with_csv_files():
    """Test with the provided CSV files"""
    print(f"\n{BLUE}Testing with CSV Files:{RESET}")
    
    # Check if CSV files exist
    data_dir = Path(__file__).parent.parent / "data"
    files_exist = all([
        (data_dir / "people_skills_template.csv").exists(),
        (data_dir / "sold_hours_template.csv").exists(),
        (data_dir / "actual_allocations_template.csv").exists()
    ])
    
    if not files_exist:
        print(f"{YELLOW}CSV files not found in {data_dir} directory{RESET}")
        return
    
    # Upload employees
    try:
        with open(data_dir / "people_skills_template.csv", "rb") as f:
            files = {"file": ("employees.csv", f, "text/csv")}
            resp = requests.post(f"{BASE_URL}/upload/employees", files=files)
            print_test("Upload Employees CSV", resp.status_code == 200,
                      resp.json().get("message", "Failed"))
    except Exception as e:
        print_test("Upload Employees CSV", False, str(e))
    
    # Upload projects
    try:
        with open(data_dir / "sold_hours_template.csv", "rb") as f:
            files = {"file": ("projects.csv", f, "text/csv")}
            resp = requests.post(f"{BASE_URL}/upload/projects", files=files)
            print_test("Upload Projects CSV", resp.status_code == 200,
                      resp.json().get("message", "Failed"))
    except Exception as e:
        print_test("Upload Projects CSV", False, str(e))

if __name__ == "__main__":
    run_all_tests()
    
    # Optionally test with CSV files
    response = input("\nDo you want to test with CSV file uploads? (y/n): ")
    if response.lower() == 'y':
        test_with_csv_files()