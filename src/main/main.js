// src/main/main.js - Updated with Enterprise Dashboard Integration, History Tracking, and History Server
const { app, BrowserWindow, ipcMain, Menu, Tray, dialog, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const DataManager = require('./data-manager');
const MonitoringService = require('./monitoring');
const EnterprisePullClient = require('./enterprise-pull-client');
const EnterpriseServer = require('./enterprise-server');
const ClientHistoryServer = require('./client-history-server');

// Keep a global reference of the window object
let mainWindow;
let tray;
let dataManager;
let monitoringService;
let enterprisePullClient;
let enterpriseServer;
let historyServer;
let isQuitting = false;

// Add state object to manage enterprise configuration
const state = {
  enterpriseConfig: null
};

// History tracking configuration
const HISTORY_CONFIG = {
  maxEntries: 1000,
  saveInterval: 5 * 60 * 1000, // 5 minutes
  retentionDays: 30
};

let historyInterval = null;
let clientHistory = [];

// Make clientHistory available globally for DataManager
global.clientHistory = clientHistory;

// Enable live reload for Electron in development
if (process.env.NODE_ENV === 'development') {
  try {
    require('electron-reload')(__dirname, {
      electron: path.join(__dirname, '..', '..', 'node_modules', '.bin', 'electron'),
      hardResetMethod: 'exit'
    });
  } catch (err) {
    console.log('electron-reload not found, skipping...');
  }
}

function createWindow() {
  // Create the browser window
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, '..', 'renderer', 'preload.js')
    },
    icon: getIconPath(),
    show: false,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    frame: process.platform !== 'darwin'
  });

  // Load the index.html
  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Prevent window from closing, minimize to tray instead
  mainWindow.on('close', (event) => {
    if (!isQuitting && tray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  // Handle window closed
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Create application menu
  createMenu();

  // Open DevTools in development
  if (process.env.NODE_ENV === 'development') {
    mainWindow.webContents.openDevTools();
  }
}

function getIconPath() {
  const iconPath = path.join(__dirname, '..', '..', 'assets', 'icon.png');
  if (fs.existsSync(iconPath)) {
    return iconPath;
  }
  return undefined; // Let Electron use default
}

function getTrayIconPath() {
  const iconName = process.platform === 'win32' ? 'tray-icon.png' : 'tray-icon@2x.png';
  const iconPath = path.join(__dirname, '..', '..', 'assets', iconName);
  
  // Return path if exists, otherwise return null
  return fs.existsSync(iconPath) ? iconPath : null;
}

function createMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Export Data',
          submenu: [
            {
              label: 'As CSV',
              click: () => {
                if (mainWindow) {
                  mainWindow.webContents.send('menu-export', 'csv');
                }
              }
            },
            {
              label: 'As JSON',
              click: () => {
                if (mainWindow) {
                  mainWindow.webContents.send('menu-export', 'json');
                }
              }
            }
          ]
        },
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: 'Tools',
      submenu: [
        {
          label: 'Enterprise Mode',
          type: 'checkbox',
          checked: true,
          click: (menuItem) => {
            toggleEnterpriseMode(menuItem.checked);
          }
        },
        {
          label: 'Network Scanner',
          click: () => {
            if (mainWindow) {
              mainWindow.webContents.send('menu-open-view', 'enterprise');
            }
          }
        },
        { type: 'separator' },
        {
          label: 'Settings',
          click: () => {
            if (mainWindow) {
              mainWindow.webContents.send('menu-open-settings');
            }
          }
        }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Documentation',
          click: () => require('electron').shell.openExternal('https://docs.example.com')
        },
        {
          label: 'Check for Updates',
          click: () => checkForUpdates()
        },
        { type: 'separator' },
        {
          label: 'About',
          click: () => showAboutDialog()
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

function createTray() {
  try {
    const trayIconPath = getTrayIconPath();
    
    if (!trayIconPath) {
      console.warn('Tray icon not found, creating default icon');
      // Create a default icon programmatically
      const icon = nativeImage.createEmpty();
      const size = { width: 16, height: 16 };
      
      // Create a simple colored square as icon
      icon.addRepresentation({
        width: size.width,
        height: size.height,
        buffer: Buffer.alloc(size.width * size.height * 4, 255)
      });
      
      tray = new Tray(icon);
    } else {
      tray = new Tray(trayIconPath);
    }

    const contextMenu = Menu.buildFromTemplate([
      {
        label: 'Show App',
        click: () => {
          if (mainWindow) {
            mainWindow.show();
          }
        }
      },
      {
        label: 'Monitoring',
        submenu: [
          {
            label: 'Start',
            click: () => startMonitoring()
          },
          {
            label: 'Stop',
            click: () => stopMonitoring()
          }
        ]
      },
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => {
          isQuitting = true;
          app.quit();
        }
      }
    ]);

    tray.setToolTip('Enterprise Software Monitor');
    tray.setContextMenu(contextMenu);

    // Click to show/hide window
    tray.on('click', () => {
      if (mainWindow) {
        if (mainWindow.isVisible()) {
          mainWindow.hide();
        } else {
          mainWindow.show();
        }
      }
    });
  } catch (error) {
    console.error('Failed to create tray:', error);
    // Continue without tray
  }
}

// History tracking functions
// Get history file path
function getHistoryFilePath() {
  const userDataPath = app.getPath('userData');
  return path.join(userDataPath, 'usage-history.json');
}

// Load existing history
async function loadHistory() {
  try {
    const filePath = getHistoryFilePath();
    const data = await fs.promises.readFile(filePath, 'utf8');
    clientHistory = JSON.parse(data);
    // Update global reference
    global.clientHistory = clientHistory;
    console.log(`Loaded ${clientHistory.length} historical entries`);
    return clientHistory;
  } catch (error) {
    console.log('No existing history found, starting fresh');
    clientHistory = [];
    global.clientHistory = clientHistory;
    return clientHistory;
  }
}

// Save history to file
async function saveHistory() {
  try {
    const filePath = getHistoryFilePath();
    await fs.promises.writeFile(filePath, JSON.stringify(clientHistory, null, 2));
    console.log(`Saved ${clientHistory.length} historical entries`);
  } catch (error) {
    console.error('Error saving history:', error);
  }
}

// Add history snapshot - UPDATED VERSION
async function addHistorySnapshot() {
  try {
    // Get current usage data
    const usageData = dataManager ? dataManager.getUsageData() : {};
    const systemInfo = monitoringService ? await monitoringService.getSystemInfo() : {};
    
    // Create snapshot with complete data
    const snapshot = {
      timestamp: new Date().toISOString(),
      applications: JSON.parse(JSON.stringify(usageData.applications || {})), // Deep copy
      plugins: JSON.parse(JSON.stringify(usageData.plugins || {})), // Deep copy
      system_info: systemInfo,
      costs: usageData.costs || {},
      metadata: {
        user: systemInfo.user?.username || 'Unknown',
        hostname: systemInfo.hostname || 'Unknown',
        department: state.enterpriseConfig?.department || 'Unknown'
      }
    };
    
    // Add to history
    clientHistory.push(snapshot);
    
    // Remove old entries (older than retention period)
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - HISTORY_CONFIG.retentionDays);
    clientHistory = clientHistory.filter(entry => 
      new Date(entry.timestamp) > cutoffDate
    );
    
    // Limit to max entries
    if (clientHistory.length > HISTORY_CONFIG.maxEntries) {
      clientHistory = clientHistory.slice(-HISTORY_CONFIG.maxEntries);
    }
    
    // Update global reference
    global.clientHistory = clientHistory;
    
    // Save to file immediately
    await saveHistory();
    
    console.log(`Added history snapshot. Total entries: ${clientHistory.length}`);
    
    // If enterprise sync is enabled, sync the history
    if (state.enterpriseConfig?.syncEnabled && enterprisePullClient) {
      await syncHistoryWithEnterprise();
    }
    
    return clientHistory;
  } catch (error) {
    console.error('Error adding history snapshot:', error);
    return clientHistory;
  }
}

