// comprehensive-monitoring-fix.js - Fix ALL monitoring issues
const fs = require('fs').promises;
const path = require('path');

const colors = {
    green: '\x1b[32m',
    red: '\x1b[31m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    reset: '\x1b[0m'
};

async function fixAllMonitoringIssues() {
    console.log(`${colors.blue}🔧 Comprehensive Monitoring Fix Starting...${colors.reset}\n`);
    
    try {
        // Fix 1: Update monitoring service for better process detection
        await fixMonitoringProcessDetection();
        
        // Fix 2: Fix data structure and IPC communication
        await fixDataStructureAndIPC();
        
        // Fix 3: Fix initial data loading and auto-start
        await fixInitialDataLoading();
        
        // Fix 4: Fix renderer data handling
        await fixRendererDataHandling();
        
        // Fix 5: Fix real-time updates
        await fixRealtimeUpdates();
        
        // Fix 6: Add debugging capabilities
        await addDebuggingCapabilities();
        
        console.log(`\n${colors.green}✅ All monitoring issues fixed successfully!${colors.reset}`);
        console.log(`${colors.yellow}⚠️  Please restart your application for changes to take effect.${colors.reset}`);
        
    } catch (error) {
        console.error(`${colors.red}❌ Error applying fixes:${colors.reset}`, error);
    }
}

// Fix 1: Update monitoring service for better process detection
async function fixMonitoringProcessDetection() {
    console.log(`${colors.yellow}1. Fixing process detection in monitoring service...${colors.reset}`);
    
    const monitoringPath = path.join('src', 'main', 'monitoring.js');
    let content = await fs.readFile(monitoringPath, 'utf8');
    
    // Add better Windows process detection
    const improvedWindowsDetection = `  async getWindowsProcesses() {
    let processes = [];
    
    console.log('Starting Windows process detection...');
    
    // Method 1: Try WMI for comprehensive process info
    try {
      const wmiCmd = 'wmic process get Name,ProcessId,WorkingSetSize,CommandLine /format:csv';
      const { stdout: wmiOutput } = await execPromise(wmiCmd, { maxBuffer: 1024 * 1024 * 10 });
      
      const lines = wmiOutput.split('\\n').filter(line => line.trim() && !line.startsWith('Node'));
      console.log(\`WMI returned \${lines.length} processes\`);
      
      lines.forEach(line => {
        const parts = line.split(',');
        if (parts.length >= 4) {
          const name = parts[2];
          const pid = parts[3];
          const memory = parseInt(parts[4]) || 0;
          
          if (name && !name.includes('wmic')) {
            processes.push({
              name: name.trim(),
              pid: pid.trim(),
              memory: memory,
              cpu: 0,
              path: '',
              windowTitle: ''
            });
          }
        }
      });
    } catch (wmiError) {
      console.log('WMI failed, trying PowerShell...', wmiError.message);
    }
    
    // Method 2: Enhanced PowerShell detection
    if (processes.length === 0) {
      try {
        const psCmd = \`powershell -Command "Get-Process | Select-Object ProcessName, Id, CPU, WorkingSet, MainWindowTitle, Path | ConvertTo-Json -Compress"\`;
        const { stdout } = await execPromise(psCmd, { maxBuffer: 1024 * 1024 * 10 });
        
        let psProcesses;
        try {
          psProcesses = JSON.parse(stdout);
          if (!Array.isArray(psProcesses)) {
            psProcesses = [psProcesses];
          }
        } catch (e) {
          console.log('Failed to parse PowerShell JSON');
          psProcesses = [];
        }
        
        processes = psProcesses.filter(p => p && p.ProcessName).map(p => ({
          name: p.ProcessName.endsWith('.exe') ? p.ProcessName : p.ProcessName + '.exe',
          pid: p.Id || 0,
          cpu: p.CPU || 0,
          memory: p.WorkingSet || 0,
          windowTitle: p.MainWindowTitle || '',
          path: p.Path || ''
        }));
        
        console.log(\`PowerShell found \${processes.length} processes\`);
      } catch (psError) {
        console.log('PowerShell failed, trying tasklist...', psError.message);
      }
    }
    
    // Method 3: Fallback to tasklist
    if (processes.length === 0) {
      try {
        const { stdout } = await execPromise('tasklist /fo csv /v', { maxBuffer: 1024 * 1024 * 10 });
        const lines = stdout.split('\\n').filter(line => line.trim());
        
        // Parse CSV header
        const headers = lines[0].split('","').map(h => h.replace(/"/g, '').trim());
        const nameIndex = headers.findIndex(h => h.includes('Image Name'));
        const pidIndex = headers.findIndex(h => h.includes('PID'));
        const titleIndex = headers.findIndex(h => h.includes('Window Title'));
        
        lines.slice(1).forEach(line => {
          const parts = line.split('","').map(p => p.replace(/"/g, ''));
          if (parts.length > Math.max(nameIndex, pidIndex)) {
            const name = parts[nameIndex] || '';
            const pid = parts[pidIndex] || '0';
            const windowTitle = parts[titleIndex] || '';
            
            if (name && name !== 'System Idle Process') {
              processes.push({
                name: name.trim(),
                pid: pid.trim(),
                path: '',
                memory: 0,
                cpu: 0,
                windowTitle: windowTitle.trim()
              });
            }
          }
        });
        
        console.log(\`Tasklist found \${processes.length} processes\`);
      } catch (error) {
        console.error('Tasklist failed:', error.message);
      }
    }
    
    console.log(\`Total processes found: \${processes.length}\`);
    
    // Log some sample processes for debugging
    if (processes.length > 0) {
      console.log('Sample processes:', processes.slice(0, 5).map(p => p.name).join(', '));
    }
    
    return processes;
  }`;
    
    // Replace the getWindowsProcesses method
    content = content.replace(
        /async getWindowsProcesses\(\) {[\s\S]*?^  }/gm,
        improvedWindowsDetection
    );
    
    // Add better application detection
    const betterAppDetection = `  detectActiveApplications(processes) {
    // Clear previous active applications
    this.activeApplications.clear();
    
    console.log(\`Detecting applications from \${processes.length} processes...\`);
    
    // For macOS, also check using different method
    if (process.platform === 'darwin') {
      this.detectMacApplications();
    }
    
    // Check each process against our target applications
    processes.forEach(process => {
      const processNameLower = process.name.toLowerCase();
      
      // Check against target applications with more flexible matching
      for (const [targetProcess, appName] of Object.entries(this.targetApplications)) {
        const targetLower = targetProcess.toLowerCase();
        
        // More flexible matching
        if (processNameLower.includes(targetLower.replace('.exe', '')) || 
            targetLower.includes(processNameLower.replace('.exe', '')) ||
            (process.windowTitle && process.windowTitle.toLowerCase().includes(appName.toLowerCase().split(' ')[0]))) {
          
          console.log(\`Detected application: \${appName} (process: \${process.name})\`);
          
          this.activeApplications.set(appName, {
            processName: process.name,
            pid: process.pid,
            detected: true,
            timestamp: new Date(),
            cpu: process.cpu || 'N/A',
            memory: process.memory || 'N/A',
            user: this.currentUser,
            path: process.path || '',
            windowTitle: process.windowTitle || ''
          });
        }
      }
      
      // Also check for plugins running as separate processes
      this.detectStandalonePlugins(process);
    });
    
    console.log(\`Active applications detected: \${this.activeApplications.size}\`);
    if (this.activeApplications.size > 0) {
      console.log('Applications:', Array.from(this.activeApplications.keys()).join(', '));
    }
  }`;
    
    // Replace detectActiveApplications
    content = content.replace(
        /detectActiveApplications\(processes\) {[\s\S]*?^  }/gm,
        betterAppDetection
    );
    
    await fs.writeFile(monitoringPath, content);
    console.log(`${colors.green}✓ Process detection fixed${colors.reset}`);
}

// Fix 2: Fix data structure and IPC communication
async function fixDataStructureAndIPC() {
    console.log(`${colors.yellow}2. Fixing data structure and IPC communication...${colors.reset}`);
    
    const mainPath = path.join('src', 'main', 'main.js');
    let content = await fs.readFile(mainPath, 'utf8');
    
    // Update the monitoring event handler to properly structure data
    const fixedEventHandler = `    // Set up monitoring event handlers with history tracking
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
    });`;
    
    // Find and replace the monitoring event handler
    content = content.replace(
        /monitoringService\.on\('usage-update'[\s\S]*?\}\);/,
        fixedEventHandler
    );
    
    await fs.writeFile(mainPath, content);
    console.log(`${colors.green}✓ Data structure and IPC fixed${colors.reset}`);
}

