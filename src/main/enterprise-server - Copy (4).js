// src/main/enterprise-server.js - Integrated Enterprise Server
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
        const data = await this.pullClient.fetchClientData(client);
        if (data) {
          this.updateClientData(client.id || client.hostname, {
            ...data,
            hostname: client.hostname,
            ip: client.ip,
            port: client.port,
            department: data.department || 'Unknown',
            platform: data.systemInfo?.platform || 'Unknown'
          });
        }
      } catch (error) {
        console.error(`Failed to fetch data from ${client.hostname}:`, error.message);
      }
    }
    
    // Also add local machine data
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

  getClientDetails(clientId) {
    const client = this.clientData.get(clientId);
    if (!client) return null;
    
    return {
      client: {
        ...client,
        is_online: this.isClientOnline(client.last_seen)
      },
      latestUsage: client.latest_usage,
      history: [] // Would need to implement history tracking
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