# RILEY - Resource Intelligence & Learning for Your Enterprise

![RILEY Logo](https://via.placeholder.com/800x200/8B5CF6/FFFFFF?text=RILEY)

**RILEY** is an AI-powered resource allocation system that aggregates data from multiple sources (ROAR, Smartsheet, Jira, Confluence) to provide intelligent staffing recommendations using LLM reasoning and constraint validation.

## 🎯 Overview

RILEY (Resource Intelligence & Learning for Your Enterprise) transforms resource allocation from a manual, time-consuming process into an intelligent, data-driven workflow. By leveraging Large Language Models and multi-system integration, RILEY provides:

- **Smart Allocation Engine**: LLM-driven staffing recommendations
- **Dynamic People Database**: Continuously enriched capability graphs
- **Feedback Loop & Learning**: System improves through user feedback
- **Historical Benchmarking**: Track allocation performance over time
- **Multi-mode Operations**: Suggest, Simulate, or Commit changes

---

## 🏗️ System Architecture

### Core Features

#### 1. Smart Allocation Engine (LLM-Driven)
The heart of RILEY - aggregates all data sources to suggest optimal staffing moves.

**Data Sources:**
- **ROAR** → Sold hours (demand)
- **Smartsheet** → Actual allocations (supply)
- **People DB** → Capacity, roles, skills
- **Jira** → Workload intensity (complexity modifier)
- **Confluence** → Skill confidence tags

**Output:**
- Strict JSON plan of reallocations (moves)
- Variance summary
- Confidence scores per move
- Constraint validation reports

**Modes:**
1. **Suggest** - AI recommendations only
2. **Simulate** - Preview impact before changes
3. **Commit** - Write-back to Smartsheet or database

#### 2. Dynamic People Database (Skills & Capability Graph)
Continuously enriched "capability graph" per employee.

**Derived Attributes:**
- **Skills** - Weighted by confidence from multiple sources
- **Role History** - Chronology of project types
- **Seniority Trajectory** - Time, complexity, performance tracking

**Data Enrichment:**
- Jira → Projects, issues, story points, role frequency
- Confluence → Topics authored, pages edited (skill inference)
- Optional → LinkedIn API, uploaded resumes, self-assessments

#### 3. Feedback Loop & Learning
Continuously improves suggestions through user feedback.

**Mechanism:**
- Each allocation suggestion logged in feedback store
- Users rate or comment (approve, reject, modify)
- Feedback tagged with metadata (week, project, roles, deltas)
- System samples history and injects as in-context examples

**Result:** System "learns" organizational preferences:
- Prioritizing cross-functional matches
- Avoiding PM swaps
- Preferring skill adjacency

#### 4. Historical Benchmarking & Forecasting
Quantifies impact and forecasts bottlenecks.

**Features:**
- "Before vs. After" utilization deltas
- Allocation success rate tracking
- Predictive staffing gap analysis
- ROAR pipeline-based forecasting

#### 5. Admin Console & Visualization Dashboard
Single pane for monitoring and action.

**Modules:**
- Smart Allocation Viewer → AI suggestions & projected effects
- Feedback Inbox → User approvals, rejections, comments
- People Graph → Visual skill-map (confidence & seniority)
- Learning Log → Transparency into model learning

#### 6. Continuous Data Sync & Connectors
Keeps data fresh and consistent.

**Connectors:**
- Smartsheet API → Actual allocations
- ROAR → Sold hours (manual/automated)
- Jira API → Story points, sprints, assignee load
- Confluence API → Content authorship, skills inference
- People DB → HR/skills baseline

**Scheduler:** Pulls incremental updates daily/weekly

#### 7. Explainability & Audit Trail
Builds user trust through transparency.

**Features:**
- LLM rationale stored with each move
- Validation report showing constraints
- "Replay" mode for reproducing reasoning
- Full audit trail for compliance

#### 8. Role & Access Management
Controls visibility and permissions.

**Roles:**
- Admin
- Manager
- Analyst
- Viewer

**Security:**
- Fine-grained API key permissions
- OAuth for integrations
- Optional SSO for enterprise

---

## 📊 Data Integration Overview

| System | Type | Frequency | Used For |
|--------|------|-----------|----------|
| **ROAR** | API / Export | Weekly | Sold hours (demand) |
| **Smartsheet** | API / Export | Daily | Actual hours (supply) |
| **Jira** | API | Real-time | Workload intensity |
| **Confluence** | API | Weekly | Skill confidence |
| **People Matrix** | Static | Monthly | Roles, skills, capacity |

### Target Utilization by Level

| Level | Target Utilization | Typical Move Size | Confidence Weight |
|-------|-------------------|-------------------|-------------------|
| Junior | 0.75 | 4–6h | 0.7 |
| Mid | 0.85 | 6–8h | 1.0 |
| Senior | 0.90 | 8–10h | 1.3 |

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ and npm
- Python 3.9+
- Ollama (for local LLM inference) or API access to Claude/GPT
- Access to Smartsheet, Jira, and Confluence APIs

### Installation

#### Frontend Setup

```bash
cd Frontend
npm install
cp .env.example .env
# Edit .env with your API endpoints
npm run dev
```

#### Backend Setup

```bash
cd Backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
python main.py
```

### Configuration

Edit `Backend/config.py` to configure:
- LLM provider (Ollama, OpenAI, Anthropic)
- API keys for integrations
- Database connection strings
- Scheduling intervals

---

## 🎨 User Interface

### Dashboard
- Real-time utilization across all teams
- Critical gaps and over-allocations
- Recent allocation moves
- System health indicators

### Smart Allocation Engine
- Interactive chat interface with AI
- Quick action buttons for common tasks
- Mode switcher (Suggest/Simulate/Commit)
- Data source health indicators
- Allocation history and feedback

### People Database
- Searchable capability graph
- Skill confidence visualization
- Role history and trajectory tracking
- Jira and Confluence activity metrics
- Export and bulk operations

### Projects (ROAR)
- Sold hours tracking
- Project demand visualization
- Coverage gaps identification
- Integration status

### Teams
- Team composition and capacity
- Utilization heatmaps
- Skill distribution
- Resource availability

### Analytics
- Historical allocation performance
- Utilization trends
- Forecast accuracy
- Feedback analysis

### Integrations
- Connection status for all data sources
- Sync history and logs
- Configuration management
- API key management

---

## 🔧 API Endpoints

### Smart Allocation

```
POST /api/allocations/suggest
POST /api/allocations/simulate
POST /api/allocations/commit
GET  /api/allocations/history
```

### People Database

```
GET    /api/employees
GET    /api/employees/{id}
POST   /api/employees
PUT    /api/employees/{id}
GET    /api/employees/{id}/capability-graph
GET    /api/employees/{id}/trajectory
```

### Feedback

```
POST   /api/feedback
GET    /api/feedback/summary
GET    /api/feedback/learning-log
```

### Integrations

```
GET    /api/integrations/status
POST   /api/integrations/sync
GET    /api/integrations/sync-history
```

---

## 💡 Usage Examples

### Example 1: Generate Smart Allocations

```
User: "Generate optimal resource allocations for this week"

RILEY: 
🎯 Smart Allocation Plan Generated

Summary:
• Total Moves: 3
• Hours Reallocated: 45h
• Utilization: +12%
• Coverage: 85% → 93%

Recommended Moves:
1. Sarah Chen
   → From: Pool
   → To: Q4 SEO Campaign
   → Hours: 15h
   → Confidence: 92%
   💡 Reasoning: High skill match (SEO: Advanced, Content: Advanced)
```

### Example 2: Simulate Impact

```
User: "Simulate moving 10 hours from SEO team to SEM team"

RILEY:
🔍 Simulation Results

Before:
• SEO Team: 95% utilization (5% over-capacity)
• SEM Team: 75% utilization (25% under-capacity)

After:
• SEO Team: 85% utilization ✓
• SEM Team: 85% utilization ✓

Impact Analysis:
✅ Utilization Variance: Reduced by 15%
✅ Skill Match: 88% confidence
✅ Project Coverage: +12%

Recommendation: Proceed with allocation
```

### Example 3: Forecast Staffing Gaps

```
User: "Forecast staffing gaps for next quarter"

RILEY:
📈 Staffing Gap Forecast - Q1 2025

Critical Gaps (Next 4 Weeks):
• Senior SEO Specialist: -40h shortfall
• Data Analyst: -25h shortfall
• Creative Designer: -15h shortfall

Recommendations:
1. Hire: 1 Senior SEO Specialist
2. Upskill: Train 2 Mid-level to Senior
3. Reallocate: Move Emily from Pool to SEO (20h/week)
```

---

## 🔐 Security & Compliance

- **API Authentication**: All endpoints secured with API keys or OAuth
- **Role-Based Access Control**: Fine-grained permissions per user role
- **Audit Trail**: Every allocation change logged with timestamp and user
- **Data Encryption**: All sensitive data encrypted at rest and in transit
- **GDPR Compliance**: Employee data handling follows privacy regulations
- **SSO Integration**: Supports enterprise SSO providers

---

## 📈 Performance & Scalability

- **Response Time**: < 2s for allocation suggestions
- **Concurrent Users**: Supports 100+ simultaneous users
- **Data Volume**: Handles 10,000+ employees and 1,000+ projects
- **LLM Caching**: Intelligent caching reduces API costs by 60%
- **Incremental Sync**: Only fetches changed data from integrations

---

## 🧪 Testing

```bash
# Frontend tests
cd Frontend
npm test

# Backend tests
cd Backend
python -m pytest test/
```

---

## 🛠️ Development Roadmap

### Phase 1: Core Features (Current)
- ✅ Smart Allocation Engine
- ✅ People Database with capability graph
- ✅ Basic integrations (Smartsheet, Jira, Confluence)
- ✅ Suggest/Simulate/Commit modes

### Phase 2: Learning & Feedback
- 🔄 Feedback loop implementation
- 🔄 Historical benchmarking
- 🔄 Performance tracking
- 🔄 A/B testing for allocation strategies

### Phase 3: Advanced Analytics
- ⏳ Predictive analytics
- ⏳ Skill gap analysis
- ⏳ Career pathing recommendations
- ⏳ Team composition optimization

### Phase 4: Enterprise Features
- ⏳ Multi-tenant support
- ⏳ Advanced reporting
- ⏳ Custom workflow builder
- ⏳ Mobile apps

---

## 🤝 Contributing

We welcome contributions! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

---

## 📄 License

This project is licensed under the MIT License - see [LICENSE](LICENSE) for details.

---

## 🆘 Support

- **Documentation**: [docs.riley.ai](https://docs.riley.ai)
- **Issues**: [GitHub Issues](https://github.com/yourorg/riley/issues)
- **Slack**: [Join our community](https://riley-community.slack.com)
- **Email**: support@riley.ai

---

## 🎯 Vision

RILEY's vision is to transform resource allocation from a reactive, manual process into a proactive, intelligent system that:

1. **Predicts staffing gaps** before they impact projects
2. **Optimizes utilization** across the organization
3. **Develops talent** through smart project matching
4. **Learns continuously** from organizational patterns
5. **Scales effortlessly** as teams grow

By combining LLM reasoning with multi-system data aggregation and continuous learning, RILEY becomes smarter with every allocation decision.

---

**Built with ❤️ for modern resource management**

*RILEY - Making resource allocation intelligent, transparent, and effortless.*
