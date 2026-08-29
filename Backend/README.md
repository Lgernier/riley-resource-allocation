# AI Resource Allocation Backend
## FastAPI-based Intelligent Staffing System

A powerful backend system for managing resource allocation across teams and projects using AI-powered insights from Ollama LLMs.

## ✨ Key Features

### **Team Management**
- **Multiple Team Types**: Data/Analysis, SEM, SEO, Paid Social, Engineering, Design, PM, QA
- **Resource Pool**: Unassigned employees ready for allocation
- **Team Analytics**: Real-time utilization and capacity tracking

### **AI-Powered Capabilities** 
- **Task Hour Estimation**: LLM estimates task duration based on description and complexity
- **Staffing Analysis**: Determines if teams are understaffed, optimal, or overstaffed
- **Allocation Suggestions**: Intelligent recommendations for resource moves
- **Skills Matching**: Automated skill gap analysis and matching

### **Project & Task Management**
- **Project Creation**: Multi-team projects with sold hours tracking
- **Task Assignment**: Assign tasks to employees with skill matching
- **Status Tracking**: Monitor task progress and team workload

### **Advanced Analytics**
- **Utilization Reports**: Company-wide, team, and individual metrics
- **Skills Gap Analysis**: Identify missing skills across projects
- **Capacity Planning**: Forecast resource needs

## 🚀 Quick Start

### Prerequisites
- Python 3.8+
- Ollama installed and running
- llama3:instruct model (or configure different model)

### Installation

```bash
# Clone or extract the backend
cd hackathon-backend

# Create virtual environment
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Pull Ollama model (if not already done)
ollama pull llama3:instruct
```

### Running the Backend

```bash
# Start Ollama service (in separate terminal)
ollama serve

# Start FastAPI backend
python main.py

# Or use uvicorn directly with auto-reload
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### Testing

```bash
# Run comprehensive test suite
python test_backend.py
```

## 📡 API Endpoints

### Core Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | System health check |
| `/projects` | GET/POST | List or create projects |
| `/projects/{id}` | GET/PUT/DELETE | Manage specific project |
| `/employees` | GET/POST | List or add employees |
| `/employees/pool/available` | GET | Get available pool resources |
| `/teams` | GET | List all teams with stats |
| `/teams/{name}/analyze` | POST | AI analysis of team staffing |
| `/tasks` | GET/POST | List or create tasks |
| `/tasks/estimate` | POST | AI estimation of task hours |

### AI-Powered Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/tasks/estimate` | POST | Get AI task hour estimation |
| `/teams/{name}/analyze` | POST | Analyze team staffing levels |
| `/allocate/suggest/{project_id}` | POST | Get AI allocation suggestions |
| `/allocate/apply` | POST | Apply resource allocation |

### Reporting Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/reports/utilization` | GET | Comprehensive utilization report |
| `/reports/skills-gap` | GET | Skills gap analysis |

### CSV Upload Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/upload/employees` | POST | Upload employees from CSV |
| `/upload/projects` | POST | Upload projects from CSV |

## 📋 Data Models

### Employee
```json
{
  "id": "uuid",
  "name": "Alice Johnson",
  "role": "Data Analyst",
  "team": "Data/Analysis",
  "skills": [
    {"name": "Python", "level": "Expert"},
    {"name": "SQL", "level": "Senior"}
  ],
  "capacity_hours": 40,
  "allocated_hours": 32,
  "status": "Allocated"
}
```

### Task
```json
{
  "id": "uuid",
  "name": "SEO Keyword Research",
  "description": "Research keywords for campaign",
  "team": "SEO",
  "required_skills": ["SEO", "Analytics"],
  "estimated_hours": 8,
  "status": "Not Started",
  "ai_suggested_hours": 6.5,
  "ai_confidence": 0.85
}
```

### Project
```json
{
  "id": "uuid",
  "name": "Q4 Marketing Campaign",
  "client": "Client Name",
  "teams": ["SEO", "SEM", "Paid Social"],
  "total_sold_hours": 200,
  "total_allocated_hours": 150,
  "status": "Active"
}
```

## 🤖 AI Integration

The backend uses Ollama for all AI capabilities. Key prompts include:

