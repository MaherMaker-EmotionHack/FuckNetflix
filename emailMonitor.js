const Imap = require('node-imap');
const { simpleParser } = require('mailparser');
const EventEmitter = require('events');

class EmailMonitor extends EventEmitter {
  constructor(config, database) {
    super();
    this.config = {
      user: config.EMAIL_USER,
      password: config.EMAIL_PASSWORD,
      host: config.EMAIL_HOST || 'imap.gmail.com',
      port: parseInt(config.EMAIL_PORT) || 993,
      tls: config.EMAIL_TLS === 'true',
      tlsOptions: { rejectUnauthorized: false },
      searchFrom: config.EMAIL_SEARCH_FROM || 'netflix',
    };
    this.database = database;
    this.imap = null;
    this.isConnected = false;
    this.isMonitoring = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 5000; // 5 seconds
  }

  /**
   * Start monitoring emails
   */
  async startMonitoring() {
    if (this.isMonitoring) {
      console.log('Email monitoring is already active');
      return;
    }

    console.log('Starting email monitoring...');
    this.isMonitoring = true;
    await this.connect();
  }

  /**
   * Stop monitoring emails
   */
  async stopMonitoring() {
    console.log('Stopping email monitoring...');
    this.isMonitoring = false;

    if (this.imap) {
      this.imap.end();
    }
  }

  /**
   * Connect to IMAP server
   */
  async connect() {
    return new Promise((resolve, reject) => {
      try {
        this.imap = new Imap(this.config);

        this.imap.once('ready', () => {
          console.log('IMAP connection established');
          this.isConnected = true;
          this.reconnectAttempts = 0;
          this.openInbox()
            .then(() => {
              this.setupEventListeners();
              resolve();
            })
            .catch(reject);
        });

        this.imap.once('error', (err) => {
          console.error('IMAP connection error:', err.message);
          this.isConnected = false;
          this.handleConnectionError(err);
          reject(err);
        });

        this.imap.once('end', () => {
          console.log('IMAP connection ended');
          this.isConnected = false;
          this.handleDisconnection();
        });

        this.imap.connect();
      } catch (error) {
        console.error('Error creating IMAP connection:', error.message);
        reject(error);
      }
    });
  }

  /**
   * Open the inbox folder
   */
  async openInbox() {
    return new Promise((resolve, reject) => {
      this.imap.openBox('INBOX', false, (err, box) => {
        if (err) {
          console.error('Error opening inbox:', err.message);
          reject(err);
        } else {
          console.log('Inbox opened successfully');
          resolve(box);
        }
      });
    });
  }

  /**
   * Set up event listeners for new emails
   */
  setupEventListeners() {
    // Listen for new emails
    this.imap.on('mail', (numNewMsgs) => {
      console.log(`Received ${numNewMsgs} new email(s)`);
      this.fetchNewEmails();
    });

    // Listen for expunge events (deleted emails)
    this.imap.on('expunge', (seqno) => {
      console.log(`Email ${seqno} was deleted`);
    });
  }

  /**
   * Fetch new emails and process them
   */
  async fetchNewEmails() {
    try {
      // Search for new emails from Netflix or containing verification codes
      const searchCriteria = [
        'UNSEEN',
        ['OR', ['FROM', this.config.searchFrom], ['SUBJECT', 'verification']],
      ];

      this.imap.search(searchCriteria, (err, results) => {
        if (err) {
          console.error('Error searching emails:', err.message);
          return;
        }

        if (results.length === 0) {
          console.log('No new Netflix emails found');
          return;
        }

        console.log(`Found ${results.length} new Netflix email(s)`);
        this.processEmails(results);
      });
    } catch (error) {
      console.error('Error fetching new emails:', error.message);
    }
  }