// Start history tracking
function startHistoryTracking() {
  console.log('Starting history tracking...');
  
  // Take initial snapshot
  addHistorySnapshot();
  
  // Set up periodic snapshots
  historyInterval = setInterval(async () => {
    if (monitoringService && monitoringService.isMonitoring) {
      await addHistorySnapshot();
    }
  }, HISTORY_CONFIG.saveInterval);
}

// Stop history tracking
function stopHistoryTracking() {
  if (historyInterval) {
    clearInterval(historyInterval);
    historyInterval = null;
    console.log('History tracking stopped');
  }
}

// Sync history with enterprise server
async function syncHistoryWithEnterprise() {
    try {
        if (!state.enterpriseConfig || !state.enterpriseConfig.syncEnabled) return;
        
        // Validate server URL exists
        if (!state.enterpriseConfig.serverUrl) {
            console.log('Enterprise sync skipped: No server URL configured');
            return;
        }
        
        const systemInfo = await monitoringService.getSystemInfo();
        const config = state.enterpriseConfig;
        
        // Ensure serverUrl doesn't end with a slash
        const serverUrl = config.serverUrl.replace(/\/$/, '');
        
        // Prepare payload with full accumulated data and history
        const payload = {
            client_id: systemInfo.hostname,
            hostname: systemInfo.hostname,
            platform: systemInfo.platform,
            department: config.department || 'Unknown',
            usage: dataManager.getUsageData(), // This has accumulated totals
            system_info: systemInfo,
            history: clientHistory, // Include full history
            timestamp: new Date().toISOString()
        };
        
        // Send to enterprise server
        const response = await fetch(`${serverUrl}/api/clients/${systemInfo.hostname}/update-with-history`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-API-Key': config.apiKey || ''
            },
            body: JSON.stringify(payload)
        });
        
        if (!response.ok) {
            throw new Error(`Server returned ${response.status}`);
        }
        
        console.log('Successfully synced history with enterprise server');
    } catch (error) {
        console.error('Enterprise history sync error:', error);
    }
}

