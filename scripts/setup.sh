#!/bin/bash

# Netflix Code Monitor Setup Script
# This script sets up the development environment

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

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

# Banner
show_banner() {
    echo -e "${RED}"
    echo "███████╗██╗   ██╗ ██████╗██╗  ██╗    ███╗   ██╗███████╗████████╗███████╗██╗     ██╗██╗  ██╗"
    echo "██╔════╝██║   ██║██╔════╝██║ ██╔╝    ████╗  ██║██╔════╝╚══██╔══╝██╔════╝██║     ██║╚██╗██╔╝"
    echo "█████╗  ██║   ██║██║     █████╔╝     ██╔██╗ ██║█████╗     ██║   █████╗  ██║     ██║ ╚███╔╝ "
    echo "██╔══╝  ██║   ██║██║     ██╔═██╗     ██║╚██╗██║██╔══╝     ██║   ██╔══╝  ██║     ██║ ██╔██╗ "
    echo "██║     ╚██████╔╝╚██████╗██║  ██╗    ██║ ╚████║███████╗   ██║   ██║     ███████╗██║██╔╝ ██╗"
    echo "╚═╝      ╚═════╝  ╚═════╝╚═╝  ╚═╝    ╚═╝  ╚═══╝╚══════╝   ╚═╝   ╚═╝     ╚══════╝╚═╝╚═╝  ╚═╝"
    echo -e "${NC}"
    echo -e "${BLUE}            Code Monitor Setup${NC}"
    echo ""
}

# Check system requirements
check_system() {
    log_info "Checking system requirements..."
    
    # Check OS
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        OS="linux"
    elif [[ "$OSTYPE" == "darwin"* ]]; then
        OS="macos"
    elif [[ "$OSTYPE" == "msys" ]]; then
        OS="windows"
    else
        log_warning "Unknown operating system: $OSTYPE"
        OS="unknown"
    fi
    
    log_info "Operating System: $OS"
    
    # Check Node.js
    if command -v node &> /dev/null; then
        NODE_VERSION=$(node --version)
        log_success "Node.js found: $NODE_VERSION"
        
        # Check version
        NODE_MAJOR=$(echo $NODE_VERSION | cut -d'v' -f2 | cut -d'.' -f1)
        if [ "$NODE_MAJOR" -lt 16 ]; then
            log_error "Node.js version 16 or higher is required"
            exit 1
        fi
    else
        log_error "Node.js is not installed"
        log_info "Please install Node.js 16+ from https://nodejs.org/"
        exit 1
    fi
    
    # Check npm
    if command -v npm &> /dev/null; then
        NPM_VERSION=$(npm --version)
        log_success "npm found: $NPM_VERSION"
    else
        log_error "npm is not installed"
        exit 1
    fi
    
    # Check git
    if command -v git &> /dev/null; then
        GIT_VERSION=$(git --version)
        log_success "Git found: $GIT_VERSION"
    else
        log_warning "Git is not installed (optional but recommended)"
    fi
}

# Install dependencies
install_dependencies() {
    log_info "Installing project dependencies..."
    
    if [ -f "package.json" ]; then
        npm install
        log_success "Dependencies installed successfully"
    else
        log_error "package.json not found"
        exit 1
    fi
}

# Setup environment
setup_environment() {
    log_info "Setting up environment configuration..."
    
    if [ ! -f ".env" ]; then
        if [ -f ".env.example" ]; then
            cp .env.example .env
            log_success "Created .env from .env.example"
            log_warning "Please edit .env file with your email credentials"
        else
            log_error ".env.example file not found"
            exit 1
        fi
    else
        log_warning ".env file already exists"
    fi
}

# Setup database
setup_database() {
    log_info "Setting up database..."
    
    # Database will be created automatically when the server starts
    log_info "SQLite database will be created automatically on first run"
    log_success "Database setup configured"
}

# Setup Git hooks (optional)
setup_git_hooks() {
    if command -v git &> /dev/null && [ -d ".git" ]; then
        log_info "Setting up Git hooks..."
        
        # Pre-commit hook
        cat > .git/hooks/pre-commit << 'EOF'
#!/bin/bash
# Run linting and tests before commit
npm run lint
npm test
EOF
        
        chmod +x .git/hooks/pre-commit
        log_success "Git pre-commit hook installed"
    fi
}

# Verify installation
verify_installation() {
    log_info "Verifying installation..."
    
    # Check if all required files exist
    required_files=("server.js" "database.js" "emailMonitor.js" "package.json" ".env")
    
    for file in "${required_files[@]}"; do
        if [ -f "$file" ]; then
            log_success "✓ $file"
        else
            log_error "✗ $file (missing)"
            exit 1
        fi
    done
    
    # Test dependency installation
    if npm list &> /dev/null; then
        log_success "✓ All dependencies are properly installed"
    else
        log_error "✗ Dependency issues detected"
        npm list
        exit 1
    fi
}

# Show next steps
show_next_steps() {
    echo ""
    log_success "Setup completed successfully!"
    echo ""
    echo -e "${YELLOW}Next Steps:${NC}"
    echo "1. Edit the .env file with your email credentials:"
    echo "   - EMAIL_USER: Your email address"
    echo "   - EMAIL_PASSWORD: Your app-specific password"
    echo "   - EMAIL_HOST: Your IMAP server (e.g., imap.gmail.com)"
    echo ""
    echo "2. Start the development server:"
    echo "   npm run dev"
    echo ""
    echo "3. Open your browser and visit:"
    echo "   http://localhost:3000"
    echo ""
    echo -e "${BLUE}Useful Commands:${NC}"
    echo "   npm start          # Start production server"
    echo "   npm run dev        # Start development server"
    echo "   npm test           # Run tests"
    echo "   npm run lint       # Run code linting"
    echo "   npm run format     # Format code"
    echo ""
    echo -e "${BLUE}Documentation:${NC}"
    echo "   README.md          # Complete setup guide"
    echo "   http://localhost:3000/health  # Health check endpoint"
    echo ""
    echo -e "${GREEN}Happy coding! 🚀${NC}"
}

# Main setup function
main() {
    show_banner
    check_system
    install_dependencies
    setup_environment
    setup_database
    setup_git_hooks
    verify_installation
    show_next_steps
}

# Handle script arguments
if [ "$1" = "-h" ] || [ "$1" = "--help" ]; then
    echo "Netflix Code Monitor Setup Script"
    echo ""
    echo "Usage: $0 [options]"
    echo ""
    echo "Options:"
    echo "  -h, --help     Show this help message"
    echo "  --skip-deps    Skip dependency installation"
    echo "  --skip-git     Skip Git hooks setup"
    echo ""
    exit 0
fi

# Handle options
SKIP_DEPS=false
SKIP_GIT=false

while [[ $# -gt 0 ]]; do
    case $1 in
        --skip-deps)
            SKIP_DEPS=true
            shift
            ;;
        --skip-git)
            SKIP_GIT=true
            shift
            ;;
        *)
            log_error "Unknown option: $1"
            exit 1
            ;;
    esac
done

# Run setup
if [ "$SKIP_DEPS" = true ]; then
    log_warning "Skipping dependency installation"
else
    main
fi