# AI Resource Allocation System - Frontend

A modern, Discord/ChatGPT/Jira-inspired interface for intelligent resource allocation and project management.

![License](https://img.shields.io/badge/license-MIT-blue)
![Vite](https://img.shields.io/badge/Vite-5.0-purple)
![React](https://img.shields.io/badge/React-18.2-blue)
![Tailwind](https://img.shields.io/badge/Tailwind-3.3-cyan)

## ✨ Features

### **Core Functionality**
- 📊 **Dashboard**: Real-time metrics and team utilization overview
- 📁 **Project Management**: Create and manage projects with team assignments
- 👥 **Team Analytics**: AI-powered staffing analysis and recommendations
- ✅ **Task Board**: Jira-style kanban board with AI hour estimation
- 🎯 **Resource Pool**: Available resources with skill matching
- 🤖 **AI Assistant**: ChatGPT-style interface for natural language queries
- 📈 **Analytics**: Comprehensive charts and utilization reports

### **AI-Powered Features**
- ⏱️ Task hour estimation with confidence levels
- 📊 Team capacity analysis (understaffed/optimal/overstaffed)
- 🎯 Smart resource allocation suggestions
- 💡 Skills gap identification
- 🔄 Real-time optimization recommendations

### **Design Inspiration**
- **Discord**: Dark theme, sidebar navigation, status indicators
- **ChatGPT**: Conversational AI interface, message threading
- **Jira**: Kanban boards, task cards, project management

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm
- Backend API running (see backend README)

### Local Development

```bash
# Clone the repository
git clone [your-repo-url]
cd ai-allocation-frontend

# Install dependencies
npm install

# Copy environment variables
cp .env.example .env

# Update .env with your backend URL
# VITE_API_URL=http://localhost:8000

# Start development server
npm run dev

# Open http://localhost:3000
```

## 🌐 Netlify Deployment

### Method 1: Deploy with Git

1. **Push to GitHub**
```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin [your-github-repo]
git push -u origin main
```

2. **Connect to Netlify**
- Go to [Netlify](https://netlify.com)
- Click "Add new site" → "Import an existing project"
- Connect your GitHub account
- Select your repository
- Configure build settings:
  - Build command: `npm run build`
  - Publish directory: `dist`
- Add environment variable:
  - `VITE_API_URL`: Your backend API URL

3. **Deploy**
- Click "Deploy site"
- Your site will be live at `https://[your-site-name].netlify.app`

### Method 2: Manual Deploy

```bash
# Build the project
npm run build

# Install Netlify CLI
npm install -g netlify-cli

# Login to Netlify
netlify login

# Deploy to Netlify
netlify deploy --prod --dir=dist

# Follow the prompts to create a new site or link to existing
```

### Method 3: Drag & Drop

1. Build the project: `npm run build`
2. Go to [Netlify Drop](https://app.netlify.com/drop)
3. Drag the `dist` folder to the browser
4. Your site is instantly deployed!

## 🔧 Configuration

### Environment Variables

Create a `.env` file in the root directory:

```env
# Backend API URL
VITE_API_URL=https://your-backend-api.com

# Optional: Add more environment variables as needed
```

### Backend Integration

The frontend expects the backend to be running with these endpoints:

- `GET /health` - Health check
- `GET/POST /projects` - Project management
- `GET /teams` - Team information
- `POST /teams/{name}/analyze` - Team analysis
- `GET/POST /tasks` - Task management
- `POST /tasks/estimate` - AI task estimation
- `GET /employees/pool/available` - Available resources
- `POST /allocate/suggest/{project_id}` - AI suggestions
- `GET /reports/*` - Analytics data

## 📁 Project Structure

```
src/
├── components/
│   ├── Layout.jsx           # Main layout with sidebar
│   └── modals/              # Modal components
├── pages/
│   ├── Dashboard.jsx        # Overview dashboard
│   ├── Projects.jsx         # Project management
│   ├── Teams.jsx           # Team management
│   ├── Tasks.jsx           # Task kanban board
│   ├── ResourcePool.jsx    # Available resources
│   ├── AIAssistant.jsx     # AI chat interface
│   └── Analytics.jsx       # Charts and reports
├── services/
│   └── api.js              # API service layer
├── store/
│   └── useStore.js         # Zustand state management
└── App.jsx                 # Main app component
```

## 🎨 UI Components

### Color Palette
- **Discord Dark**: `#36393f`, `#2f3136`, `#202225`
- **Discord Purple**: `#5865F2`
- **Discord Green**: `#3ba55d`
- **ChatGPT Gray**: `#343541`
- **Jira Blue**: `#0052CC`

### Component Library
- **Framer Motion**: Animations and transitions
- **Recharts**: Data visualization
- **React Icons**: Icon library
- **Tailwind CSS**: Utility-first styling

## 🧪 Testing the Demo

1. **Create a Project**
   - Click "New Project" on Projects page
   - Fill in details and select teams
   - Click "Create Project"

2. **Add a Task with AI Estimation**
   - Go to Tasks page
   - Click "New Task"
   - Enter task details
   - Click "AI Estimate" for hour suggestion
   - Create the task

3. **Analyze Team Capacity**
   - Navigate to Teams page
   - Click on any team card
   - Click "Analyze Staffing"
   - View AI recommendations

4. **Use AI Assistant**
   - Go to AI Assistant page
   - Try queries like:
     - "Estimate hours for a new SEO campaign"
     - "Analyze the SEM team capacity"
     - "Suggest resource allocations"

5. **View Analytics**
   - Check Analytics page for:
     - Team utilization charts
     - Resource distribution
     - Skills gap analysis

## 🚦 Deployment Checklist

- [ ] Update `VITE_API_URL` in environment variables
- [ ] Configure CORS on backend for frontend domain
- [ ] Test all API endpoints
- [ ] Verify WebSocket connections (if applicable)
- [ ] Check responsive design on mobile
- [ ] Test error handling and loading states
- [ ] Verify analytics tracking (if configured)

## 📊 Performance Optimization

The build is optimized with:
- Code splitting for lazy loading
- Tree shaking for unused code removal
- Asset optimization and compression
- Caching headers for static assets
- Minification of JS/CSS

## 🔒 Security

- Environment variables for sensitive data
- CORS configuration
- XSS protection headers
- Content Security Policy
- Secure API communication

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Open a Pull Request

## 📝 License

MIT License - feel free to use for your hackathon!

## 🏆 Hackathon Tips

### For Judges/Demos

1. **Prepare Sample Data**: Have CSV files ready for quick import
2. **Demo Flow**:
   - Start with Dashboard overview
   - Create a project
   - Add tasks with AI estimation
   - Show team analysis
   - Demonstrate AI chat assistant
   - Present analytics insights

3. **Highlight AI Features**:
   - Real-time task estimation
   - Intelligent staffing analysis
   - Natural language queries
   - Optimization suggestions

4. **Mobile Responsive**: Show the app works on tablets/phones

### Talking Points

- **Innovation**: AI-powered resource optimization
- **Design**: Modern UI combining best of Discord/ChatGPT/Jira
- **Scalability**: Microservices architecture with FastAPI backend
- **Real-world Impact**: Solves actual staffing challenges
- **Technical Stack**: Modern tools (Vite, React, Tailwind)

## 🆘 Troubleshooting

| Issue | Solution |
|-------|----------|
| API connection failed | Check backend is running and CORS is configured |
| Build fails on Netlify | Ensure Node version is 18+ in netlify.toml |
| Blank page after deploy | Check browser console for errors, verify API URL |
| Styles not loading | Clear browser cache, check Tailwind config |

## 📞 Support

For issues or questions:
- Check backend is running: `http://localhost:8000/health`
- Verify API endpoints: `http://localhost:8000/docs`
- Check browser console for errors
- Review network tab for API calls

---

**Built for Razorfish Hackathon 2024** 🚀

Good luck with your demo! 🎉