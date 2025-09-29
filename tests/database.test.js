const Database = require('../database');
const path = require('path');
const fs = require('fs');

describe('Database', () => {
  let database;
  let testDbPath;

  beforeEach(async () => {
    testDbPath = path.join(__dirname, `test-${Date.now()}.db`);
    database = new Database(testDbPath);
    await database.init();
  });

  afterEach(async () => {
    if (database) {
      await database.close();
    }
    
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  describe('Initialization', () => {
    test('should create database and tables', async () => {
      expect(database.isConnected()).toBe(true);
      expect(fs.existsSync(testDbPath)).toBe(true);
    });
  });

  describe('Code Operations', () => {
    test('should insert and retrieve codes', async () => {
      const codeData = {
        code: 'TEST123',
        senderEmail: 'test@netflix.com',
        subject: 'Test Verification Code',
        receivedAt: new Date()
      };

      const insertedCode = await database.insertCode(codeData);
      expect(insertedCode).toHaveProperty('id');
      expect(insertedCode.code).toBe('TEST123');

      const result = await database.getCodes();
      expect(result.codes).toHaveLength(1);
      expect(result.codes[0].code).toBe('TEST123');
    });

    test('should handle pagination', async () => {
      // Insert multiple codes
      for (let i = 1; i <= 25; i++) {
        await database.insertCode({
          code: `TEST${i.toString().padStart(3, '0')}`,
          senderEmail: 'test@netflix.com',
          subject: `Test Code ${i}`,
          receivedAt: new Date()
        });
      }

      const page1 = await database.getCodes({ page: 1, limit: 10 });
      expect(page1.codes).toHaveLength(10);
      expect(page1.pagination.currentPage).toBe(1);
      expect(page1.pagination.totalItems).toBe(25);

      const page2 = await database.getCodes({ page: 2, limit: 10 });
      expect(page2.codes).toHaveLength(10);
      expect(page2.pagination.currentPage).toBe(2);
    });

    test('should search codes', async () => {
      await database.insertCode({
        code: 'SEARCH123',
        senderEmail: 'netflix@example.com',
        subject: 'Netflix Verification Code',
        receivedAt: new Date()
      });

      await database.insertCode({
        code: 'OTHER456',
        senderEmail: 'other@example.com',
        subject: 'Other Email',
        receivedAt: new Date()
      });

      const result = await database.getCodes({ search: 'SEARCH' });
      expect(result.codes).toHaveLength(1);
      expect(result.codes[0].code).toBe('SEARCH123');

      const result2 = await database.getCodes({ search: 'netflix' });
      expect(result2.codes).toHaveLength(1);
      expect(result2.codes[0].sender_email).toBe('netflix@example.com');
    });

    test('should sort codes', async () => {
      const codes = ['ZZZ999', 'AAA111', 'MMM555'];
      
      for (const code of codes) {
        await database.insertCode({
          code,
          senderEmail: 'test@netflix.com',
          subject: 'Test Code',
          receivedAt: new Date()
        });
      }

      const resultAsc = await database.getCodes({ sortBy: 'code', sortOrder: 'ASC' });
      expect(resultAsc.codes[0].code).toBe('AAA111');
      expect(resultAsc.codes[1].code).toBe('MMM555');
      expect(resultAsc.codes[2].code).toBe('ZZZ999');

      const resultDesc = await database.getCodes({ sortBy: 'code', sortOrder: 'DESC' });
      expect(resultDesc.codes[0].code).toBe('ZZZ999');
      expect(resultDesc.codes[1].code).toBe('MMM555');
      expect(resultDesc.codes[2].code).toBe('AAA111');
    });

    test('should get latest code', async () => {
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

      await database.insertCode(oldCode);
      await database.insertCode(newCode);

      const latest = await database.getLatestCode();
      expect(latest.code).toBe('NEW456');
    });

    test('should get codes by date range', async () => {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const today = new Date();
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);

      await database.insertCode({
        code: 'YESTERDAY',
        senderEmail: 'test@netflix.com',
        subject: 'Yesterday Code',
        receivedAt: yesterday
      });

      await database.insertCode({
        code: 'TODAY',
        senderEmail: 'test@netflix.com',
        subject: 'Today Code',
        receivedAt: today
      });

      const codes = await database.getCodesByDateRange(yesterday, tomorrow);
      expect(codes).toHaveLength(2);

      const todayOnly = await database.getCodesByDateRange(today, tomorrow);
      expect(todayOnly).toHaveLength(1);
      expect(todayOnly[0].code).toBe('TODAY');
    });

    test('should delete codes', async () => {
      const insertedCode = await database.insertCode({
        code: 'DELETE123',
        senderEmail: 'test@netflix.com',
        subject: 'Test Code',
        receivedAt: new Date()
      });

      const deleteResult = await database.deleteCode(insertedCode.id);
      expect(deleteResult.deletedRows).toBe(1);

      const codes = await database.getCodes();
      expect(codes.codes).toHaveLength(0);
    });

    test('should get statistics', async () => {
      await database.insertCode({
        code: 'STAT1',
        senderEmail: 'test@netflix.com',
        subject: 'Test Code 1',
        receivedAt: new Date()
      });

      await database.insertCode({
        code: 'STAT2',
        senderEmail: 'test@netflix.com',
        subject: 'Test Code 2',
        receivedAt: new Date()
      });

      const stats = await database.getStats();
      expect(stats.totalCodes).toBe(2);
      expect(stats.todaysCodes).toBe(2);
      expect(stats.lastCodeReceived).toBeTruthy();
    });
  });

  describe('Error Handling', () => {
    test('should handle database errors gracefully', async () => {
      await database.close();
      
      // Attempting operations on closed database should throw errors
      await expect(database.insertCode({
        code: 'ERROR123',
        senderEmail: 'test@netflix.com',
        subject: 'Error Test',
        receivedAt: new Date()
      })).rejects.toThrow();
    });
  });
});