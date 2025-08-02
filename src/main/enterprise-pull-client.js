// src/main/enterprise-pull-client.js - Network Scanner and Client Data Collector
const { EventEmitter } = require('events');
const fetch = require('node-fetch');
const os = require('os');
const { networkInterfaces } = require('os');

class NetworkScanner {
  constructor() {
    this.discoveredClients = new Map();
    this.scanInterval = null;
    this.scanning = false;
  }

  async startScanning(interval = 60000) {
    if (this.scanning) return;
    
    this.scanning = true;
    console.log('Starting network scan for enterprise clients...');
    
    // Initial scan
    await this.performNetworkScan();
    
    // Set up periodic scanning
    this.scanInterval = setInterval(() => {
      this.performNetworkScan();
    }, interval);
  }

  stopScanning() {
    if (this.scanInterval) {
      clearInterval(this.scanInterval);
      this.scanInterval = null;
    }
    this.scanning = false;
    console.log('Network scanning stopped');
  }

  async performNetworkScan() {
    console.log('Performing network scan...');
    const localIPs = this.getLocalNetworkRanges();
    
    for (const range of localIPs) {
      await this.scanIPRange(range);
    }
    
    console.log(`Found ${this.discoveredClients.size} enterprise clients`);
  }

  getLocalNetworkRanges() {
    const ranges = [];
    const interfaces = networkInterfaces();
    
    Object.values(interfaces).forEach(ifaces => {
      ifaces.forEach(iface => {
        if (!iface.internal && iface.family === 'IPv4') {
          // Get the network range (assuming /24 subnet)
          const parts = iface.address.split('.');
          if (parts.length === 4) {
            const baseIP = `${parts[0]}.${parts[1]}.${parts[2]}`;
            ranges.push(baseIP);
          }
        }
      });
    });
    
    return [...new Set(ranges)]; // Remove duplicates
  }

  async scanIPRange(baseIP) {
    const promises = [];
    const clientPort = 9876; // Default port for enterprise clients
    
    // Scan common IPs in the range (limit to avoid overwhelming the network)
    for (let i = 1; i <= 254; i++) {
      const ip = `${baseIP}.${i}`;
      promises.push(this.checkClient(ip, clientPort));
      
      // Limit concurrent checks
      if (promises.length >= 20) {
        await Promise.allSettled(promises);
        promises.length = 0;
      }
    }
    
    // Check remaining
    if (promises.length > 0) {
      await Promise.allSettled(promises);
    }
  }

  async checkClient(ip, port) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000); // 3 second timeout
      
      const response = await fetch(`http://${ip}:${port}/api/status`, {
        signal: controller.signal,
        headers: {
          'Accept': 'application/json'
        }
      });
      
      clearTimeout(timeout);
      
      if (response.ok) {
        const data = await response.json();
        if (data.clientId) {
          console.log(`Found enterprise client: ${data.clientId} at ${ip}:${port}`);
          this.discoveredClients.set(data.clientId, {
            id: data.clientId,
            hostname: data.clientId,
            ip,
            port,
            department: data.department,
            lastSeen: new Date(),
            isMonitoring: data.isMonitoring
          });
        }
      }
    } catch (error) {
      // Ignore connection errors (most IPs won't have clients)
    }
  }

  getDiscoveredClients() {
    // Return active clients (seen in last 5 minutes)
    const activeClients = [];
    const fiveMinutesAgo = Date.now() - (5 * 60 * 1000);
    
    this.discoveredClients.forEach((client, id) => {
      if (client.lastSeen.getTime() > fiveMinutesAgo) {
        activeClients.push(client);
      }
    });
    
    return activeClients;
  }
}

class EnterprisePullClient extends EventEmitter {
  constructor(dataManager) {
    super();
    this.dataManager = dataManager;
    this.scanner = new NetworkScanner();
    this.pullInterval = null;
    this.isRunning = false;
  }

  async init() {
    console.log('Initializing Enterprise Pull Client...');
    // Load any saved client configurations
    return true;
  }

  async start() {
    if (this.isRunning) return;
    
    this.isRunning = true;
    console.log('Starting Enterprise Pull Client...');
    
    // Start network scanning
    await this.scanner.startScanning(60000); // Scan every minute
    
    // Start pulling data from discovered clients
    this.pullInterval = setInterval(() => {
      this.pullDataFromClients();
    }, 30000); // Pull data every 30 seconds
    
    // Initial pull
    this.pullDataFromClients();
  }

  stop() {
    this.isRunning = false;
    
    if (this.scanner) {
      this.scanner.stopScanning();
    }
    
    if (this.pullInterval) {
      clearInterval(this.pullInterval);
      this.pullInterval = null;
    }
    
    console.log('Enterprise Pull Client stopped');
  }

  async pullDataFromClients() {
    const clients = this.scanner.getDiscoveredClients();
    console.log(`Pulling data from ${clients.length} clients...`);
    
    const promises = clients.map(client => 
      this.fetchClientData(client).catch(err => {
        console.error(`Failed to pull data from ${client.hostname}:`, err.message);
        return null;
      })
    );
    
    const results = await Promise.allSettled(promises);
    
    results.forEach((result, index) => {
      if (result.status === 'fulfilled' && result.value) {
        this.emit('client-data-received', {
          client: clients[index],
          data: result.value
        });
      }
    });
  }

  async fetchClientData(client) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000); // 5 second timeout
      
      const response = await fetch(`http://${client.ip}:${client.port}/api/latest`, {
        signal: controller.signal,
        headers: {
          'Accept': 'application/json'
        }
      });
      
      clearTimeout(timeout);
      
      if (response.ok) {
        const data = await response.json();
        return {
          ...data,
          fetchedAt: new Date()
        };
      } else {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
    } catch (error) {
      if (error.name === 'AbortError') {
        throw new Error('Request timeout');
      }
      throw error;
    }
  }

  async getClientDetails(clientId) {
    const client = this.scanner.discoveredClients.get(clientId);
    if (!client) return null;
    
    try {
      const data = await this.fetchClientData(client);
      return {
        client,
        data
      };
    } catch (error) {
      console.error(`Failed to get details for ${clientId}:`, error);
      return null;
    }
  }
}

module.exports = EnterprisePullClient;