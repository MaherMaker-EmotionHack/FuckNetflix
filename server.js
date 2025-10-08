require('dotenv').config();
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');

const Database = require('./database');
const EmailMonitor = require('./emailMonitor');

class NetflixCodeServer {
  constructor() {
    this.app = express();
    this.server = http.createServer(this.app);
    this.io = socketIo(this.server, {
      cors: {
        origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
        methods: ['GET', 'POST'],
      },
    });

    this.database = new Database();
    this.emailMonitor = new EmailMonitor(process.env, this.database);
    this.port = process.env.PORT || 8080;

    this.setupMiddleware();
    this.setupRoutes();
    this.setupSocketEvents();
    this.setupEmailMonitorEvents();
  }

  /**
   * Set up Express middleware
   */
  setupMiddleware() {
    // Security headers
    this.app.use(helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://cdn.tailwindcss.com"],
          scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.tailwindcss.com", "https://cdn.socket.io"],
          connectSrc: ["'self'", "ws:", "wss:"],
        },
      },
    }));

    // CORS
    this.app.use(cors({
      origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }));

    // Rate limiting
    const limiter = rateLimit({
      windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
      max: parseInt(process.env.RATE_LIMIT_MAX) || 100, // limit each IP to 100 requests per windowMs
      message: 'Too many requests from this IP, please try again later.',
    });
    this.app.use('/api', limiter);

    // Body parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Serve static files
    this.app.use(express.static(path.join(__dirname, 'public')));

    // Request logging
    this.app.use((req, res, next) => {
      console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
      next();
    });
  }

  /**
   * Set up API routes
   */
  setupRoutes() {
    // Health check endpoint
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        database: this.database.isConnected(),
        emailMonitor: this.emailMonitor.getStatus(),
      });
    });

    // API Routes
    this.app.get('/api/codes', this.getCodesHandler.bind(this));
    this.app.get('/api/codes/latest', this.getLatestCodeHandler.bind(this));
    this.app.get('/api/codes/stats', this.getStatsHandler.bind(this));
    this.app.get('/api/codes/date-range', this.getCodesByDateRangeHandler.bind(this));
    this.app.delete('/api/codes/:id', this.deleteCodeHandler.bind(this));
    
    // Email monitor control endpoints
    this.app.get('/api/monitor/status', this.getMonitorStatusHandler.bind(this));
    this.app.post('/api/monitor/start', this.startMonitorHandler.bind(this));
    this.app.post('/api/monitor/stop', this.stopMonitorHandler.bind(this));
    this.app.post('/api/monitor/test', this.testConnectionHandler.bind(this));
    this.app.post('/api/monitor/fetch-recent', this.fetchRecentHandler.bind(this));

    // Serve main application
    this.app.get('/', (req, res) => {
      res.sendFile(path.join(__dirname, 'public', 'index.html'));
    });

    // Debug route for deployment
    this.app.get('/debug', (req, res) => {
      res.json({
        status: 'Server is running',
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development',
        port: this.port,
        host: req.get('host'),
        userAgent: req.get('user-agent'),
        requestedUrl: req.originalUrl,
      });
    });

    // Error handling middleware
    this.app.use(this.errorHandler.bind(this));

    // 404 handler
    this.app.use('*', (req, res) => {
      res.status(404).json({ error: 'Route not found' });
    });
  }

  /**
   * Get Netflix codes with pagination and filtering
   */
  async getCodesHandler(req, res) {
    try {
      const options = {
        page: parseInt(req.query.page) || 1,
        limit: parseInt(req.query.limit) || 20,
        search: req.query.search || '',
        sortBy: req.query.sortBy || 'created_at',
        sortOrder: req.query.sortOrder || 'DESC',
      };

      // Validate pagination parameters
      if (options.page < 1) options.page = 1;
      if (options.limit < 1 || options.limit > 100) options.limit = 20;

      const result = await this.database.getCodes(options);
      res.json(result);
    } catch (error) {
      console.error('Error getting codes:', error.message);
      res.status(500).json({ error: 'Failed to retrieve codes' });
    }
  }

  /**
   * Get the latest Netflix code
   */
  async getLatestCodeHandler(req, res) {
    try {
      const latestCode = await this.database.getLatestCode();
      if (latestCode) {
        res.json(latestCode);
      } else {
        res.status(404).json({ error: 'No codes found' });
      }
    } catch (error) {
      console.error('Error getting latest code:', error.message);
      res.status(500).json({ error: 'Failed to retrieve latest code' });
    }
  }

  /**
   * Get database statistics
   */
  async getStatsHandler(req, res) {
    try {
      const stats = await this.database.getStats();
      res.json(stats);
    } catch (error) {
      console.error('Error getting stats:', error.message);
      res.status(500).json({ error: 'Failed to retrieve statistics' });
    }
  }

  /**
   * Get codes by date range
   */
  async getCodesByDateRangeHandler(req, res) {
    try {
      const { startDate, endDate } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ 
          error: 'Both startDate and endDate are required' 
        });
      }

      const start = new Date(startDate);
      const end = new Date(endDate);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ 
          error: 'Invalid date format. Use ISO date strings.' 
        });
      }

      const codes = await this.database.getCodesByDateRange(start, end);
      res.json(codes);
    } catch (error) {
      console.error('Error getting codes by date range:', error.message);
      res.status(500).json({ error: 'Failed to retrieve codes by date range' });
    }
  }

  /**
   * Delete a code by ID
   */
  async deleteCodeHandler(req, res) {
    try {
      const { id } = req.params;
      const codeId = parseInt(id);

      if (isNaN(codeId)) {
        return res.status(400).json({ error: 'Invalid code ID' });
      }

      const result = await this.database.deleteCode(codeId);
      
      if (result.deletedRows > 0) {
        res.json({ message: 'Code deleted successfully' });
        // Broadcast deletion to connected clients
        this.io.emit('codeDeleted', { id: codeId });
      } else {
        res.status(404).json({ error: 'Code not found' });
      }
    } catch (error) {
      console.error('Error deleting code:', error.message);
      res.status(500).json({ error: 'Failed to delete code' });
    }
  }

  /**
   * Get email monitor status
   */
  getMonitorStatusHandler(req, res) {
    res.json(this.emailMonitor.getStatus());
  }

  /**
   * Start email monitoring
   */
  async startMonitorHandler(req, res) {
    try {
      await this.emailMonitor.startMonitoring();
      res.json({ message: 'Email monitoring started successfully' });
    } catch (error) {
      console.error('Error starting monitor:', error.message);
      res.status(500).json({ error: 'Failed to start email monitoring' });
    }
  }

  /**
   * Stop email monitoring
   */
  async stopMonitorHandler(req, res) {
    try {
      await this.emailMonitor.stopMonitoring();
      res.json({ message: 'Email monitoring stopped successfully' });
    } catch (error) {
      console.error('Error stopping monitor:', error.message);
      res.status(500).json({ error: 'Failed to stop email monitoring' });
    }
  }

  /**
   * Test email connection
   */
  async testConnectionHandler(req, res) {
    try {
      await this.emailMonitor.testConnection();
      res.json({ message: 'Email connection test successful' });
    } catch (error) {
      console.error('Email connection test failed:', error.message);
      res.status(500).json({ 
        error: 'Email connection test failed', 
        details: error.message 
      });
    }
  }

  /**
   * Fetch recent emails (including already read ones)
   */
  async fetchRecentHandler(req, res) {
    try {
      const days = req.body.days !== undefined ? parseInt(req.body.days) : 1;
      
      if (!this.emailMonitor.isConnected) {
        return res.status(400).json({ 
          error: 'Email monitor is not connected. Start monitoring first.' 
        });
      }
      
      await this.emailMonitor.fetchRecentEmails(days);
      const message = days === 0 
        ? 'Fetching all Netflix emails...' 
        : `Fetching Netflix emails from the last ${days} day(s)...`;
      res.json({ 
        message,
        info: 'Check the server logs for results' 
      });
    } catch (error) {
      console.error('Error fetching recent emails:', error.message);
      res.status(500).json({ error: 'Failed to fetch recent emails' });
    }
  }

  /**
   * Set up Socket.IO events
   */
  setupSocketEvents() {
    this.io.on('connection', (socket) => {
      console.log(`Client connected: ${socket.id}`);

      // Send current status to new client
      socket.emit('monitorStatus', this.emailMonitor.getStatus());

      // Handle disconnection
      socket.on('disconnect', () => {
        console.log(`Client disconnected: ${socket.id}`);
      });

      // Handle client requests for latest data
      socket.on('requestLatestCode', async () => {
        try {
          const latestCode = await this.database.getLatestCode();
          socket.emit('latestCode', latestCode);
        } catch (error) {
          console.error('Error sending latest code:', error.message);
        }
      });

      socket.on('requestStats', async () => {
        try {
          const stats = await this.database.getStats();
          socket.emit('stats', stats);
        } catch (error) {
          console.error('Error sending stats:', error.message);
        }
      });
    });
  }

  /**
   * Set up email monitor event handlers
   */
  setupEmailMonitorEvents() {
    // Handle new codes
    this.emailMonitor.on('newCode', (codeData) => {
      console.log('Broadcasting new code to all clients');
      this.io.emit('newCode', codeData);
    });

    // Handle monitor errors
    this.emailMonitor.on('error', (error) => {
      console.error('Email monitor error:', error.message);
      this.io.emit('monitorError', { 
        message: error.message,
        timestamp: new Date().toISOString()
      });
    });
  }

  /**
   * Error handling middleware
   */
  errorHandler(error, req, res, next) {
    console.error('Unhandled error:', error);
    
    if (res.headersSent) {
      return next(error);
    }

    res.status(500).json({
      error: 'Internal server error',
      message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong',
    });
  }

  /**
   * Initialize the server
   */
  async initialize() {
    try {
      // Initialize database
      console.log('Initializing database...');
      await this.database.init();

      // Start email monitoring if configured
      if (process.env.EMAIL_USER && process.env.EMAIL_PASSWORD) {
        console.log('Starting email monitoring...');
        await this.emailMonitor.startMonitoring();
      } else {
        console.warn('Email credentials not configured. Email monitoring disabled.');
      }

      console.log('Server initialization completed');
    } catch (error) {
      console.error('Server initialization failed:', error.message);
      throw error;
    }
  }

  /**
   * Start the server
   */
  async start() {
    try {
      await this.initialize();

      this.server.listen(this.port, '0.0.0.0', () => {
        console.log(`Netflix Code Monitor server running on port ${this.port}`);
        console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
        console.log(`Access the dashboard at: http://localhost:${this.port}`);
      });

      // Graceful shutdown handlers
      process.on('SIGTERM', this.shutdown.bind(this));
      process.on('SIGINT', this.shutdown.bind(this));

    } catch (error) {
      console.error('Failed to start server:', error.message);
      process.exit(1);
    }
  }

  /**
   * Graceful shutdown
   */
  async shutdown() {
    console.log('Shutting down server...');

    try {
      // Stop email monitoring
      await this.emailMonitor.stopMonitoring();

      // Close database connection
      await this.database.close();

      // Close server
      this.server.close(() => {
        console.log('Server closed successfully');
        process.exit(0);
      });

      // Force close after 10 seconds
      setTimeout(() => {
        console.log('Force closing server');
        process.exit(1);
      }, 10000);

    } catch (error) {
      console.error('Error during shutdown:', error.message);
      process.exit(1);
    }
  }
}

// Start server if this file is run directly
if (require.main === module) {
  const server = new NetflixCodeServer();
  server.start();
}

module.exports = NetflixCodeServer;