// Start history server function - UPDATED VERSION
function startHistoryServer() {
  if (!historyServer) {
    // Make sure the history is loaded before starting the server
    loadHistory().then(() => {
      historyServer = new ClientHistoryServer(() => global.clientHistory || clientHistory, 'your-secure-api-key-here');
      historyServer.start(3445);
      console.log('Client history server started on port 3445 with ' + clientHistory.length + ' history entries');
    });
  }
}

// Initialize services - UPDATED FOR ENTERPRISE
async function initializeServices() {
  try {
    console.log('Starting service initialization...');
    
    // Initialize data manager
    dataManager = new DataManager();
    await dataManager.loadData();
    console.log('Data manager initialized');

    // Load enterprise configuration from saved data
    if (dataManager.usageData.metadata) {
      state.enterpriseConfig = {
        serverUrl: dataManager.usageData.metadata.enterpriseServer,
        apiKey: dataManager.usageData.metadata.enterpriseApiKey,
        department: dataManager.usageData.metadata.department,
        syncEnabled: dataManager.usageData.metadata.syncEnabled !== false
      };
    }

    // Initialize monitoring service
    monitoringService = new MonitoringService();
    console.log('Monitoring service initialized');
    
    // Set up monitoring event handlers with history tracking
    monitoringService.on('usage-update', (data) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('usage-update', data);
      }
      // Update usage data
      dataManager.updateUsageData(data);
      
      // Check if we should take a history snapshot
      const lastSnapshot = clientHistory[clientHistory.length - 1];
      if (!lastSnapshot || 
          (Date.now() - new Date(lastSnapshot.timestamp).getTime()) >= HISTORY_CONFIG.saveInterval) {
        addHistorySnapshot();
      }
    });

    // Load historical data
    await loadHistory();
    console.log('Historical data loaded');

    // Start history server for remote access
    startHistoryServer();

    // Initialize enterprise pull client with proper configuration
    try {
      const enterpriseConfig = state.enterpriseConfig || dataManager.getSettings().enterpriseConfig || {
        serverUrl: 'http://localhost:3001',
        apiKey: '',
        enableNetworkScan: true,
        scanInterval: 300000 // 5 minutes
      };
      
      enterprisePullClient = new EnterprisePullClient(dataManager, enterpriseConfig);
      await enterprisePullClient.init();
      console.log('Enterprise pull client initialized');
      
      // Set up enterprise client event handlers
      enterprisePullClient.on('client-discovered', (clientData) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('enterprise-client-discovered', clientData);
        }
      });
      
      enterprisePullClient.on('scan-complete', (results) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('enterprise-scan-complete', results);
        }
      });
      
    } catch (error) {
      console.error('Failed to initialize enterprise pull client:', error);
      // Continue without enterprise features
    }

    // Initialize enterprise server with proper configuration
    if (enterprisePullClient) {
      try {
        const serverConfig = {
          port: dataManager.getSettings().enterpriseServerPort || 3001,
          apiKey: dataManager.getSettings().enterpriseApiKey || 'default-api-key',
          enableCORS: true,
          maxClients: 100
        };
        
        enterpriseServer = new EnterpriseServer(enterprisePullClient, dataManager, serverConfig);
        await enterpriseServer.start();
        console.log(`Enterprise server started on port ${serverConfig.port}`);
        
        // Notify renderer that enterprise server is online
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('enterprise-server-status', {
            isOnline: true,
            port: serverConfig.port,
            message: `Server running on port ${serverConfig.port}`
          });
        }
        
      } catch (error) {
        console.error('Failed to start enterprise server:', error);
        
        // Notify renderer that enterprise server failed to start
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('enterprise-server-status', {
            isOnline: false,
            message: error.message
          });
        }
      }
    }

    // Auto-start monitoring if configured
    if (dataManager.settings.autoStart) {
      await startMonitoring();
    }

    // Start enterprise network scanning if enabled
    if (dataManager.settings.enterpriseConfig?.enableNetworkScan && enterprisePullClient) {
      enterprisePullClient.start();
      console.log('Enterprise network scanning started');
    }

    console.log('All services initialized successfully');
    
  } catch (error) {
    console.error('Failed to initialize services:', error);
    
    // Notify renderer of initialization error
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('initialization-error', {
        error: error.message,
        component: 'services'
      });
    }
  }
}

