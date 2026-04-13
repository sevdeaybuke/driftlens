#!/bin/bash
set -e

echo ""
echo "  ╔═══════════════════════════════════════╗"
echo "  ║       DriftLens — Quick Setup         ║"
echo "  ╚═══════════════════════════════════════╝"
echo ""

# Check Node.js
if ! command -v node &> /dev/null; then
  echo "❌ Node.js not found. Install Node.js 18+ first."
  echo "   https://nodejs.org/"
  exit 1
fi

NODE_VER=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VER" -lt 18 ]; then
  echo "❌ Node.js 18+ required. Current: $(node -v)"
  exit 1
fi
echo "✅ Node.js $(node -v)"

# Setup .env
if [ -f "backend/.env" ]; then
  echo ""
  echo "⚠️  backend/.env already exists."
  read -p "   Overwrite? (y/N): " overwrite
  if [ "$overwrite" != "y" ] && [ "$overwrite" != "Y" ]; then
    echo "   Skipping .env setup."
    SKIP_ENV=true
  fi
fi

if [ "$SKIP_ENV" != "true" ]; then
  echo ""
  echo "📋 GitHub OAuth Setup"
  echo "   1. Go to: https://github.com/settings/developers"
  echo "   2. Click 'New OAuth App'"
  echo "   3. Fill in:"
  echo "      • Application name: DriftLens"
  echo "      • Homepage URL: http://localhost:5173"
  echo "      • Callback URL: http://localhost:3001/api/auth/github/callback"
  echo "   4. Click 'Register application'"
  echo ""
  
  read -p "   GitHub Client ID: " GH_CLIENT_ID
  read -p "   GitHub Client Secret: " GH_CLIENT_SECRET
  
  # Generate JWT secret
  JWT_SECRET=$(openssl rand -hex 32 2>/dev/null || node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
  
  cat > backend/.env << ENVEOF
PORT=3001
NODE_ENV=development
GITHUB_CLIENT_ID=${GH_CLIENT_ID}
GITHUB_CLIENT_SECRET=${GH_CLIENT_SECRET}
GITHUB_CALLBACK_URL=http://localhost:3001/api/auth/github/callback
FRONTEND_URL=http://localhost:5173
JWT_SECRET=${JWT_SECRET}
DB_PATH=./data/driftlens.db
ENVEOF

  echo ""
  echo "✅ backend/.env created"
fi

# Install dependencies
echo ""
echo "📦 Installing dependencies..."
cd backend && npm install && cd ..
cd frontend && npm install && cd ..
echo "✅ Dependencies installed"

echo ""
echo "🚀 Setup complete! Run DriftLens:"
echo ""
echo "   Terminal 1:  cd backend && npm run dev"
echo "   Terminal 2:  cd frontend && npm run dev"
echo ""
echo "   Then open: http://localhost:5173"
echo ""
