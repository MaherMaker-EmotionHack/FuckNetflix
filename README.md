# Netflix Code Monitor

A comprehensive Node.js Express application that automatically monitors your email inbox via IMAP to detect and extract Netflix verification codes in real-time. Features a modern web dashboard with live updates, secure SQLite storage, and complete CI/CD pipeline setup.

![Netflix Code Monitor Dashboard](https://img.shields.io/badge/Dashboard-Live-green)
![Node.js](https://img.shields.io/badge/Node.js-16%2B-green)
![Express](https://img.shields.io/badge/Express-4.18-blue)
![SQLite](https://img.shields.io/badge/SQLite-3-orange)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4.7-red)

## ✨ Features

- **Real-time Email Monitoring**: IMAP-based email monitoring for instant Netflix code detection
- **Live Dashboard**: Modern, responsive web interface with real-time updates via WebSockets
- **Smart Code Extraction**: Advanced pattern matching to extract verification codes from various email formats
- **Secure Storage**: SQLite database with comprehensive code history and metadata
- **RESTful API**: Complete API with pagination, filtering, and sorting capabilities
- **Production Ready**: Security headers, rate limiting, error handling, and graceful shutdown
- **CI/CD Pipeline**: Automated testing, code quality checks, and deployment workflows
- **Multi-Platform Deployment**: Ready for Heroku, Railway, Render, Vercel, and other cloud platforms

## 🚀 Quick Start

### Prerequisites

- Node.js 16+ and npm 8+
- An email account with IMAP access (Gmail, Outlook, etc.)
- App-specific password for email authentication

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/netflix-code-monitor.git
   cd netflix-code-monitor
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` with your email credentials:
   ```env
   # Server Configuration
   PORT=3000
   NODE_ENV=development
   
   # Email Configuration (IMAP)
   EMAIL_HOST=imap.gmail.com
   EMAIL_PORT=993
   EMAIL_USER=your-email@gmail.com
   EMAIL_PASSWORD=your-app-password
   EMAIL_TLS=true
   EMAIL_SEARCH_FROM=netflix
   
   # Database Configuration
   DB_PATH=./netflix_codes.db
   DB_INIT_ON_START=true
   ```

4. **Start the application**
   ```bash
   # Development mode with auto-restart
   npm run dev
   
   # Production mode
   npm start
   ```

5. **Access the dashboard**
   Open your browser and navigate to `http://localhost:3000`

## 📧 Email Setup Guide

### Gmail Setup

1. **Enable 2-Factor Authentication** on your Google account
2. **Generate an App Password**:
   - Go to Google Account settings
   - Security → 2-Step Verification → App passwords
   - Generate password for "Mail"
3. **Use the app password** in your `.env` file (not your regular password)

### Other Email Providers

| Provider | IMAP Host | Port | TLS |
|----------|-----------|------|-----|
| Gmail | imap.gmail.com | 993 | true |
| Outlook | outlook.office365.com | 993 | true |
| Yahoo | imap.mail.yahoo.com | 993 | true |
| iCloud | imap.mail.me.com | 993 | true |

## 🛠️ Development

### Project Structure

```
/
├── .github/workflows/     # GitHub Actions CI/CD
├── public/               # Static frontend files
│   ├── index.html       # Main dashboard
│   └── app.js           # Client-side JavaScript
├── scripts/             # Deployment and setup scripts
├── tests/               # Test suites
├── server.js            # Main Express server
├── database.js          # SQLite database helper
├── emailMonitor.js      # IMAP email monitoring
├── package.json         # Dependencies and scripts
└── README.md           # This file
```

### Available Scripts

```bash
# Development
npm run dev              # Start with nodemon auto-restart
npm test                 # Run test suite
npm run test:watch       # Run tests in watch mode

# Code Quality
npm run lint             # Run ESLint
npm run lint:fix         # Fix ESLint issues
npm run format           # Format code with Prettier

# Production
npm start                # Start production server
npm run build            # No-op (no build step required)
```

### API Endpoints

#### Codes Management
- `GET /api/codes` - List all codes with pagination and filtering
- `GET /api/codes/latest` - Get the most recent code
- `GET /api/codes/stats` - Get database statistics
- `GET /api/codes/date-range` - Get codes within date range
- `DELETE /api/codes/:id` - Delete a specific code

#### Monitor Control
- `GET /api/monitor/status` - Get monitoring status
- `POST /api/monitor/start` - Start email monitoring
- `POST /api/monitor/stop` - Stop email monitoring
- `POST /api/monitor/test` - Test email connection

#### Health Check
- `GET /health` - Server health and status information

### Query Parameters

#### GET /api/codes
- `page` (number): Page number (default: 1)
- `limit` (number): Items per page (default: 20, max: 100)
- `search` (string): Search in code, email, or subject
- `sortBy` (string): Sort by field (id, code, sender_email, subject, received_at, created_at)
- `sortOrder` (string): ASC or DESC (default: DESC)

Example: `/api/codes?page=1&limit=10&search=netflix&sortBy=received_at&sortOrder=DESC`

## 🔒 Security Features

- **Helmet.js**: Security headers (CSP, HSTS, etc.)
- **CORS**: Configurable cross-origin resource sharing
- **Rate Limiting**: API endpoint protection
- **Input Validation**: SQL injection prevention with prepared statements
- **Environment Variables**: Sensitive data protection
- **Secure Headers**: XSS and clickjacking protection

## 🧪 Testing

The project includes comprehensive test coverage:

```bash
# Run all tests
npm test

# Run tests with coverage
npm run test -- --coverage

# Run specific test file
npm test tests/server.test.js
```

### Test Coverage

- **Server API**: All endpoints and middleware
- **Database Operations**: CRUD operations and error handling
- **Email Monitoring**: Pattern matching and code extraction
- **Security**: Rate limiting and input validation

## 🚀 Deployment

### Environment Variables for Production

```env
NODE_ENV=production
PORT=3000
EMAIL_HOST=imap.gmail.com
EMAIL_PORT=993
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-password
EMAIL_TLS=true
DB_PATH=./netflix_codes.db
CORS_ORIGIN=https://your-domain.com
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=100
```

### Platform-Specific Deployment

#### Heroku
```bash
# Install Heroku CLI and login
heroku create your-app-name
heroku config:set NODE_ENV=production
heroku config:set EMAIL_USER=your-email@gmail.com
heroku config:set EMAIL_PASSWORD=your-app-password
# ... set other environment variables
git push heroku main
```

#### Railway
```bash
# Install Railway CLI
railway login
railway new
railway add
# Configure environment variables in Railway dashboard
railway up
```

#### Render
1. Connect your GitHub repository
2. Set build command: `npm install`
3. Set start command: `npm start`
4. Configure environment variables in dashboard

### Docker Deployment (Optional)

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

## 🔧 Configuration

### Database Configuration

The SQLite database is automatically created and initialized. For production:

```env
DB_PATH=./production.db
DB_INIT_ON_START=true
```

### Email Monitoring Configuration

Customize email monitoring behavior:

```env
EMAIL_SEARCH_FROM=netflix          # Filter emails from specific sender
EMAIL_TLS=true                     # Use TLS encryption
EMAIL_PORT=993                     # IMAP port
```

### Security Configuration

```env
CORS_ORIGIN=https://yourdomain.com # Allowed origins
RATE_LIMIT_WINDOW_MS=900000        # Rate limit window (15 minutes)
RATE_LIMIT_MAX=100                 # Max requests per window
```

## 🔍 Troubleshooting

### Common Issues

#### Email Connection Fails
- Verify IMAP settings for your email provider
- Ensure app-specific password is used (not regular password)
- Check if 2FA is enabled and configured correctly
- Verify firewall settings allow IMAP connections

#### Database Issues
- Ensure write permissions in application directory
- Check disk space availability
- Verify SQLite3 is properly installed

#### Performance Issues
- Increase rate limit values for high-traffic usage
- Consider database indexing for large datasets
- Monitor memory usage with PM2 or similar tools

### Debug Mode

Enable detailed logging:

```env
NODE_ENV=development
LOG_LEVEL=debug
```

### Health Check

Monitor application health via `/health` endpoint:

```json
{
  "status": "ok",
  "timestamp": "2023-12-07T12:00:00Z",
  "uptime": 3600,
  "database": true,
  "emailMonitor": {
    "isMonitoring": true,
    "isConnected": true,
    "reconnectAttempts": 0
  }
}
```

## 📊 Monitoring and Analytics

### Application Metrics

The dashboard provides real-time metrics:
- Total codes captured
- Codes received today
- Last code timestamp
- Monitor connection status

### Database Statistics

Query `/api/codes/stats` for:
```json
{
  "totalCodes": 150,
  "todaysCodes": 5,
  "lastCodeReceived": "2023-12-07T11:30:00Z"
}
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/new-feature`
3. Make your changes
4. Run tests: `npm test`
5. Commit changes: `git commit -am 'Add new feature'`
6. Push to branch: `git push origin feature/new-feature`
7. Submit a pull request

### Development Guidelines

- Follow ESLint and Prettier configuration
- Maintain test coverage above 80%
- Update documentation for new features
- Follow semantic versioning for releases

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **Express.js** - Web application framework
- **Socket.IO** - Real-time communication
- **SQLite** - Embedded database
- **Tailwind CSS** - Utility-first CSS framework
- **node-imap** - IMAP client for Node.js
- **mailparser** - Email parsing library

## 📞 Support

- **Issues**: [GitHub Issues](https://github.com/yourusername/netflix-code-monitor/issues)
- **Discussions**: [GitHub Discussions](https://github.com/yourusername/netflix-code-monitor/discussions)
- **Security**: Send security issues to security@yourdomain.com

## 📈 Roadmap

- [ ] Mobile app for code notifications
- [ ] Support for multiple email accounts
- [ ] Code export functionality
- [ ] Advanced filtering and analytics
- [ ] Integration with password managers
- [ ] Webhook notifications
- [ ] Docker containerization
- [ ] Database migration tools

---

**Made with ❤️ for the Netflix community**