// Monitoring control functions - Updated with history tracking
async function startMonitoring() {
  try {
    if (!monitoringService) {
      throw new Error('Monitoring service not initialized');
    }
    
    const interval = dataManager?.settings?.monitoringInterval || 60000;
    const started = monitoringService.start(interval);
    
    if (started) {
      // Start history tracking
      startHistoryTracking();
      
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('monitoring-started');
      }
      return { success: true };
    } else {
      return { success: false, error: 'Monitoring already running' };
    }
  } catch (error) {
    console.error('Failed to start monitoring:', error);
    return { success: false, error: error.message };
  }
}

async function stopMonitoring() {
  try {
    if (!monitoringService) {
      throw new Error('Monitoring service not initialized');
    }
    
    monitoringService.stop();
    
    // Stop history tracking
    stopHistoryTracking();
    
    // Save any pending history
    await saveHistory();
    
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('monitoring-stopped');
    }
    return { success: true };
  } catch (error) {
    console.error('Failed to stop monitoring:', error);
    return { success: false, error: error.message };
  }
}

// IPC Handlers - Setup before window creation
function setupIpcHandlers() {
  // Data operations
  ipcMain.handle('get-usage-data', async () => {
    if (!dataManager) {
      return {
        applications: {},
        plugins: {},
        metadata: { firstRun: new Date().toISOString() }
      };
    }
    return dataManager.getUsageData();
  });

  ipcMain.handle('export-data', async (event, format) => {
    if (!dataManager) {
      return { success: false, error: 'Data manager not initialized' };
    }
    const result = await dataManager.exportData(format);
    if (result.success && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('export-complete', result);
    }
    return result;
  });

  ipcMain.handle('reset-data', async () => {
    if (!dataManager) {
      return { success: false, error: 'Data manager not initialized' };
    }
    return await dataManager.resetData();
  });

  // Monitoring controls
  ipcMain.handle('start-monitoring', async () => {
    return await startMonitoring();
  });

  ipcMain.handle('stop-monitoring', async () => {
    return await stopMonitoring();
  });

  ipcMain.handle('get-monitoring-status', async () => {
    return monitoringService ? monitoringService.isMonitoring : false;
  });

  // Settings
  ipcMain.handle('get-settings', async () => {
    if (!dataManager) {
      return {
        monitoringInterval: 60000,
        inactivityThreshold: 30,
        autoStart: true,
        minimizeToTray: true,
        notifications: { enabled: true },
        enterpriseConfig: {
          serverUrl: 'http://localhost:3001',
          apiKey: '',
          enableNetworkScan: false,
          scanInterval: 300000
        }
      };
    }
    return dataManager.getSettings();
  });

  ipcMain.handle('save-settings', async (event, settings) => {
    if (!dataManager) {
      return { success: false, error: 'Data manager not initialized' };
    }
    return await dataManager.saveSettings(settings);
  });

  // Recommendations
  ipcMain.handle('get-recommendations', async () => {
    if (!dataManager) return [];
    return dataManager.getRecommendations();
  });

  ipcMain.handle('mark-for-removal', async (event, item) => {
    if (!dataManager) {
      return { success: false, error: 'Data manager not initialized' };
    }
    return await dataManager.markForRemoval(item);
  });

  // Cost management
  ipcMain.handle('update-cost', async (event, type, name, vendor, cost) => {
    if (!dataManager) {
      return { success: false, error: 'Data manager not initialized' };
    }
    return await dataManager.updateCost(type, name, vendor, cost);
  });

  // History operations
  ipcMain.handle('get-usage-history', async () => {
    return clientHistory;
  });

  ipcMain.handle('add-history-snapshot', async () => {
    await addHistorySnapshot();
    return { success: true };
  });

  ipcMain.handle('clear-history', async () => {
    clientHistory = [];
    global.clientHistory = clientHistory;
    await saveHistory();
    return { success: true };
  });

  // History server controls
  ipcMain.handle('start-history-server', async () => {
    try {
      startHistoryServer();
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('stop-history-server', async () => {
    try {
      if (historyServer) {
        historyServer.stop();
        historyServer = null;
      }
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // Enterprise sync and network operations - ENHANCED
  ipcMain.handle('get-sync-status', async () => {
    const isOnline = enterpriseServer && enterpriseServer.isRunning;
    const serverPort = dataManager?.getSettings()?.enterpriseServerPort || 3001;
    
    return {
      isOnline,
      isEnabled: enterprisePullClient ? enterprisePullClient.isRunning : false,
      lastSync: enterprisePullClient ? enterprisePullClient.lastSyncTime : null,
      clientsFound: enterprisePullClient ? enterprisePullClient.scanner.getDiscoveredClients().length : 0,
      serverPort,
      message: isOnline ? `Server running on port ${serverPort}` : 'Server offline'
    };
  });

  ipcMain.handle('sync-now', async () => {
    if (!enterprisePullClient) {
      return { success: false, error: 'Enterprise client not initialized' };
    }
    try {
      await enterprisePullClient.scanner.performNetworkScan();
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // Get enterprise data for dashboard
  ipcMain.handle('get-enterprise-data', async () => {
    if (!enterprisePullClient) {
      return null;
    }
    
    try {
      const clients = enterprisePullClient.scanner.getDiscoveredClients();
      const departments = [...new Set(clients.map(c => c.department || 'Unknown'))];
      
      return {
        totalClients: clients.length,
        activeClients: clients.filter(c => c.status === 'online').length,
        clients: clients,
        departments: departments.map(dept => {
          const deptClients = clients.filter(c => (c.department || 'Unknown') === dept);
          return {
            name: dept,
            users: deptClients.length,
            computers: deptClients.length,
            monthlyCost: deptClients.reduce((sum, c) => sum + (c.monthlyCost || 0), 0),
            utilizationRate: Math.round(Math.random() * 30) + 65 // Mock for now
          };
        })
      };
    } catch (error) {
      console.error('Failed to get enterprise data:', error);
      return null;
    }
  });

  // Get specific client details
  ipcMain.handle('get-client-details', async (event, clientId) => {
    if (!enterprisePullClient) {
      return null;
    }
    
    try {
      const clients = enterprisePullClient.scanner.getDiscoveredClients();
      return clients.find(c => c.id === clientId) || null;
    } catch (error) {
      console.error('Failed to get client details:', error);
      return null;
    }
  });

  // Export client report
  ipcMain.handle('export-client-report', async (event, clientId) => {
    if (!dataManager || !enterprisePullClient) {
      return { success: false, error: 'Services not initialized' };
    }
    
    try {
      const client = enterprisePullClient.scanner.getDiscoveredClients().find(c => c.id === clientId);
      if (!client) {
        return { success: false, error: 'Client not found' };
      }
      
      // Generate report data
      const reportData = {
        client: client,
        generatedAt: new Date().toISOString(),
        reportType: 'client-detail'
      };
      
      // Export as JSON (could be enhanced to support other formats)
      const result = await dataManager.exportReport(reportData, 'json');
      return result;
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // Start/stop enterprise server
  ipcMain.handle('toggle-enterprise-server', async (event, enable) => {
    if (enable) {
      if (!enterpriseServer && enterprisePullClient) {
        const serverConfig = {
          port: dataManager.getSettings().enterpriseServerPort || 3001,
          apiKey: dataManager.getSettings().enterpriseApiKey || 'default-api-key'
        };
        enterpriseServer = new EnterpriseServer(enterprisePullClient, dataManager, serverConfig);
        await enterpriseServer.start();
      }
      return { success: true, isRunning: true };
    } else {
      if (enterpriseServer) {
        await enterpriseServer.stop();
      }
      return { success: true, isRunning: false };
    }
  });

  // Enterprise configuration handlers
  ipcMain.handle('get-enterprise-config', async () => {
    // Try to get from environment variables first
    const config = {
      serverUrl: process.env.ENTERPRISE_SERVER_URL || 
                 state.enterpriseConfig?.serverUrl || 
                 'http://localhost:3443',
      apiKey: process.env.ENTERPRISE_API_KEY || 
              state.enterpriseConfig?.apiKey || 
              'your-secure-api-key-here',
      department: process.env.DEPARTMENT || 
                  state.enterpriseConfig?.department || 
                  'Engineering',
      syncEnabled: state.enterpriseConfig?.syncEnabled !== false
    };
    
    return config;
  });

  ipcMain.handle('save-enterprise-config', async (event, config) => {
    try {
      // Save to data manager
      if (dataManager) {
        dataManager.usageData.metadata = {
          ...dataManager.usageData.metadata,
          enterpriseServer: config.serverUrl,
          enterpriseApiKey: config.apiKey,
          department: config.department,
          syncEnabled: config.syncEnabled
        };
        await dataManager.saveData();
      }
      
      // Save to state
      state.enterpriseConfig = config;
      
      // Restart enterprise client if needed
      if (enterprisePullClient) {
        enterprisePullClient.stop();
        enterprisePullClient.config = {
          ...enterprisePullClient.config,
          serverUrl: config.serverUrl,
          apiKey: config.apiKey,
          department: config.department
        };
        if (config.syncEnabled) {
          enterprisePullClient.start();
        }
      }
      
      return { success: true };
    } catch (error) {
      console.error('Error saving enterprise config:', error);
      return { success: false, error: error.message };
    }
  });

  // Test enterprise connection
  ipcMain.handle('test-enterprise-connection', async (event, config) => {
    try {
      const https = require('https');
      const http = require('http');
      const url = new URL(config.serverUrl);
      const protocol = url.protocol === 'https:' ? https : http;
      
      return new Promise((resolve) => {
        const options = {
          hostname: url.hostname,
          port: url.port || (url.protocol === 'https:' ? 443 : 80),
          path: '/api/statistics',
          method: 'GET',
          headers: {
            'X-API-Key': config.apiKey
          },
          timeout: 5000
        };
        
        const req = protocol.request(options, (res) => {
          if (res.statusCode === 200) {
            resolve({ success: true, message: 'Connection successful' });
          } else if (res.statusCode === 401) {
            resolve({ success: false, message: 'Invalid API key' });
          } else {
            resolve({ success: false, message: `Server returned ${res.statusCode}` });
          }
        });
        
        req.on('error', (error) => {
          resolve({ success: false, message: error.message });
        });
        
        req.on('timeout', () => {
          req.destroy();
          resolve({ success: false, message: 'Connection timeout' });
        });
        
        req.end();
      });
    } catch (error) {
      return { success: false, message: error.message };
    }
  });

  // Process monitoring
  ipcMain.handle('get-all-processes', async () => {
    if (!monitoringService) return [];
    return monitoringService.getAllProcesses();
  });

  // System information
  ipcMain.handle('get-system-info', async () => {
    if (!monitoringService) {
      return {
        hostname: require('os').hostname(),
        platform: process.platform,
        arch: process.arch,
        cpus: { cores: require('os').cpus().length },
        memory: { total: Math.round(require('os').totalmem() / (1024 * 1024 * 1024)) }
      };
    }
    return await monitoringService.getSystemInfo();
  });

  // Savings tracking
  ipcMain.handle('confirm-savings', async (event, item) => {
    if (!dataManager) {
      return { success: false, error: 'Data manager not initialized' };
    }
    return await dataManager.trackSavingsConfirmation(item);
  });

  ipcMain.handle('get-confirmed-savings', async () => {
    if (!dataManager) return [];
    return await dataManager.getConfirmedSavings();
  });

  // Analytics
  ipcMain.handle('generate-analytics', async () => {
    if (!dataManager) {
      return {
        summary: {},
        patterns: {},
        costs: {},
        recommendations: []
      };
    }
    return await dataManager.generateAnalytics();
  });
}

// Enterprise mode toggle
function toggleEnterpriseMode(enabled) {
  if (enabled) {
    if (enterprisePullClient) {
      enterprisePullClient.start();
      console.log('Enterprise pull client started');
    }
    if (enterpriseServer) {
      enterpriseServer.start();
      console.log('Enterprise server started');
    }
  } else {
    if (enterprisePullClient) {
      enterprisePullClient.stop();
      console.log('Enterprise pull client stopped');
    }
    if (enterpriseServer) {
      enterpriseServer.stop();
      console.log('Enterprise server stopped');
    }
  }
  
  // Notify renderer of mode change
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('enterprise-mode-changed', enabled);
  }
}

// Auto-updater
function checkForUpdates() {
  try {
    const AutoUpdater = require('./auto-updater');
    const autoUpdater = new AutoUpdater();
    autoUpdater.checkForUpdates();
  } catch (error) {
    console.error('Auto-updater error:', error);
    dialog.showMessageBox(mainWindow, {
      type: 'error',
      title: 'Update Error',
      message: 'Failed to check for updates.',
      buttons: ['OK']
    });
  }
}

// About dialog
function showAboutDialog() {
  dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: 'About Enterprise Software Monitor',
    message: 'Enterprise Software Monitor',
    detail: `Version: ${app.getVersion()}\nElectron: ${process.versions.electron}\nNode: ${process.versions.node}\n\nMonitor and optimize software usage across your enterprise.`,
    buttons: ['OK']
  });
}

// App event handlers
app.whenReady().then(async () => {
  // Setup IPC handlers first
  setupIpcHandlers();
  
  // Create window
  createWindow();
  
  // Create tray (optional - don't fail if it doesn't work)
  createTray();
  
  // Initialize services
  await initializeServices();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

app.on('before-quit', () => {
  isQuitting = true;
  
  // Cleanup services
  if (monitoringService) {
    monitoringService.stop();
  }
  if (enterprisePullClient) {
    enterprisePullClient.stop();
  }
  if (enterpriseServer) {
    enterpriseServer.stop();
  }
  
  // Stop history server
  if (historyServer) {
    historyServer.stop();
  }
  
  // Stop history tracking and save
  stopHistoryTracking();
  saveHistory();
});

// Handle certificate errors
app.on('certificate-error', (event, webContents, url, error, certificate, callback) => {
  // In production, you should verify the certificate
  event.preventDefault();
  callback(true);
});

// Prevent multiple instances
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    // Someone tried to run a second instance, focus our window instead
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

// Export for testing
module.exports = {
  createWindow,
  dataManager,
  monitoringService
};