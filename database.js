const sqlite3 = require('sqlite3').verbose();
const path = require('path');

class Database {
  constructor(dbPath = process.env.DB_PATH || './netflix_codes.db') {
    this.dbPath = path.resolve(dbPath);
    this.db = null;
  }

  /**
   * Initialize database connection and create tables if they don't exist
   */
  async init() {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(this.dbPath, (err) => {
        if (err) {
          console.error('Error opening database:', err.message);
          reject(err);
        } else {
          console.log(`Connected to SQLite database at ${this.dbPath}`);
          this.createTables()
            .then(() => resolve())
            .catch(reject);
        }
      });
    });
  }

  /**
   * Create the netflix_codes table if it doesn't exist
   */
  async createTables() {
    const createTableSQL = `
      CREATE TABLE IF NOT EXISTS netflix_codes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT NOT NULL,
        sender_email TEXT NOT NULL,
        subject TEXT NOT NULL,
        received_at DATETIME NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `;

    return new Promise((resolve, reject) => {
      this.db.run(createTableSQL, (err) => {
        if (err) {
          console.error('Error creating table:', err.message);
          reject(err);
        } else {
          console.log('Netflix codes table created or already exists');
          resolve();
        }
      });
    });
  }

  /**
   * Insert a new Netflix code into the database
   * @param {Object} codeData - Code data object
   * @param {string} codeData.code - The verification code
   * @param {string} codeData.senderEmail - Email address of sender
   * @param {string} codeData.subject - Email subject
   * @param {Date} codeData.receivedAt - Date when email was received
   */
  async insertCode(codeData) {
    const { code, senderEmail, subject, receivedAt } = codeData;
    const insertSQL = `
      INSERT INTO netflix_codes (code, sender_email, subject, received_at)
      VALUES (?, ?, ?, ?)
    `;

    return new Promise((resolve, reject) => {
      this.db.run(
        insertSQL,
        [code, senderEmail, subject, receivedAt.toISOString()],
        function (err) {
          if (err) {
            console.error('Error inserting code:', err.message);
            reject(err);
          } else {
            console.log(`Inserted code with ID: ${this.lastID}`);
            resolve({ id: this.lastID, ...codeData });
          }
        }
      );
    });
  }

  /**
   * Get Netflix codes with pagination and optional filtering
   * @param {Object} options - Query options
   * @param {number} options.page - Page number (default: 1)
   * @param {number} options.limit - Items per page (default: 20)
   * @param {string} options.search - Search term for filtering
   * @param {string} options.sortBy - Column to sort by (default: 'created_at')
   * @param {string} options.sortOrder - Sort order 'ASC' or 'DESC' (default: 'DESC')
   */
  async getCodes(options = {}) {
    const {
      page = 1,
      limit = 20,
      search = '',
      sortBy = 'created_at',
      sortOrder = 'DESC',
    } = options;

    const offset = (page - 1) * limit;
    const validSortColumns = [
      'id',
      'code',
      'sender_email',
      'subject',
      'received_at',
      'created_at',
    ];
    const validSortOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    const column = validSortColumns.includes(sortBy) ? sortBy : 'created_at';

    let whereClause = '';
    let params = [];

    if (search) {
      whereClause = `
        WHERE code LIKE ? OR sender_email LIKE ? OR subject LIKE ?
      `;
      const searchTerm = `%${search}%`;
      params = [searchTerm, searchTerm, searchTerm];
    }

    const countSQL = `SELECT COUNT(*) as total FROM netflix_codes ${whereClause}`;
    const dataSQL = `
      SELECT * FROM netflix_codes 
      ${whereClause}
      ORDER BY ${column} ${validSortOrder}
      LIMIT ? OFFSET ?
    `;

    return new Promise((resolve, reject) => {
      // First get total count
      this.db.get(countSQL, params, (err, countResult) => {
        if (err) {
          console.error('Error getting count:', err.message);
          reject(err);
          return;
        }

        const total = countResult.total;
        const totalPages = Math.ceil(total / limit);

        // Then get the data
        this.db.all(dataSQL, [...params, limit, offset], (err, rows) => {
          if (err) {
            console.error('Error getting codes:', err.message);
            reject(err);
          } else {
            resolve({
              codes: rows,
              pagination: {
                currentPage: page,
                totalPages,
                totalItems: total,
                itemsPerPage: limit,
                hasNextPage: page < totalPages,
                hasPrevPage: page > 1,
              },
            });
          }
        });
      });
    });
  }

  /**
   * Get the latest Netflix code
   */
  async getLatestCode() {
    const sql = `
      SELECT * FROM netflix_codes 
      ORDER BY created_at DESC 
      LIMIT 1
    `;

    return new Promise((resolve, reject) => {
      this.db.get(sql, (err, row) => {
        if (err) {
          console.error('Error getting latest code:', err.message);
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  }

  /**
   * Get codes by date range
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   */
  async getCodesByDateRange(startDate, endDate) {
    const sql = `
      SELECT * FROM netflix_codes 
      WHERE received_at BETWEEN ? AND ?
      ORDER BY received_at DESC
    `;

    return new Promise((resolve, reject) => {
      this.db.all(
        sql,
        [startDate.toISOString(), endDate.toISOString()],
        (err, rows) => {
          if (err) {
            console.error('Error getting codes by date range:', err.message);
            reject(err);
          } else {
            resolve(rows);
          }
        }
      );
    });
  }

  /**
   * Delete a code by ID
   * @param {number} id - Code ID
   */
  async deleteCode(id) {
    const sql = 'DELETE FROM netflix_codes WHERE id = ?';

    return new Promise((resolve, reject) => {
      this.db.run(sql, [id], function (err) {
        if (err) {
          console.error('Error deleting code:', err.message);
          reject(err);
        } else {
          resolve({ deletedRows: this.changes });
        }
      });
    });
  }

  /**
   * Get database statistics
   */
  async getStats() {
    const totalCodesSQL = 'SELECT COUNT(*) as total FROM netflix_codes';
    const todayCodesSQL = `
      SELECT COUNT(*) as today 
      FROM netflix_codes 
      WHERE DATE(created_at) = DATE('now')
    `;
    const latestCodeSQL = `
      SELECT created_at 
      FROM netflix_codes 
      ORDER BY created_at DESC 
      LIMIT 1
    `;

    return new Promise((resolve, reject) => {
      this.db.get(totalCodesSQL, (err, totalResult) => {
        if (err) {
          reject(err);
          return;
        }

        this.db.get(todayCodesSQL, (err, todayResult) => {
          if (err) {
            reject(err);
            return;
          }

          this.db.get(latestCodeSQL, (err, latestResult) => {
            if (err) {
              reject(err);
              return;
            }

            resolve({
              totalCodes: totalResult.total,
              todaysCodes: todayResult.today,
              lastCodeReceived: latestResult ? latestResult.created_at : null,
            });
          });
        });
      });
    });
  }

  /**
   * Close database connection
   */
  async close() {
    return new Promise((resolve, reject) => {
      if (this.db) {
        this.db.close((err) => {
          if (err) {
            console.error('Error closing database:', err.message);
            reject(err);
          } else {
            console.log('Database connection closed');
            resolve();
          }
        });
      } else {
        resolve();
      }
    });
  }

  /**
   * Check if database connection is active
   */
  isConnected() {
    return this.db !== null;
  }
}

module.exports = Database;