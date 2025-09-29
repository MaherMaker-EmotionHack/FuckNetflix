#!/bin/bash

# Netflix Code Monitor Deployment Script
# This script handles deployment to various cloud platforms

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
PROJECT_NAME="netflix-code-monitor"
NODE_VERSION="18"

# Functions
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check prerequisites
check_prerequisites() {
    log_info "Checking prerequisites..."
    
    # Check Node.js
    if ! command -v node &> /dev/null; then
        log_error "Node.js is not installed"
        exit 1
    fi
    
    NODE_VER=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$NODE_VER" -lt 16 ]; then
        log_error "Node.js version 16 or higher is required"
        exit 1
    fi
    
    # Check npm
    if ! command -v npm &> /dev/null; then
        log_error "npm is not installed"
        exit 1
    fi
    
    log_success "Prerequisites check passed"
}

# Install dependencies
install_dependencies() {
    log_info "Installing dependencies..."
    npm ci --only=production
    log_success "Dependencies installed"
}

# Run tests
run_tests() {
    if [ "$SKIP_TESTS" != "true" ]; then
        log_info "Running tests..."
        npm test
        log_success "All tests passed"
    else
        log_warning "Tests skipped"
    fi
}

# Build application (if needed)
build_application() {
    log_info "Building application..."
    # No build step required for this Node.js app
    log_success "Build completed"
}

# Deploy to Heroku
deploy_heroku() {
    log_info "Deploying to Heroku..."
    
    if ! command -v heroku &> /dev/null; then
        log_error "Heroku CLI is not installed"
        exit 1
    fi
    
    # Check if Heroku app exists
    if ! heroku apps:info "$PROJECT_NAME" &> /dev/null; then
        log_info "Creating Heroku app..."
        heroku apps:create "$PROJECT_NAME"
    fi
    
    # Set config vars
    heroku config:set NODE_ENV=production --app "$PROJECT_NAME"
    
    # Deploy
    git push heroku main
    
    # Run database migrations (if needed)
    # heroku run npm run migrate --app "$PROJECT_NAME"
    
    log_success "Deployed to Heroku: https://$PROJECT_NAME.herokuapp.com"
}

# Deploy to Railway
deploy_railway() {
    log_info "Deploying to Railway..."
    
    if ! command -v railway &> /dev/null; then
        log_error "Railway CLI is not installed"
        log_info "Install with: npm install -g @railway/cli"
        exit 1
    fi
    
    # Login check
    if ! railway whoami &> /dev/null; then
        log_error "Not logged in to Railway"
        log_info "Login with: railway login"
        exit 1
    fi
    
    # Deploy
    railway up
    
    log_success "Deployed to Railway"
}

# Deploy to Render
deploy_render() {
    log_info "Deploying to Render..."
    log_warning "Render deployment requires manual setup through their dashboard"
    log_info "Visit: https://dashboard.render.com"
    log_info "Connect your GitHub repository and configure the service"
}

# Deploy to Vercel
deploy_vercel() {
    log_info "Deploying to Vercel..."
    
    if ! command -v vercel &> /dev/null; then
        log_error "Vercel CLI is not installed"
        log_info "Install with: npm install -g vercel"
        exit 1
    fi
    
    # Deploy
    vercel --prod
    
    log_success "Deployed to Vercel"
}

# Health check
health_check() {
    local url=$1
    log_info "Running health check on $url"
    
    # Wait for deployment to be ready
    sleep 30
    
    if curl -f "$url/health" &> /dev/null; then
        log_success "Health check passed"
    else
        log_error "Health check failed"
        exit 1
    fi
}

# Main deployment function
deploy() {
    local platform=${1:-heroku}
    
    log_info "Starting deployment to $platform..."
    
    check_prerequisites
    install_dependencies
    run_tests
    build_application
    
    case $platform in
        heroku)
            deploy_heroku
            health_check "https://$PROJECT_NAME.herokuapp.com"
            ;;
        railway)
            deploy_railway
            ;;
        render)
            deploy_render
            ;;
        vercel)
            deploy_vercel
            ;;
        all)
            log_info "Deploying to all platforms..."
            deploy_heroku
            deploy_railway
            deploy_vercel
            ;;
        *)
            log_error "Unknown platform: $platform"
            log_info "Supported platforms: heroku, railway, render, vercel, all"
            exit 1
            ;;
    esac
    
    log_success "Deployment completed successfully!"
}

# Print usage
usage() {
    echo "Usage: $0 [platform]"
    echo ""
    echo "Platforms:"
    echo "  heroku   - Deploy to Heroku (default)"
    echo "  railway  - Deploy to Railway"
    echo "  render   - Deploy to Render"
    echo "  vercel   - Deploy to Vercel"
    echo "  all      - Deploy to all platforms"
    echo ""
    echo "Environment variables:"
    echo "  SKIP_TESTS=true  - Skip running tests"
    echo ""
    echo "Examples:"
    echo "  $0                    # Deploy to Heroku"
    echo "  $0 railway           # Deploy to Railway"
    echo "  SKIP_TESTS=true $0   # Deploy without running tests"
}

# Handle script arguments
if [ "$1" = "-h" ] || [ "$1" = "--help" ]; then
    usage
    exit 0
fi

# Main execution
if [ $# -eq 0 ]; then
    deploy heroku
else
    deploy "$1"
fi