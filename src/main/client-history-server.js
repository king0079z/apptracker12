// Fix for src/main/client-history-server.js:

// client-history-server.js - Simple HTTP server for exposing history
const express = require('express');

class ClientHistoryServer {
  constructor(getHistoryFunction, apiKey = 'your-secure-api-key-here') {
    this.app = express();
    this.getHistory = getHistoryFunction;
    this.apiKey = apiKey;
    this.server = null;
  }

  start(port = 3445) {
    // API Key validation middleware
    const validateApiKey = (req, res, next) => {
      const apiKey = req.headers['x-api-key'];
      if (!apiKey || apiKey !== this.apiKey) {
        return res.status(401).json({ error: 'Invalid API key' });
      }
      next();
    };

    // Route to get history
    this.app.get('/api/history', validateApiKey, async (req, res) => {
      try {
        // Get history from the function or global reference
        let history;
        
        // If getHistory is a function, call it
        if (typeof this.getHistory === 'function') {
          history = await this.getHistory();
        } else if (Array.isArray(this.getHistory)) {
          // If it's already an array, use it directly
          history = this.getHistory;
        } else {
          // Try to get from global
          history = global.clientHistory || [];
        }
        
        console.log(`Serving ${history.length} history entries`);
        
        // Ensure we're sending valid JSON array
        if (!Array.isArray(history)) {
          console.error('History is not an array:', typeof history);
          res.json([]);
        } else {
          // Send the history with proper structure
          res.json(history);
        }
      } catch (error) {
        console.error('Error fetching history:', error);
        res.status(500).json({ error: 'Failed to fetch history' });
      }
    });

    // Health check endpoint
    this.app.get('/api/health', (req, res) => {
      res.json({ 
        status: 'ok', 
        service: 'history-server',
        timestamp: new Date().toISOString()
      });
    });

    // Get current usage endpoint
    this.app.get('/api/latest', validateApiKey, async (req, res) => {
      try {
        // Get the latest history entry
        let history;
        if (typeof this.getHistory === 'function') {
          history = await this.getHistory();
        } else {
          history = global.clientHistory || [];
        }
        
        if (history.length > 0) {
          // Return the latest entry
          res.json(history[history.length - 1]);
        } else {
          res.json({
            timestamp: new Date().toISOString(),
            applications: {},
            plugins: {},
            message: 'No history available yet'
          });
        }
      } catch (error) {
        console.error('Error fetching latest data:', error);
        res.status(500).json({ error: 'Failed to fetch latest data' });
      }
    });

    // Get status endpoint for enterprise server discovery
    this.app.get('/api/status', (req, res) => {
      res.json({
        clientId: require('os').hostname(),
        department: 'Local',
        isMonitoring: true,
        service: 'enterprise-monitor-client',
        version: '1.0.0'
      });
    });

    this.server = this.app.listen(port, '0.0.0.0', () => {
      console.log(`History server listening on port ${port}`);
    });

    return this.server;
  }

  stop() {
    if (this.server) {
      this.server.close(() => {
        console.log('History server stopped');
      });
      this.server = null;
    }
  }
}

// Example usage in main.js:
// const historyServer = new ClientHistoryServer(() => global.clientHistory || []);
// historyServer.start(3445);

module.exports = ClientHistoryServer;