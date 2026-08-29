# RILEY System - Quick Start Guide

## What is RILEY?

**RILEY** (Resource Intelligence & Learning for Your Enterprise) is an AI-powered resource allocation system that transforms how organizations manage staffing and project allocation.

Unlike traditional resource management tools, RILEY:
- ✨ Uses **LLM reasoning** to suggest optimal moves
- 🔄 **Learns continuously** from your feedback
- 📊 **Aggregates multiple data sources** (ROAR, Smartsheet, Jira, Confluence)
- 🎯 **Validates constraints** automatically (skills, utilization, capacity)
- 🔮 **Forecasts gaps** before they impact projects

---

## Key Features

### 1. Smart Allocation Engine 🧠
- **What it does**: Analyzes demand (ROAR) vs. supply (Smartsheet) and suggests optimal staffing moves
- **How it works**: LLM reasons about skills, utilization, project needs, and team capacity
- **Three modes**:
  - **Suggest**: Get AI recommendations
  - **Simulate**: Preview impact before committing
  - **Commit**: Write changes back to Smartsheet

### 2. People Database 👥
- **Dynamic capability graph** per employee
- Skills automatically inferred from Jira (projects, story points) and Confluence (documentation)
- **Role history** and **seniority trajectory** tracking
- Visual skill confidence scores

### 3. Feedback Loop 🔄
- Rate AI suggestions (approve/reject/modify)
- System learns your organization's preferences
- Historical performance tracking

### 4. Forecasting 📈
- Predict staffing gaps based on ROAR pipeline
- Identify over/under-utilized teams
- Proactive hiring recommendations

---

## Architecture

```
┌─────────────┐
│    ROAR     │ ──► Sold Hours (Demand)
└─────────────┘

┌─────────────┐
│ Smartsheet  │ ──► Actual Allocations (Supply)
└─────────────┘
                    ▼
┌─────────────┐   ┌──────────────────┐   ┌──────────────┐
│    Jira     │ ──►│  RILEY BACKEND   │──►│   FRONTEND   │
└─────────────┘   │                  │   │   React +    │
                   │  FastAPI + LLM   │   │  Tailwind    │
┌─────────────┐   │   (Ollama or     │   └──────────────┘
│ Confluence  │ ──►│    Claude API)   │
└─────────────┘   └──────────────────┘

┌─────────────┐           ▲
│  People DB  │ ──────────┘
└─────────────┘   Capacity, Skills, Roles
```

---

## Data Flow

1. **Data Aggregation**:
   - ROAR → Sold hours per project/role
   - Smartsheet → Current allocations
   - Jira → Workload intensity (story points → hours)
   - Confluence → Skill confidence (from page authorship)
   - People DB → Roles, skills, capacity

2. **Normalization**:
   - All data joined on `employee_id`, `project_id`, `week_start`
   - Compute: utilization, coverage gaps, workload index

3. **LLM Processing**:
   - Feed aggregated JSON to LLM (Ollama llama3:instruct or Claude)
   - LLM outputs strict JSON allocation plan

4. **Validation**:
   - Check skill matches
   - Verify utilization targets
   - Ensure role compatibility

5. **Output**:
   - Suggestions displayed in UI
   - User provides feedback
   - System learns from patterns

---

## Installation & Setup

### Prerequisites
- Node.js 18+
- Python 3.9+
- Ollama (or Claude API key)
- API access to: Smartsheet, Jira, Confluence

### Quick Start

#### 1. Clone & Install

```bash
# Frontend
cd Frontend
npm install
cp .env.example .env
# Edit .env with your API endpoints
npm run dev

# Backend  
cd Backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python main.py
```

#### 2. Configure Integrations

Edit `Backend/config.py`:

```python
# LLM Configuration
LLM_PROVIDER = "ollama"  # or "anthropic" or "openai"
OLLAMA_MODEL = "llama3:instruct"
# ANTHROPIC_API_KEY = "your-key"

# Integration API Keys
SMARTSHEET_API_KEY = "your-smartsheet-key"
JIRA_API_TOKEN = "your-jira-token"
CONFLUENCE_API_TOKEN = "your-confluence-token"

# Scheduling
SYNC_FREQUENCY = "daily"  # or "hourly", "weekly"
```

#### 3. Initial Data Load

```bash
# Load sample data or connect your sources
python Backend/core/data_loader.py --source=smartsheet
python Backend/core/data_loader.py --source=jira
python Backend/core/data_loader.py --source=confluence
```

#### 4. Access the UI

Open browser to: `http://localhost:5173`

Default credentials (if auth enabled):
- Username: `admin@riley.ai`
- Password: `demo123` (change immediately!)

---

## Usage Examples

### Example 1: Generate Allocations

1. Navigate to **Smart Allocations** page
2. Select mode: **Suggest**
3. Click "Generate Smart Allocations"
4. Review suggestions with confidence scores
5. Approve, reject, or modify moves
6. Switch to **Commit** mode to apply