  /**
   * Fetch recent emails (including read ones) for testing
   * @param {number} days - Number of days to look back (default: 1)
   */
  async fetchRecentEmails(days = 1) {
    try {
      let searchCriteria;
      
      if (days === 0) {
        // Fetch all Netflix emails (for testing/debugging)
        console.log('Searching for all Netflix emails...');
        searchCriteria = [
          ['OR', ['FROM', this.config.searchFrom], ['SUBJECT', 'verification']],
        ];
      } else {
        const date = new Date();
        date.setDate(date.getDate() - days);
        
        // Format date as DD-MMM-YYYY (e.g., "07-Oct-2025") for IMAP
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const day = date.getDate();
        const month = months[date.getMonth()];
        const year = date.getFullYear();
        const dateString = `${day}-${month}-${year}`;

        console.log(`Searching for emails since: ${dateString}`);
        searchCriteria = [
          ['SINCE', dateString],
          ['OR', ['FROM', this.config.searchFrom], ['SUBJECT', 'verification']],
        ];
      }

      this.imap.search(searchCriteria, (err, results) => {
        if (err) {
          console.error('Error searching emails:', err.message);
          return;
        }

        if (results.length === 0) {
          console.log(`No Netflix emails found`);
          return;
        }

        console.log(`Found ${results.length} Netflix email(s)`);
        this.processEmails(results);
      });
    } catch (error) {
      console.error('Error fetching recent emails:', error.message);
    }
  }

  /**
   * Process emails and extract verification codes
   * @param {Array} emailIds - Array of email IDs to process
   */
  processEmails(emailIds) {
    const fetch = this.imap.fetch(emailIds, {
      bodies: '',
      markSeen: true,
    });

    fetch.on('message', (msg, seqno) => {
      console.log(`Processing email ${seqno}`);
      let emailData = {};
      let emailParsed = false;
      let attributesParsed = false;

      const checkAndProcess = () => {
        if (emailParsed && attributesParsed) {
          this.extractAndSaveCode(emailData);
        }
      };

      msg.on('body', (stream, info) => {
        let buffer = '';
        stream.on('data', (chunk) => {
          buffer += chunk.toString('utf8');
        });

        stream.once('end', async () => {
          try {
            const parsedEmail = await this.parseEmailContent(buffer);
            emailData = { ...emailData, ...parsedEmail };
            emailParsed = true;
            checkAndProcess();
          } catch (err) {
            console.error('Error parsing email:', err.message);
            emailParsed = true;
            checkAndProcess();
          }
        });
      });

      msg.once('attributes', (attrs) => {
        emailData.receivedAt = attrs.date;
        attributesParsed = true;
        checkAndProcess();
      });
    });

    fetch.once('error', (err) => {
      console.error('Error fetching emails:', err.message);
    });

    fetch.once('end', () => {
      console.log('Finished processing emails');
    });
  }

  /**
   * Parse email content using mailparser
   * @param {string} rawEmail - Raw email content
   */
  async parseEmailContent(rawEmail) {
    try {
      const parsed = await simpleParser(rawEmail);
      return {
        from: parsed.from?.text || 'Unknown',
        subject: parsed.subject || 'No Subject',
        text: parsed.text || '',
        html: parsed.html || '',
        date: parsed.date || new Date(),
      };
    } catch (error) {
      console.error('Error parsing email content:', error.message);
      throw error;
    }
  }

  /**
   * Extract Netflix verification code from email and save to database
   * @param {Object} emailData - Parsed email data
   */
  async extractAndSaveCode(emailData) {
    try {
      const { from, subject, text, html, receivedAt } = emailData;

      // Extract verification code using multiple patterns
      const code = this.extractVerificationCode(text, html);

      if (code) {
        console.log(`Found verification code: ${code}`);

        // Save to database
        const savedCode = await this.database.insertCode({
          code,
          senderEmail: from,
          subject,
          receivedAt: receivedAt || new Date(),
        });

        // Emit event for real-time updates
        this.emit('newCode', savedCode);
        console.log('Code saved to database and broadcasted');
      } else {
        console.log('No verification code found in email');
        console.log('Subject:', subject);
        console.log('From:', from);
      }
    } catch (error) {
      console.error('Error extracting and saving code:', error.message);
    }
  }

