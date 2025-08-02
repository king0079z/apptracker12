// src/main/enterprise-server.js - Integrated Enterprise Server with History Support
const express = require('express');
const cors = require('cors');
const path = require('path');

class EnterpriseServer {
  constructor(pullClient, dataManager) {
    this.pullClient = pullClient;
    this.dataManager = dataManager;
    this.app = null;
    this.server = null;
    this.port = 3443;
    this.apiKey = 'your-secure-api-key-here';
    this.isRunning = false;
    
    // Store for aggregated client data
    this.clientData = new Map();
    this.lastUpdate = new Date();
    
    // Add history storage
    this.clientHistory = new Map(); // Store history for each client
    
    // Load persisted histories on startup
    this.loadAllClientHistories();
  }

  // Add method to load all client histories from disk
  async loadAllClientHistories() {
    try {
      const fs = require('fs').promises;
      const path = require('path');
      const app = require('electron').app;
      
      const historyDir = path.join(app.getPath('userData'), 'client-histories');
      
      // Create directory if it doesn't exist
      try {
        await fs.mkdir(historyDir, { recursive: true });
      } catch (err) {
        // Directory might already exist
      }
      
      // Read all history files
      const files = await fs.readdir(historyDir);
      
      for (const file of files) {
        if (file.endsWith('-history.json')) {
          const clientId = file.replace('-history.json', '');
          try {
            const filePath = path.join(historyDir, file);
            const data = await fs.readFile(filePath, 'utf8');
            const history = JSON.parse(data);
            
            if (Array.isArray(history) && history.length > 0) {
              this.clientHistory.set(clientId, history);
              console.log(`Loaded ${history.length} history entries for client ${clientId}`);
            }
          } catch (error) {
            console.error(`Error loading history for ${clientId}:`, error);
          }
        }
      }
    } catch (error) {
      console.error('Error loading client histories:', error);
    }
  }

  async start() {
    if (this.isRunning) {
      console.log('Enterprise server already running');
      return true;
    }

    try {
      this.app = express();
      
      // Middleware
      this.app.use(express.json({ limit: '50mb' }));
      this.app.use(cors());
      
      // API Key validation middleware
      const validateApiKey = (req, res, next) => {
        const apiKey = req.headers['x-api-key'];
        if (!apiKey || apiKey !== this.apiKey) {
          return res.status(401).json({ error: 'Invalid API key' });
        }
        next();
      };

      // Routes
      
      // Test endpoint
      this.app.get('/api/test', (req, res) => {
        res.json({ 
          status: 'ok', 
          message: 'Enterprise server is running',
          timestamp: new Date()
        });
      });

      // Get statistics
      this.app.get('/api/statistics', validateApiKey, (req, res) => {
        const stats = this.calculateStatistics();
        res.json(stats);
      });

      // Get all clients
      this.app.get('/api/clients', validateApiKey, (req, res) => {
        const clients = this.getAggregatedClients();
        res.json(clients);
      });

      // Get specific client
      this.app.get('/api/clients/:clientId', validateApiKey, (req, res) => {
        const clientId = req.params.clientId;
        const client = this.getClientDetails(clientId);
        
        if (client) {
          res.json(client);
        } else {
          res.status(404).json({ error: 'Client not found' });
        }
      });

      // Receive client data (for remote clients)
      this.app.post('/api/clients/:clientId/usage', validateApiKey, (req, res) => {
        const { clientId } = req.params;
        const data = req.body;
        
        this.updateClientData(clientId, data);
        res.json({ success: true, message: 'Data received' });
      });

      // Receive client data with history
      this.app.post('/api/clients/:clientId/update-with-history', validateApiKey, (req, res) => {
        const { clientId } = req.params;
        const data = req.body;
        
        // Update client data
        this.updateClientData(clientId, data);
        
        // Store history if provided
        if (data.history && Array.isArray(data.history)) {
          this.updateClientHistory(clientId, data.history);
        }
        
        res.json({ success: true, message: 'Data and history received' });
      });

      // Add a route to get client history
      this.app.get('/api/clients/:clientId/history', validateApiKey, async (req, res) => {
        const { clientId } = req.params;
        
        try {
          const history = await this.getClientHistory(clientId);
          res.json(history);
        } catch (error) {
          console.error(`Error getting history for ${clientId}:`, error);
          res.status(500).json({ error: 'Failed to retrieve history' });
        }
      });

      // Export report
      this.app.get('/api/export/full-report', validateApiKey, (req, res) => {
        const csv = this.generateCSVReport();
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename="enterprise-report.csv"');
        res.send(csv);
      });

      // Start the server
      this.server = this.app.listen(this.port, '0.0.0.0', () => {
        console.log(`Enterprise server listening on port ${this.port}`);
        this.isRunning = true;
      });

      // Start collecting data from network
      this.startDataCollection();

      return true;
    } catch (error) {
      console.error('Failed to start enterprise server:', error);
      return false;
    }
  }

