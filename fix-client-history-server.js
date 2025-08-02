 
// fix-client-history-server.js - Fix the syntax error in client-history-server.js
const fs = require('fs').promises;
const path = require('path');

async function fixClientHistoryServer() {
    console.log('Fixing client-history-server.js syntax error...');
    
    const filePath = path.join('src', 'main', 'client-history-server.js');
    
    try {
        // Write the complete correct file
        const correctContent = `// client-history-server.js - Simple HTTP server for exposing history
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
        const history = await this.getHistory();
        console.log(\`Serving \${history.length} history entries\`);
        
        // Ensure we're sending valid JSON array
        if (!Array.isArray(history)) {
          console.error('History is not an array:', typeof history);
          res.json([]);
        } else {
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

    this.server = this.app.listen(port, '0.0.0.0', () => {
      console.log(\`History server listening on port \${port}\`);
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
// const historyServer = new ClientHistoryServer(() => clientHistory);
// historyServer.start(3445);

module.exports = ClientHistoryServer;`;
        
        // Write the fixed content
        await fs.writeFile(filePath, correctContent, 'utf8');
        console.log('✓ client-history-server.js fixed successfully!');
        console.log('Please try running your application again with: npm start');
        
    } catch (error) {
        console.error('Error fixing file:', error);
        console.error('Make sure you are running this from the project root directory.');
    }
}

// Run the fix
fixClientHistoryServer();