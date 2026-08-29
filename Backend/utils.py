"""
Utility functions for data processing and validation
"""

import csv
import io
import json
from typing import List, Dict, Any, Optional
from datetime import datetime, date, timedelta
import re

def parse_csv_content(content: bytes) -> List[Dict[str, Any]]:
    """Parse CSV content and return list of dictionaries"""
    try:
        text_content = content.decode('utf-8-sig')  # Handle BOM if present
        reader = csv.DictReader(io.StringIO(text_content))
        return list(reader)
    except Exception as e:
        # Try different encoding if UTF-8 fails
        try:
            text_content = content.decode('latin-1')
            reader = csv.DictReader(io.StringIO(text_content))
            return list(reader)
        except:
            raise ValueError(f"Failed to parse CSV: {str(e)}")

def clean_string(value: str) -> str:
    """Clean and normalize string values"""
    if not value:
        return ""
    # Remove extra whitespace and normalize
    return ' '.join(value.strip().split())

def parse_skills(skill_string: str, delimiter: str = ",") -> List[str]:
    """Parse skills from a delimited string"""
    if not skill_string:
        return []
    
    skills = []
    for skill in skill_string.split(delimiter):
        cleaned = clean_string(skill)
        if cleaned:
            skills.append(cleaned)
    return skills

def parse_float_safe(value: Any, default: float = 0.0) -> float:
    """Safely parse a float value"""
    if value is None or value == '':
        return default
    try:
        return float(value)
    except (ValueError, TypeError):
        return default

def parse_date_safe(value: Any, format: str = "%Y-%m-%d") -> Optional[date]:
    """Safely parse a date value"""
    if not value:
        return None
    try:
        if isinstance(value, date):
            return value
        if isinstance(value, datetime):
            return value.date()
        return datetime.strptime(str(value), format).date()
    except:
        return None

def calculate_week_dates(week_start: str) -> Dict[str, date]:
    """Calculate week start and end dates from a week start string"""
    try:
        start_date = datetime.strptime(week_start, "%Y-%m-%d").date()
        end_date = start_date + timedelta(days=6)
        return {
            "start": start_date,
            "end": end_date,
            "week_number": start_date.isocalendar()[1],
            "year": start_date.year
        }
    except:
        return {
            "start": date.today(),
            "end": date.today() + timedelta(days=6),
            "week_number": date.today().isocalendar()[1],
            "year": date.today().year
        }

def validate_employee_data(data: Dict[str, Any]) -> Dict[str, Any]:
    """Validate and clean employee data"""
    return {
        "id": data.get("employee_id", ""),
        "name": clean_string(data.get("employee_name", "Unknown")),
        "role": clean_string(data.get("role", "Unknown")),
        "skills": parse_skills(data.get("skill_tags", "")),
        "capacity": parse_float_safe(data.get("capacity_hours_per_week"), 40.0),
        "email": clean_string(data.get("email", ""))
    }

def validate_project_data(data: Dict[str, Any]) -> Dict[str, Any]:
    """Validate and clean project data"""
    return {
        "id": data.get("project_id", ""),
        "name": clean_string(data.get("project_name", "Unknown Project")),
        "client": clean_string(data.get("client", "")),
        "sold_hours": parse_float_safe(data.get("hours_sold")),
        "role_required": clean_string(data.get("role_required", "")),
        "skills_required": parse_skills(data.get("skill_tags", ""))
    }

def validate_allocation_data(data: Dict[str, Any]) -> Dict[str, Any]:
    """Validate and clean allocation data"""
    return {
        "employee_id": data.get("employee_id", ""),
        "project_id": data.get("project_id", ""),
        "project_name": clean_string(data.get("project_name", "")),
        "allocated_hours": parse_float_safe(data.get("allocated_hours")),
        "week": clean_string(data.get("week", ""))
    }

def calculate_utilization(allocated_hours: float, capacity_hours: float) -> Dict[str, Any]:
    """Calculate utilization metrics"""
    if capacity_hours <= 0:
        return {
            "percentage": 0,
            "status": "No Capacity",
            "available_hours": 0,
            "over_hours": 0
        }
    
    utilization = allocated_hours / capacity_hours
    available = max(0, capacity_hours - allocated_hours)
    over = max(0, allocated_hours - capacity_hours)
    
    if utilization > 1.05:
        status = "Overbooked"
    elif utilization > 1.0:
        status = "At Capacity"
    elif utilization > 0.85:
        status = "Near Capacity"
    elif utilization > 0.7:
        status = "Optimal"
    elif utilization > 0.5:
        status = "Available"
    elif utilization > 0:
        status = "Underutilized"
    else:
        status = "Idle"
    
    return {
        "percentage": round(utilization * 100, 1),
        "status": status,
        "available_hours": round(available, 1),
        "over_hours": round(over, 1)
    }

