const request = require('supertest');
const path = require('path');
const fs = require('fs');
const NetflixCodeServer = require('../server');
const Database = require('../database');

describe('Netflix Code Monitor Server', () => {
  let server;
  let app;
  let testDbPath;

  beforeAll(async () => {
    // Set up test environment
    process.env.NODE_ENV = 'test';
    process.env.PORT = '0'; // Use random available port
    testDbPath = path.join(__dirname, 'test.db');
    process.env.DB_PATH = testDbPath;
    
    // Disable email monitoring for tests
    delete process.env.EMAIL_USER;
    delete process.env.EMAIL_PASSWORD;

    // Create server instance
    server = new NetflixCodeServer();
    app = server.app;
    
    // Initialize database
    await server.database.init();
  });

  afterAll(async () => {
    // Clean up
    if (server) {
      await server.database.close();
    }
    
    // Remove test database file
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  beforeEach(async () => {
    // Clear database before each test
    await server.database.db.run('DELETE FROM netflix_codes');
  });

  describe('Health Check', () => {
    test('GET /health should return server status', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body).toHaveProperty('status', 'ok');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body).toHaveProperty('uptime');
      expect(response.body).toHaveProperty('database');
      expect(response.body).toHaveProperty('emailMonitor');
    });
  });

  describe('API Endpoints', () => {
    describe('GET /api/codes', () => {
      test('should return empty array when no codes exist', async () => {
        const response = await request(app)
          .get('/api/codes')
          .expect(200);

        expect(response.body.codes).toEqual([]);
        expect(response.body.pagination.totalItems).toBe(0);
      });

      test('should return codes with pagination', async () => {
        // Insert test data
        const testCode = {
          code: 'TEST123',
          senderEmail: 'test@netflix.com',
          subject: 'Test Verification Code',
          receivedAt: new Date()
        };

        await server.database.insertCode(testCode);

        const response = await request(app)
          .get('/api/codes')
          .expect(200);

        expect(response.body.codes).toHaveLength(1);
        expect(response.body.codes[0].code).toBe('TEST123');
        expect(response.body.pagination.totalItems).toBe(1);
      });

      test('should handle pagination parameters', async () => {
        // Insert multiple test codes
        for (let i = 1; i <= 25; i++) {
          await server.database.insertCode({
            code: `TEST${i.toString().padStart(3, '0')}`,
            senderEmail: 'test@netflix.com',
            subject: `Test Code ${i}`,
            receivedAt: new Date()
          });
        }

        const response = await request(app)
          .get('/api/codes?page=2&limit=10')
          .expect(200);

        expect(response.body.codes).toHaveLength(10);
        expect(response.body.pagination.currentPage).toBe(2);
        expect(response.body.pagination.totalItems).toBe(25);
      });

      test('should handle search parameter', async () => {
        await server.database.insertCode({
          code: 'SEARCH123',
          senderEmail: 'netflix@example.com',
          subject: 'Netflix Verification Code',
          receivedAt: new Date()
        });

        await server.database.insertCode({
          code: 'OTHER456',
          senderEmail: 'other@example.com',
          subject: 'Other Email',
          receivedAt: new Date()
        });

        const response = await request(app)
          .get('/api/codes?search=SEARCH')
          .expect(200);

        expect(response.body.codes).toHaveLength(1);
        expect(response.body.codes[0].code).toBe('SEARCH123');
      });

      test('should handle sorting parameters', async () => {
        const codes = ['ZZZ999', 'AAA111', 'MMM555'];
        
        for (const code of codes) {
          await server.database.insertCode({
            code,
            senderEmail: 'test@netflix.com',
            subject: 'Test Code',
            receivedAt: new Date()
          });
        }

        const response = await request(app)
          .get('/api/codes?sortBy=code&sortOrder=ASC')
          .expect(200);

        expect(response.body.codes[0].code).toBe('AAA111');
        expect(response.body.codes[1].code).toBe('MMM555');
        expect(response.body.codes[2].code).toBe('ZZZ999');
      });
    });

    describe('GET /api/codes/latest', () => {
      test('should return 404 when no codes exist', async () => {
        await request(app)
          .get('/api/codes/latest')
          .expect(404);
      });

      test('should return latest code', async () => {
        const oldCode = {
          code: 'OLD123',
          senderEmail: 'test@netflix.com',
          subject: 'Old Code',
          receivedAt: new Date(Date.now() - 1000000)
        };

        const newCode = {
          code: 'NEW456',
          senderEmail: 'test@netflix.com',
          subject: 'New Code',
          receivedAt: new Date()
        };

        await server.database.insertCode(oldCode);
        await server.database.insertCode(newCode);

        const response = await request(app)
          .get('/api/codes/latest')
          .expect(200);

        expect(response.body.code).toBe('NEW456');
      });
    });

    describe('GET /api/codes/stats', () => {
      test('should return statistics', async () => {
        // Insert test codes
        await server.database.insertCode({
          code: 'STAT1',
          senderEmail: 'test@netflix.com',
          subject: 'Test Code 1',
          receivedAt: new Date()
        });

        const response = await request(app)
          .get('/api/codes/stats')
          .expect(200);

        expect(response.body).toHaveProperty('totalCodes');
        expect(response.body).toHaveProperty('todaysCodes');
        expect(response.body).toHaveProperty('lastCodeReceived');
        expect(response.body.totalCodes).toBe(1);
      });
    });

    describe('GET /api/codes/date-range', () => {
      test('should require start and end dates', async () => {
        await request(app)
          .get('/api/codes/date-range')
          .expect(400);

        await request(app)
          .get('/api/codes/date-range?startDate=2023-01-01')
          .expect(400);
      });

      test('should return codes in date range', async () => {
        const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);

        await server.database.insertCode({
          code: 'RANGE123',
          senderEmail: 'test@netflix.com',
          subject: 'Test Code',
          receivedAt: new Date()
        });

        const response = await request(app)
          .get(`/api/codes/date-range?startDate=${yesterday.toISOString()}&endDate=${tomorrow.toISOString()}`)
          .expect(200);

        expect(response.body).toHaveLength(1);
        expect(response.body[0].code).toBe('RANGE123');
      });
    });

    describe('DELETE /api/codes/:id', () => {
      test('should delete existing code', async () => {
        const insertedCode = await server.database.insertCode({
          code: 'DELETE123',
          senderEmail: 'test@netflix.com',
          subject: 'Test Code',
          receivedAt: new Date()
        });

        await request(app)
          .delete(`/api/codes/${insertedCode.id}`)
          .expect(200);

        // Verify code is deleted
        const codes = await server.database.getCodes();
        expect(codes.codes).toHaveLength(0);
      });

      test('should return 404 for non-existent code', async () => {
        await request(app)
          .delete('/api/codes/999999')
          .expect(404);
      });

      test('should return 400 for invalid ID', async () => {
        await request(app)
          .delete('/api/codes/invalid')
          .expect(400);
      });
    });
  });

  describe('Monitor Endpoints', () => {
    describe('GET /api/monitor/status', () => {
      test('should return monitor status', async () => {
        const response = await request(app)
          .get('/api/monitor/status')
          .expect(200);

        expect(response.body).toHaveProperty('isMonitoring');
        expect(response.body).toHaveProperty('isConnected');
        expect(response.body).toHaveProperty('reconnectAttempts');
        expect(response.body).toHaveProperty('config');
      });
    });

    describe('POST /api/monitor/start', () => {
      test('should handle start monitoring request', async () => {
        // This will fail in test environment due to missing email config
        // but should not crash the server
        const response = await request(app)
          .post('/api/monitor/start')
          .expect(500);

        expect(response.body).toHaveProperty('error');
      });
    });

    describe('POST /api/monitor/stop', () => {
      test('should handle stop monitoring request', async () => {
        await request(app)
          .post('/api/monitor/stop')
          .expect(200);
      });
    });
  });

  describe('Static File Serving', () => {
    test('should serve index.html at root path', async () => {
      const response = await request(app)
        .get('/')
        .expect(200);

      expect(response.text).toContain('Netflix Code Monitor Dashboard');
    });

    test('should return 404 for non-existent routes', async () => {
      await request(app)
        .get('/non-existent-route')
        .expect(404);
    });
  });

  describe('Security Headers', () => {
    test('should include security headers', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.headers).toHaveProperty('x-content-type-options');
      expect(response.headers).toHaveProperty('x-frame-options');
    });
  });

  describe('Rate Limiting', () => {
    test('should not rate limit normal usage', async () => {
      // Make several requests within limit
      for (let i = 0; i < 5; i++) {
        await request(app)
          .get('/api/codes')
          .expect(200);
      }
    });
  });
});