### Task Estimation
- Considers task complexity, team type, and required skills
- Returns hours estimate with confidence level
- Provides reasoning and skill recommendations

### Staffing Analysis
- Analyzes current utilization and upcoming workload
- Determines staffing status (Understaffed/Optimal/Overstaffed)
- Provides actionable recommendations

### Allocation Optimization
- Suggests resource moves based on skills and availability
- Minimizes disruption while maximizing efficiency
- Considers team dynamics and project priorities

## 🔧 Configuration

Create a `.env` file to customize settings:

```env
# Ollama Configuration
OLLAMA_URL=http://localhost:11434/api/chat
OLLAMA_MODEL=llama3:instruct

# Resource Settings
TARGET_UTILIZATION=0.85
DEFAULT_CAPACITY_HOURS=40
MAX_ALLOCATION_HOURS=50

# Thresholds
UNDERSTAFFED_THRESHOLD=1.0
OPTIMAL_MIN_THRESHOLD=0.7
```

Or modify `config.py` directly for more advanced settings.

## 📊 CSV File Format

### employees.csv
```csv
employee_id,employee_name,role,skill_tags,capacity_hours_per_week
E001,Alice Johnson,Data Analyst,"Python,SQL,Tableau",40
E002,Bob Smith,SEO Specialist,"SEO,Analytics,Content",40
```

### projects.csv (sold_hours_template.csv)
```csv
project_id,project_name,client,role_required,skill_tags,hours_sold
P001,Q4 Campaign,ClientA,SEO Specialist,"SEO,Analytics",80
P001,Q4 Campaign,ClientA,SEM Manager,"Google Ads,Analytics",60
```

### allocations.csv (actual_allocations_template.csv)
```csv
employee_id,project_id,project_name,allocated_hours
E001,P001,Q4 Campaign,20
E002,P001,Q4 Campaign,30
```

## 🧪 Testing

The `test_backend.py` script provides comprehensive testing:

```bash
# Run all tests
python test_backend.py

# Test with CSV uploads
python test_backend.py
# Then choose 'y' when prompted
```

Test coverage includes:
- Ollama connectivity
- Project and task creation
- AI estimations
- Team analysis
- Resource allocation
- Report generation

## 📚 API Documentation

Interactive API documentation is available at:
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

## 🎯 Frontend Integration

This backend is designed to support a frontend with:

1. **Project Dashboard**: Create projects, view status
2. **Team View**: See team utilization and members
3. **Task Board**: Create tasks, get AI estimates
4. **Resource Pool**: View available employees
5. **Allocation Interface**: Apply AI suggestions
6. **Analytics Dashboard**: Utilization and skills reports

### Example Frontend Calls

```javascript
// Get AI task estimation
const response = await fetch('http://localhost:8000/tasks/estimate', {
  method: 'POST',
  headers: {'Content-Type': 'application/json'},
  body: JSON.stringify({
    task_name: "Setup Facebook Ads",
    team: "Paid Social",
    complexity: "Medium"
  })
});

// Get team analysis
const analysis = await fetch('http://localhost:8000/teams/SEO/analyze', {
  method: 'POST'
});

// Get allocation suggestions
const suggestions = await fetch(`http://localhost:8000/allocate/suggest/${projectId}`, {
  method: 'POST'
});
```

## 🚦 Status Codes

- `200`: Success
- `404`: Resource not found
- `422`: Validation error
- `500`: Server error

## 🔒 Security Notes

For production:
- Configure CORS origins properly (not `*`)
- Add authentication/authorization
- Use environment variables for sensitive data
- Implement rate limiting
- Add input validation and sanitization

## 📈 Performance Optimization

- Backend uses in-memory storage (replace with database for production)
- Ollama calls have 30-second timeout
- Fallback logic when AI is unavailable
- Async endpoints for better concurrency

## 🤝 Contributing

Enhancements welcome! Key areas:
- Database integration (PostgreSQL/MongoDB)
- Authentication system
- WebSocket support for real-time updates
- Advanced scheduling algorithms
- Historical data tracking

## 📄 License

Hackathon project - internal use

---

Built for Razorfish Hackathon 2024 🚀