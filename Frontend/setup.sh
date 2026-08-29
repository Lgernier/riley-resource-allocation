#!/bin/bash

# AI Resource Allocation Frontend - Setup Script

echo "🚀 Setting up AI Resource Allocation Frontend..."

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# Check Node.js
if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ Node.js is required but not installed${NC}"
    echo "Please install Node.js 18+ from https://nodejs.org"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d 'v' -f 2 | cut -d '.' -f 1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo -e "${YELLOW}⚠ Node.js version 18+ is recommended (current: $(node -v))${NC}"
fi

echo -e "${GREEN}✓ Node.js $(node -v) found${NC}"

# Install dependencies
echo -e "${BLUE}Installing dependencies...${NC}"
npm install

# Setup environment file
if [ ! -f .env ]; then
    echo -e "${BLUE}Creating .env file...${NC}"
    cp .env.example .env
    echo -e "${GREEN}✓ .env file created${NC}"
    echo -e "${YELLOW}⚠ Please update VITE_API_URL in .env with your backend URL${NC}"
fi

# Create run scripts
cat > run-dev.sh << 'EOF'
#!/bin/bash
echo "🚀 Starting development server..."
npm run dev
EOF
chmod +x run-dev.sh

cat > build-prod.sh << 'EOF'
#!/bin/bash
echo "📦 Building for production..."
npm run build
echo "✅ Build complete! Files in ./dist directory"
echo ""
echo "To deploy to Netlify:"
echo "1. Install Netlify CLI: npm install -g netlify-cli"
echo "2. Deploy: netlify deploy --prod --dir=dist"
EOF
chmod +x build-prod.sh

echo -e "${GREEN}═══════════════════════════════════════════${NC}"
echo -e "${GREEN}✅ Setup complete!${NC}"
echo -e "${GREEN}═══════════════════════════════════════════${NC}"
echo ""
echo "Next steps:"
echo "1. Update backend URL in .env file"
echo "   Edit: .env"
echo ""
echo "2. Start development server:"
echo "   ${BLUE}./run-dev.sh${NC}"
echo "   or"
echo "   ${BLUE}npm run dev${NC}"
echo ""
echo "3. Build for production:"
echo "   ${BLUE}./build-prod.sh${NC}"
echo "   or"
echo "   ${BLUE}npm run build${NC}"
echo ""
echo "4. Deploy to Netlify:"
echo "   - Push to GitHub and connect to Netlify"
echo "   - Or use Netlify CLI: netlify deploy --prod --dir=dist"
echo "   - Or drag & drop dist folder to https://app.netlify.com/drop"
echo ""
echo "📖 Full documentation in README.md"