  stop() {
    if (this.server) {
      this.server.close();
      this.server = null;
      this.isRunning = false;
      console.log('Enterprise server stopped');
    }
  }

  startDataCollection() {
    // Collect data from network scanner every 30 seconds
    setInterval(() => {
      this.collectNetworkData();
    }, 30000);
    
    // Initial collection
    this.collectNetworkData();
  }

  async collectNetworkData() {
    if (!this.pullClient || !this.pullClient.scanner) return;
    
    const discoveredClients = this.pullClient.scanner.getDiscoveredClients();
    console.log(`Collecting data from ${discoveredClients.length} discovered clients`);
    
    for (const client of discoveredClients) {
      try {
        // Fetch current data
        const data = await this.pullClient.fetchClientData(client);
        
        // Try to fetch history
        let history = [];
        try {
          const historyResponse = await fetch(`http://${client.ip}:${client.port}/api/history`, {
            headers: { 'X-API-Key': this.apiKey },
            timeout: 10000 // 10 second timeout
          });
          if (historyResponse.ok) {
            const historyData = await historyResponse.json();
            if (Array.isArray(historyData)) {
              history = historyData;
              console.log(`Fetched ${history.length} history entries from ${client.hostname}`);
            }
          }
        } catch (historyError) {
          console.log(`Could not fetch history from ${client.hostname}: ${historyError.message}`);
        }
        
        if (data) {
          this.updateClientData(client.id || client.hostname, {
            ...data,
            hostname: client.hostname,
            ip: client.ip,
            port: client.port,
            department: data.department || 'Unknown',
            platform: data.systemInfo?.platform || 'Unknown'
          });
          
          // Update history if available
          if (history.length > 0) {
            this.updateClientHistory(client.id || client.hostname, history);
          }
        }
      } catch (error) {
        console.error(`Failed to fetch data from ${client.hostname}:`, error.message);
      }
    }
    
    // Also add local machine data with history
    this.addLocalMachineData();
  }

  addLocalMachineData() {
    const localData = {
      clientId: require('os').hostname(),
      hostname: require('os').hostname(),
      department: this.dataManager.usageData?.metadata?.department || 'Local',
      platform: process.platform,
      ip: '127.0.0.1',
      applications: this.dataManager.usageData?.applications || {},
      plugins: this.dataManager.usageData?.plugins || {},
      systemInfo: {
        hostname: require('os').hostname(),
        platform: process.platform === 'win32' ? 'Windows' : process.platform === 'darwin' ? 'macOS' : 'Linux',
        cpus: {
          model: require('os').cpus()[0].model,
          cores: require('os').cpus().length,
          speed: require('os').cpus()[0].speed
        },
        memory: {
          total: Math.round(require('os').totalmem() / (1024 * 1024 * 1024)),
          free: Math.round(require('os').freemem() / (1024 * 1024 * 1024)),
          used: Math.round((require('os').totalmem() - require('os').freemem()) / (1024 * 1024 * 1024))
        },
        user: {
          username: require('os').userInfo().username
        },
        ipAddresses: this.getLocalIPs()
      }
    };
    
    this.updateClientData(localData.clientId, localData);
    
    // Add local history if available
    if (this.dataManager) {
      // Get history from DataManager
      const localHistory = this.dataManager.clientHistory || [];
      if (localHistory.length > 0) {
        this.updateClientHistory(localData.clientId, localHistory);
        console.log(`Added ${localHistory.length} local history entries`);
      }
    }
  }