### Example 2: Explore People Database

1. Navigate to **People Database** page
2. Search by name, role, or skill
3. Click on an employee card
4. View:
   - Skill confidence graph
   - Role history
   - Jira activity (stories completed, velocity)
   - Confluence contributions

### Example 3: Forecast Gaps

1. Navigate to **Smart Allocations**
2. Type: "Forecast staffing gaps for Q1 2025"
3. RILEY analyzes ROAR pipeline
4. Shows:
   - Critical gaps by role
   - Timeline of shortfalls
   - Proactive recommendations (hire, upskill, reallocate)

---

## Configuration

### Target Utilization Levels

Edit in `Backend/config.py`:

```python
UTILIZATION_TARGETS = {
    "Junior": 0.75,    # 75% target utilization
    "Mid": 0.85,       # 85% target
    "Senior": 0.90     # 90% target
}
```

### Constraint Rules

```python
# Skill match threshold
MIN_SKILL_CONFIDENCE = 0.70

# Max hours per move
MAX_HOURS_PER_MOVE = 20

# Role compatibility matrix
ROLE_COMPATIBILITY = {
    "SEO": ["SEM", "Content"],
    "SEM": ["SEO", "Paid Social"],
    "Engineering": ["Data/Analysis"],
    # ...
}
```

---

## Troubleshooting

### LLM Not Responding

**Symptom**: Allocation suggestions timeout or fail

**Solutions**:
1. Check Ollama is running: `ollama list`
2. Verify model: `ollama pull llama3:instruct`
3. Check API keys if using Claude/GPT
4. Review logs: `tail -f Backend/logs/riley.log`

### Integration Sync Failures

**Symptom**: Data not updating from Smartsheet/Jira

**Solutions**:
1. Verify API tokens are valid
2. Check network connectivity
3. Review integration status on **Integrations** page
4. Manual sync: `python Backend/core/sync.py --force`

### Frontend Build Issues

**Symptom**: npm run dev fails

**Solutions**:
1. Clear cache: `rm -rf node_modules package-lock.json`
2. Reinstall: `npm install`
3. Check Node version: `node --version` (should be 18+)

---

## API Reference

### Smart Allocations

```bash
# Get allocation suggestions
POST /api/allocations/suggest
{
  "mode": "suggest",
  "week_start": "2024-01-01",
  "constraints": {
    "max_moves": 10,
    "min_confidence": 0.80
  }
}

# Simulate allocation
POST /api/allocations/simulate
{
  "moves": [
    {
      "employee_id": "E001",
      "from_team": "Pool",
      "to_project": "P123",
      "hours": 15
    }
  ]
}

# Commit changes
POST /api/allocations/commit
{
  "allocation_plan_id": "AP-2024-W01-001",
  "approved_moves": ["M001", "M003", "M005"]
}
```

### People Database

```bash
# Get employee capability graph
GET /api/employees/E001/capability-graph

Response:
{
  "employee_id": "E001",
  "name": "Sarah Chen",
  "skills": {
    "primary": [
      {
        "skill": "SEO",
        "confidence": 0.92,
        "source": "Jira + Confluence"
      }
    ],
    "secondary": [...]
  },
  "role_history": [...],
  "seniority_trajectory": {...}
}
```

### Feedback

```bash
# Submit feedback on allocation
POST /api/feedback
{
  "allocation_id": "M001",
  "rating": "approve",
  "comment": "Great match, Sarah excels at SEO",
  "outcome": "success"
}
```

---

## Best Practices

### 1. Data Quality
- Keep People DB updated monthly
- Ensure Jira tickets have proper role assignments
- Tag Confluence pages with relevant topics

### 2. Feedback Loop
- Always rate allocation suggestions
- Provide comments for rejected moves
- Review learning log quarterly

### 3. Constraints
- Start with conservative utilization targets
- Gradually adjust based on team feedback
- Document role compatibility exceptions

### 4. Forecasting
- Update ROAR pipeline weekly
- Review forecasts at planning meetings
- Act on critical gaps proactively

---

## Support & Community

- **Documentation**: [docs.riley.ai](https://docs.riley.ai)
- **GitHub**: [github.com/yourorg/riley](https://github.com/yourorg/riley)
- **Slack**: [riley-community.slack.com](https://riley-community.slack.com)
- **Email**: support@riley.ai

---

## Roadmap

### Q1 2025
- ✅ Core allocation engine
- ✅ People database
- ✅ Basic integrations
- 🔄 Feedback loop MVP

### Q2 2025
- ⏳ Historical benchmarking
- ⏳ Advanced forecasting
- ⏳ Mobile app
- ⏳ Custom workflows

### Q3 2025
- ⏳ Multi-tenant support
- ⏳ Advanced analytics
- ⏳ Career pathing AI
- ⏳ Skill gap analysis

---

**RILEY** - Making resource allocation intelligent, transparent, and effortless.

*Transform your staffing process from reactive to proactive.*