// Fix 3: Fix initial data loading and auto-start
async function fixInitialDataLoading() {
    console.log(`${colors.yellow}3. Fixing initial data loading and auto-start...${colors.reset}`);
    
    const mainPath = path.join('src', 'main', 'main.js');
    let content = await fs.readFile(mainPath, 'utf8');
    
    // Fix the auto-start section
    const autoStartFix = `        // Auto-start monitoring if configured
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
    }`;
    
    // Find and replace the auto-start section
    const autoStartPattern = /\/\/ Auto-start monitoring if configured[\s\S]*?(?=\n\n|$)/;
    if (content.match(autoStartPattern)) {
        content = content.replace(autoStartPattern, autoStartFix);
    } else {
        // If pattern not found, add it at the end of initializeServices
        const initServicesEnd = content.indexOf('console.log(\'All services initialized successfully\');');
        if (initServicesEnd > -1) {
            content = content.slice(0, initServicesEnd) + autoStartFix + '\n\n    ' + content.slice(initServicesEnd);
        }
    }
    
    await fs.writeFile(mainPath, content);
    console.log(`${colors.green}✓ Initial data loading fixed${colors.reset}`);
}

// Fix 4: Fix renderer data handling
async function fixRendererDataHandling() {
    console.log(`${colors.yellow}4. Fixing renderer data handling...${colors.reset}`);
    
    const rendererPath = path.join('src', 'renderer', 'renderer.js');
    let content = await fs.readFile(rendererPath, 'utf8');
    
    // Fix the onUsageUpdate handler
    const fixedUsageUpdateHandler = `window.electronAPI.onUsageUpdate((data) => {
    console.log('Received usage update:', {
        applications: data.applications ? Object.keys(data.applications).length : 0,
        plugins: data.plugins ? Object.keys(data.plugins).length : 0,
        timestamp: data.timestamp
    });
    
    // Update real-time processes first
    updateRealtimeProcesses(data);
    
    // Update the main usage data structure
    if (data.applications && typeof data.applications === 'object') {
        // Ensure state.usageData exists
        if (!state.usageData) {
            state.usageData = {
                applications: {},
                plugins: {},
                costs: { applications: {} },
                metadata: {}
            };
        }
        
        // Update applications - merge with existing data
        Object.entries(data.applications).forEach(([appName, appData]) => {
            if (!state.usageData.applications[appName]) {
                state.usageData.applications[appName] = {
                    totalUsage: 0,
                    lastUsed: null,
                    sessions: []
                };
            }
            
            // Update the application data
            const app = state.usageData.applications[appName];
            app.totalUsage += 1; // Each update is 1 minute
            app.lastUsed = appData.lastUsed || new Date().toISOString();
            
            // Add session tracking
            if (!app.sessions) app.sessions = [];
            const lastSession = app.sessions[app.sessions.length - 1];
            
            if (lastSession && (Date.now() - new Date(lastSession.endTime).getTime()) < 120000) {
                // Update existing session
                lastSession.endTime = new Date().toISOString();
                lastSession.duration += 1;
            } else {
                // Create new session
                app.sessions.push({
                    startTime: new Date().toISOString(),
                    endTime: new Date().toISOString(),
                    duration: 1
                });
            }
        });
    }
    
    // Update plugins
    if (data.plugins && typeof data.plugins === 'object') {
        if (!state.usageData.plugins) state.usageData.plugins = {};
        
        Object.entries(data.plugins).forEach(([vendor, vendorPlugins]) => {
            if (!state.usageData.plugins[vendor]) {
                state.usageData.plugins[vendor] = {};
            }
            
            Object.entries(vendorPlugins).forEach(([product, productData]) => {
                if (productData.totalUsage !== undefined) {
                    // Direct plugin
                    if (!state.usageData.plugins[vendor][product]) {
                        state.usageData.plugins[vendor][product] = {
                            totalUsage: 0,
                            lastUsed: null,
                            sessions: [],
                            cost: productData.cost || 25
                        };
                    }
                    
                    const plugin = state.usageData.plugins[vendor][product];
                    plugin.totalUsage += 1;
                    plugin.lastUsed = productData.lastUsed || new Date().toISOString();
                } else if (typeof productData === 'object') {
                    // Nested plugins
                    if (!state.usageData.plugins[vendor][product]) {
                        state.usageData.plugins[vendor][product] = {};
                    }
                    
                    Object.entries(productData).forEach(([subProduct, subData]) => {
                        if (subData.totalUsage !== undefined) {
                            if (!state.usageData.plugins[vendor][product][subProduct]) {
                                state.usageData.plugins[vendor][product][subProduct] = {
                                    totalUsage: 0,
                                    lastUsed: null,
                                    sessions: [],
                                    cost: subData.cost || 25
                                };
                            }
                            
                            const subPlugin = state.usageData.plugins[vendor][product][subProduct];
                            subPlugin.totalUsage += 1;
                            subPlugin.lastUsed = subData.lastUsed || new Date().toISOString();
                        }
                    });
                }
            });
        });
    }
    
    // Update other state data
    state.lastUpdate = new Date();
    state.allProcesses = data.allProcesses || [];
    state.systemInfo = data.systemInfo;
    state.currentUser = data.currentUser;
    
    // Store historical data
    storeHistoricalData(data);
    
    // Update UI
    updateLastUpdateTime();
    updateCurrentView();
});`;

    // Replace the onUsageUpdate handler
    const updatePattern = /window\.electronAPI\.onUsageUpdate\(\(data\) => {[\s\S]*?\}\);/;
    content = content.replace(updatePattern, fixedUsageUpdateHandler);
    
    await fs.writeFile(rendererPath, content);
    console.log(`${colors.green}✓ Renderer data handling fixed${colors.reset}`);
}