  getLocalIPs() {
    const interfaces = require('os').networkInterfaces();
    const ips = [];
    
    Object.keys(interfaces).forEach(interfaceName => {
      interfaces[interfaceName].forEach(iface => {
        if (!iface.internal && iface.family === 'IPv4') {
          ips.push({
            interface: interfaceName,
            address: iface.address
          });
        }
      });
    });
    
    return ips;
  }

  updateClientData(clientId, data) {
    this.clientData.set(clientId, {
      client_id: clientId,
      hostname: data.hostname || clientId,
      department: data.department || 'Unknown',
      platform: data.platform || 'Unknown',
      last_seen: new Date(),
      first_seen: this.clientData.get(clientId)?.first_seen || new Date(),
      data_points: (this.clientData.get(clientId)?.data_points || 0) + 1,
      latest_usage: {
        timestamp: new Date(),
        applications: data.applications || {},
        plugins: data.plugins || {},
        system_info: data.systemInfo || {},
        costs: data.costs || {}
      }
    });
    
    this.lastUpdate = new Date();
  }

  // Update the updateClientHistory method
  updateClientHistory(clientId, history) {
    // Store the full history for the client
    if (Array.isArray(history) && history.length > 0) {
      this.clientHistory.set(clientId, history);
      console.log(`Updated history for ${clientId}: ${history.length} entries`);
      
      // Also save history to a file for persistence
      this.saveClientHistory(clientId, history);
    }
  }

  // Add method to save history to file
  async saveClientHistory(clientId, history) {
    try {
      const fs = require('fs').promises;
      const path = require('path');
      const app = require('electron').app;
      
      const historyDir = path.join(app.getPath('userData'), 'client-histories');
      await fs.mkdir(historyDir, { recursive: true });
      
      const historyFile = path.join(historyDir, `${clientId}-history.json`);
      await fs.writeFile(historyFile, JSON.stringify(history, null, 2));
      console.log(`Saved history for ${clientId} to file`);
    } catch (error) {
      console.error(`Error saving history for ${clientId}:`, error);
    }
  }

  // Add method to load history from file
  async loadClientHistory(clientId) {
    try {
      const fs = require('fs').promises;
      const path = require('path');
      const app = require('electron').app;
      
      const historyFile = path.join(app.getPath('userData'), 'client-histories', `${clientId}-history.json`);
      const data = await fs.readFile(historyFile, 'utf8');
      return JSON.parse(data);
    } catch (error) {
      console.log(`No saved history found for ${clientId}`);
      return [];
    }
  }