def match_skills(required_skills: List[str], available_skills: List[str]) -> Dict[str, Any]:
    """Calculate skill match between required and available skills"""
    if not required_skills:
        return {
            "match_percentage": 100,
            "matched_skills": [],
            "missing_skills": [],
            "extra_skills": available_skills
        }
    
    required_set = {s.lower() for s in required_skills}
    available_set = {s.lower() for s in available_skills}
    
    matched = required_set & available_set
    missing = required_set - available_set
    extra = available_set - required_set
    
    match_percentage = (len(matched) / len(required_set)) * 100 if required_set else 0
    
    return {
        "match_percentage": round(match_percentage, 1),
        "matched_skills": list(matched),
        "missing_skills": list(missing),
        "extra_skills": list(extra)
    }

def generate_allocation_summary(employees: List[Dict], projects: List[Dict], allocations: List[Dict]) -> Dict[str, Any]:
    """Generate a comprehensive allocation summary"""
    summary = {
        "total_employees": len(employees),
        "total_projects": len(projects),
        "total_allocations": len(allocations),
        "total_capacity": 0,
        "total_allocated": 0,
        "total_sold": 0,
        "utilization_breakdown": {
            "overbooked": [],
            "optimal": [],
            "underutilized": [],
            "idle": []
        },
        "project_coverage": {},
        "skill_distribution": {}
    }
    
    # Calculate employee metrics
    for emp in employees:
        capacity = emp.get("capacity", 0)
        allocated = sum(a.get("allocated_hours", 0) for a in allocations 
                       if a.get("employee_id") == emp.get("id"))
        
        summary["total_capacity"] += capacity
        summary["total_allocated"] += allocated
        
        util = calculate_utilization(allocated, capacity)
        emp_info = {"id": emp.get("id"), "name": emp.get("name"), "utilization": util["percentage"]}
        
        if util["status"] == "Overbooked":
            summary["utilization_breakdown"]["overbooked"].append(emp_info)
        elif util["status"] in ["Optimal", "Near Capacity", "At Capacity"]:
            summary["utilization_breakdown"]["optimal"].append(emp_info)
        elif util["status"] in ["Available", "Underutilized"]:
            summary["utilization_breakdown"]["underutilized"].append(emp_info)
        else:
            summary["utilization_breakdown"]["idle"].append(emp_info)
        
        # Track skills
        for skill in emp.get("skills", []):
            if skill not in summary["skill_distribution"]:
                summary["skill_distribution"][skill] = {"total": 0, "allocated": 0}
            summary["skill_distribution"][skill]["total"] += capacity
            summary["skill_distribution"][skill]["allocated"] += allocated
    
    # Calculate project metrics
    for proj in projects:
        proj_id = proj.get("id")
        sold_hours = proj.get("sold_hours", 0)
        allocated_hours = sum(a.get("allocated_hours", 0) for a in allocations 
                            if a.get("project_id") == proj_id)
        
        summary["total_sold"] += sold_hours
        summary["project_coverage"][proj_id] = {
            "name": proj.get("name"),
            "sold": sold_hours,
            "allocated": allocated_hours,
            "coverage": round((allocated_hours / sold_hours * 100) if sold_hours > 0 else 0, 1)
        }
    
    # Calculate overall metrics
    summary["overall_utilization"] = round((summary["total_allocated"] / summary["total_capacity"] * 100) 
                                          if summary["total_capacity"] > 0 else 0, 1)
    summary["sold_coverage"] = round((summary["total_allocated"] / summary["total_sold"] * 100) 
                                    if summary["total_sold"] > 0 else 0, 1)
    
    return summary

def format_json_response(data: Any, indent: int = 2) -> str:
    """Format data as pretty JSON string"""
    return json.dumps(data, indent=indent, default=str)

def extract_json_from_text(text: str) -> Dict[str, Any]:
    """Extract JSON object from text that may contain other content"""
    # Try to find JSON block
    json_pattern = r'\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}'
    matches = re.findall(json_pattern, text)
    
    for match in matches:
        try:
            return json.loads(match)
        except:
            continue
    
    # If no valid JSON found, return empty dict
    return {}