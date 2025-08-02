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
  enterpriseConfig: {
    serverUrl: process.env.ENTERPRISE_SERVER_URL || '',
    apiKey: process.env.ENTERPRISE_API_KEY || '',
    department: process.env.DEPARTMENT || 'Unknown',
    syncEnabled: false
  }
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

// Add history snapshot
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
    // Check if enterprise sync is properly configured
    if (!state.enterpriseConfig || !state.enterpriseConfig.syncEnabled) {
      console.log('Enterprise sync is disabled');
      return;
    }
    
    // Ensure we have a valid server URL
    const serverUrl = state.enterpriseConfig.serverUrl;
    if (!serverUrl || serverUrl === 'undefined' || serverUrl === '') {
      console.log('Enterprise server URL not configured, skipping sync');
      return;
    }
    
    // Ensure we have a valid API key
    const apiKey = state.enterpriseConfig.apiKey;
    if (!apiKey || apiKey === 'undefined' || apiKey === '') {
      console.log('Enterprise API key not configured, skipping sync');
      return;
    }
    
    const systemInfo = await monitoringService.getSystemInfo();
    
    // Prepare payload with history
    const payload = {
      client_id: systemInfo.hostname,
      hostname: systemInfo.hostname,
      platform: systemInfo.platform,
      department: state.enterpriseConfig.department || 'Unknown',
      usage: dataManager.getUsageData(),
      system_info: systemInfo,
      history: clientHistory, // Include full history
      timestamp: new Date().toISOString()
    };
    
    // Construct the full URL
    const fullUrl = `${serverUrl}/api/clients/${systemInfo.hostname}/update-with-history`;
    console.log('Syncing with enterprise server:', fullUrl);
    
    // Send to enterprise server
    const response = await fetch(fullUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey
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

// Start history server function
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
        // Set up monitoring event handlers with history tracking
    monitoringService.on('usage-update', (data) => {
        console.log('Monitoring update received:', {
            applications: Object.keys(data.applications || {}).length,
            plugins: Object.keys(data.plugins || {}).length
        });
        
        if (mainWindow && !mainWindow.isDestroyed()) {
            // Ensure the data is properly structured before sending
            const structuredData = {
                applications: data.applications || {},
                plugins: data.plugins || {},
                allProcesses: data.allProcesses || [],
                timestamp: data.timestamp || new Date(),
                systemInfo: data.systemInfo,
                currentUser: data.currentUser,
                sessions: data.sessions || []
            };
            
            mainWindow.webContents.send('usage-update', structuredData);
        }
        
        // Update usage data in data manager
        if (dataManager && data.applications) {
            dataManager.updateUsageData(data);
        }
        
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
    if (dataManager.settings.autoStart !== false) {  // Default to true if not set
        console.log('Auto-starting monitoring service...');
        
        try {
            const startResult = await startMonitoring();
            if (startResult.success) {
                console.log('Monitoring service started automatically');
                
                // Send initial data to renderer after a short delay
                setTimeout(() => {
                    if (mainWindow && !mainWindow.isDestroyed()) {
                        const usageData = dataManager.getUsageData();
                        console.log('Sending initial data to renderer:', {
                            applications: Object.keys(usageData.applications || {}).length,
                            plugins: Object.keys(usageData.plugins || {}).length
                        });
                        mainWindow.webContents.send('initial-data-loaded', usageData);
                    }
                }, 2000); // Give monitoring time to detect processes
            } else {
                console.error('Failed to auto-start monitoring:', startResult.error);
            }
        } catch (error) {
            console.error('Error during auto-start:', error);
        }
    }