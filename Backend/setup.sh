#!/bin/bash

# Setup script for AI Resource Allocation Backend
echo "🚀 Setting up AI Resource Allocation Backend..."

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m'

# Check Python
if ! command -v python3 &> /dev/null; then
    echo -e "${RED}❌ Python 3 is required but not installed${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Python 3 found${NC}"

# Check Ollama
if ! command -v ollama &> /dev/null; then
    echo -e "${YELLOW}⚠ Ollama not found${NC}"
    echo "Please install from: https://ollama.ai"
    echo "After installing, run: ollama pull llama3:instruct"
    read -p "Continue without Ollama? (y/n): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
else
    echo -e "${GREEN}✓ Ollama found${NC}"
    
    # Check if model exists
    if ollama list | grep -q "llama3:instruct"; then
        echo -e "${GREEN}✓ llama3:instruct model found${NC}"
    else
        echo -e "${YELLOW}⚠ llama3:instruct model not found${NC}"
        read -p "Pull llama3:instruct model now? (y/n): " -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            ollama pull llama3:instruct
        fi
    fi
fi

# Create virtual environment
echo -e "${BLUE}Creating virtual environment...${NC}"
python3 -m venv venv

# Activate and install dependencies
echo -e "${BLUE}Installing dependencies...${NC}"
source venv/bin/activate
pip install --quiet --upgrade pip
pip install --quiet -r requirements.txt

# Create .env file if not exists
if [ ! -f .env ]; then
    echo -e "${BLUE}Creating .env file...${NC}"
    cat > .env << 'EOF'
# Ollama Configuration
OLLAMA_URL=http://localhost:11434/api/chat
OLLAMA_MODEL=llama3:instruct

# Resource Settings
TARGET_UTILIZATION=0.85
DEFAULT_CAPACITY_HOURS=40
MAX_ALLOCATION_HOURS=50

# API Settings
API_TITLE=AI Resource Allocation System
API_VERSION=2.0.0
EOF
    echo -e "${GREEN}✓ .env file created${NC}"
fi

# Create run script
cat > run.sh << 'EOF'
#!/bin/bash

echo "🚀 Starting AI Resource Allocation Backend..."

# Check if Ollama is running
if command -v ollama &> /dev/null; then
    if ! pgrep -x "ollama" > /dev/null; then
        echo "Starting Ollama service..."
        ollama serve &
        OLLAMA_PID=$!
        sleep 2
    fi
fi

# Activate virtual environment
source venv/bin/activate

# Start FastAPI
echo "Starting FastAPI server on http://localhost:8000"
echo "API Documentation: http://localhost:8000/docs"
echo "Press Ctrl+C to stop"

uvicorn main:app --reload --host 0.0.0.0 --port 8000

# Cleanup
if [ ! -z "$OLLAMA_PID" ]; then
    kill $OLLAMA_PID 2>/dev/null
fi
EOF
chmod +x run.sh

echo -e "${GREEN}═══════════════════════════════════════════${NC}"
echo -e "${GREEN}✅ Setup complete!${NC}"
echo -e "${GREEN}═══════════════════════════════════════════${NC}"
echo
echo "To start the backend:"
echo "  ./run.sh"
echo
echo "To test the backend:"
echo "  source venv/bin/activate"
echo "  python test_backend.py"
echo
echo "API Documentation will be available at:"
echo "  http://localhost:8000/docs"
echo