  /**
   * Extract verification code from email content
   * @param {string} text - Plain text content
   * @param {string} html - HTML content
   * @returns {string|null} - Extracted verification code or null
   */
  extractVerificationCode(text, html) {
    // Clean the content first - remove extra whitespace
    const content = (text || html || '').replace(/\s+/g, ' ').trim();

    // Common patterns for Netflix verification codes (more specific now)
    const patterns = [
      // Most specific patterns first (Netflix specific)
      /(?:sign\s*in|verification)\s*(?:code|to\s*netflix)[:\s]+(\d{4,8})/i,
      /enter\s+this\s+code[:\s]+(\d{4,8})/i,
      /code\s+above[:\s]+(\d{4,8})/i,
      // Standalone 4-8 digit codes (only digits, surrounded by whitespace or start/end)
      /(?:^|[^\d])(\d{4,8})(?:[^\d]|$)/,
    ];

    // Try to extract from plain text first
    for (const pattern of patterns) {
      const match = content.match(pattern);
      if (match && match[1]) {
        const code = match[1].trim();
        // Validate code format (4-8 digits only for Netflix)
        if (/^\d{4,8}$/.test(code)) {
          // Filter out common false positives
          const invalidCodes = ['1234', '0000', '9999', '12345678'];
          if (!invalidCodes.includes(code)) {
            return code;
          }
        }
      }
    }

    // If no code found in text, try HTML (strip tags more thoroughly)
    if (html && html !== text) {
      const cleanHtml = html
        .replace(/<script[^>]*>.*?<\/script>/gi, '')
        .replace(/<style[^>]*>.*?<\/style>/gi, '')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      for (const pattern of patterns) {
        const match = cleanHtml.match(pattern);
        if (match && match[1]) {
          const code = match[1].trim();
          if (/^\d{4,8}$/.test(code)) {
            const invalidCodes = ['1234', '0000', '9999', '12345678'];
            if (!invalidCodes.includes(code)) {
              return code;
            }
          }
        }
      }
    }

    return null;
  }

  /**
   * Handle connection errors
   * @param {Error} error - Connection error
   */
  handleConnectionError(error) {
    console.error('IMAP connection error:', error.message);

    if (this.isMonitoring && this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      console.log(
        `Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts}) in ${this.reconnectDelay}ms...`
      );

      setTimeout(() => {
        this.connect().catch((err) => {
          console.error('Reconnection failed:', err.message);
        });
      }, this.reconnectDelay);
    } else {
      console.error('Max reconnection attempts reached. Stopping monitoring.');
      this.isMonitoring = false;
      this.emit('error', error);
    }
  }

  /**
   * Handle disconnection
   */
  handleDisconnection() {
    if (this.isMonitoring) {
      console.log('IMAP connection lost. Attempting to reconnect...');
      this.handleConnectionError(new Error('Connection lost'));
    }
  }

  /**
   * Get monitoring status
   */
  getStatus() {
    return {
      isMonitoring: this.isMonitoring,
      isConnected: this.isConnected,
      reconnectAttempts: this.reconnectAttempts,
      config: {
        host: this.config.host,
        port: this.config.port,
        user: this.config.user,
        searchFrom: this.config.searchFrom,
      },
    };
  }

  /**
   * Test connection without starting monitoring
   */
  async testConnection() {
    return new Promise((resolve, reject) => {
      const testImap = new Imap(this.config);

      testImap.once('ready', () => {
        console.log('IMAP connection test successful');
        testImap.end();
        resolve(true);
      });

      testImap.once('error', (err) => {
        console.error('IMAP connection test failed:', err.message);
        reject(err);
      });

      testImap.connect();
    });
  }
}

module.exports = EmailMonitor;