// Fix 5: Fix real-time updates
async function fixRealtimeUpdates() {
    console.log(`${colors.yellow}5. Fixing real-time updates...${colors.reset}`);
    
    const preloadPath = path.join('src', 'renderer', 'preload.js');
    let content = await fs.readFile(preloadPath, 'utf8');
    
    // Ensure onInitialDataLoaded is properly exposed
    if (!content.includes('onInitialDataLoaded:')) {
        const electronAPIPattern = /contextBridge\.exposeInMainWorld\('electronAPI', {/;
        const insertion = `
  onInitialDataLoaded: (callback) => {
    ipcRenderer.on('initial-data-loaded', (event, data) => callback(data));
  },`;
        
        // Find where to insert (after onUsageUpdate)
        const insertAfter = content.indexOf('onUsageUpdate: (callback)');
        if (insertAfter > -1) {
            const endOfOnUsageUpdate = content.indexOf('},', insertAfter) + 2;
            content = content.slice(0, endOfOnUsageUpdate) + insertion + content.slice(endOfOnUsageUpdate);
        }
    }
    
    await fs.writeFile(preloadPath, content);
    console.log(`${colors.green}✓ Real-time updates fixed${colors.reset}`);
}

// Fix 6: Add debugging capabilities
async function addDebuggingCapabilities() {
    console.log(`${colors.yellow}6. Adding debugging capabilities...${colors.reset}`);
    
    // Create a debug configuration file
    const debugConfig = `// debug-monitoring.js - Debug monitoring issues
const { app } = require('electron');
const path = require('path');
const fs = require('fs');

// Enable verbose logging
process.env.DEBUG_MONITORING = 'true';

// Create debug log file
const logPath = path.join(app.getPath('userData'), 'monitoring-debug.log');
const logStream = fs.createWriteStream(logPath, { flags: 'a' });

// Override console.log to also write to file
const originalLog = console.log;
console.log = function(...args) {
    const timestamp = new Date().toISOString();
    const message = \`[\${timestamp}] \${args.join(' ')}\`;
    logStream.write(message + '\\n');
    originalLog.apply(console, args);
};

console.log('=== MONITORING DEBUG SESSION STARTED ===');
console.log('Platform:', process.platform);
console.log('Node version:', process.version);
console.log('Electron version:', process.versions.electron);

module.exports = {
    logPath,
    isDebugMode: true
};`;

    await fs.writeFile('debug-monitoring.js', debugConfig);
    
    // Update package.json to add debug script
    const packagePath = 'package.json';
    const packageContent = await fs.readFile(packagePath, 'utf8');
    const packageJson = JSON.parse(packageContent);
    
    if (!packageJson.scripts['start:debug']) {
        packageJson.scripts['start:debug'] = 'cross-env DEBUG_MONITORING=true electron .';
        await fs.writeFile(packagePath, JSON.stringify(packageJson, null, 2));
    }
    
    console.log(`${colors.green}✓ Debugging capabilities added${colors.reset}`);
    console.log(`${colors.blue}  Run 'npm run start:debug' to start with debugging enabled${colors.reset}`);
}

// Run all fixes
fixAllMonitoringIssues().catch(console.error);