  // Update getClientHistory to check both memory and file
  async getClientHistory(clientId) {
    let history = this.clientHistory.get(clientId);
    
    // If not in memory, try to load from file
    if (!history || history.length === 0) {
      history = await this.loadClientHistory(clientId);
      if (history.length > 0) {
        this.clientHistory.set(clientId, history);
      }
    }
    
    // Ensure we have an array
    if (!Array.isArray(history)) {
      history = [];
    }
    
    // Return the most recent entries, sorted by timestamp
    return history
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 100); // Return last 100 entries
  }

  getHistoryStatistics(clientId) {
    const history = this.clientHistory.get(clientId) || [];
    
    if (history.length === 0) return null;
    
    // Calculate statistics from history
    const stats = {
      totalEntries: history.length,
      timeRange: {
        start: history[history.length - 1]?.timestamp,
        end: history[0]?.timestamp
      },
      averageApps: 0,
      averagePlugins: 0,
      peakUsage: null
    };
    
    // Calculate averages
    let totalApps = 0;
    let totalPlugins = 0;
    let maxApps = 0;
    
    history.forEach(entry => {
      const appCount = Object.keys(entry.applications || {}).length;
      const pluginCount = this.countClientPlugins(entry.plugins || {});
      
      totalApps += appCount;
      totalPlugins += pluginCount;
      
      if (appCount > maxApps) {
        maxApps = appCount;
        stats.peakUsage = entry.timestamp;
      }
    });
    
    stats.averageApps = Math.round(totalApps / history.length);
    stats.averagePlugins = Math.round(totalPlugins / history.length);
    
    return stats;
  }

  getAggregatedClients() {
    const clients = [];
    
    this.clientData.forEach((data, clientId) => {
      clients.push({
        ...data,
        is_online: this.isClientOnline(data.last_seen)
      });
    });
    
    return clients.sort((a, b) => a.hostname.localeCompare(b.hostname));
  }

  // Update the getClientDetails method to include history
  getClientDetails(clientId) {
    const client = this.clientData.get(clientId);
    if (!client) return null;
    
    // Get history synchronously from memory (it should be loaded already)
    const history = this.clientHistory.get(clientId) || [];
    
    return {
      client: {
        ...client,
        is_online: this.isClientOnline(client.last_seen)
      },
      latestUsage: client.latest_usage,
      history: history // Include history
    };
  }

  calculateStatistics() {
    const clients = this.getAggregatedClients();
    const departments = {};
    const platforms = {};
    let totalApplications = new Set();
    let totalPlugins = new Set();
    
    clients.forEach(client => {
      // Count by department
      const dept = client.department || 'Unknown';
      departments[dept] = (departments[dept] || 0) + 1;
      
      // Count by platform
      const platform = client.platform || 'Unknown';
      platforms[platform] = (platforms[platform] || 0) + 1;
      
      // Count unique applications
      if (client.latest_usage?.applications) {
        Object.keys(client.latest_usage.applications).forEach(app => {
          totalApplications.add(app);
        });
      }
      
      // Count unique plugins
      if (client.latest_usage?.plugins) {
        Object.values(client.latest_usage.plugins).forEach(vendor => {
          Object.keys(vendor).forEach(plugin => {
            totalPlugins.add(plugin);
          });
        });
      }
    });
    
    return {
      total_clients: clients.length,
      online_clients: clients.filter(c => c.is_online).length,
      total_applications: totalApplications.size,
      total_plugins: totalPlugins.size,
      departments: Object.entries(departments).map(([name, count]) => ({ name, count })),
      platforms: Object.entries(platforms).map(([name, count]) => ({ name, count })),
      last_update: this.lastUpdate
    };
  }

  isClientOnline(lastSeen) {
    const tenMinutesAgo = Date.now() - (10 * 60 * 1000);
    return new Date(lastSeen).getTime() > tenMinutesAgo;
  }

  generateCSVReport() {
    const clients = this.getAggregatedClients();
    let csv = 'Client ID,Hostname,Department,Platform,Status,Applications,Plugins,Last Seen\n';
    
    clients.forEach(client => {
      const apps = Object.keys(client.latest_usage?.applications || {}).length;
      const plugins = this.countClientPlugins(client.latest_usage?.plugins || {});
      const status = client.is_online ? 'Online' : 'Offline';
      
      csv += `"${client.client_id}","${client.hostname}","${client.department}","${client.platform}","${status}",${apps},${plugins},"${client.last_seen}"\n`;
    });
    
    return csv;
  }

  countClientPlugins(plugins) {
    let count = 0;
    Object.values(plugins).forEach(vendor => {
      Object.values(vendor).forEach(plugin => {
        if (plugin.totalUsage !== undefined) {
          count++;
        } else if (typeof plugin === 'object') {
          Object.values(plugin).forEach(subPlugin => {
            if (subPlugin.totalUsage !== undefined) {
              count++;
            }
          });
        }
      });
    });
    return count;
  }
}

module.exports = EnterpriseServer;