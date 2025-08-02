// fix-monitoring-issues.js - Fix all monitoring and display issues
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
    console.log(`${colors.blue}Fixing monitoring and data display issues...${colors.reset}\n`);
    
    try {
        // Fix 1: Ensure monitoring starts automatically
        await fixAutoStartMonitoring();
        
        // Fix 2: Fix data loading in renderer
        await fixRendererDataLoading();
        
        // Fix 3: Fix monitoring service to detect applications properly
        await fixMonitoringDetection();
        
        // Fix 4: Fix data persistence
        await fixDataPersistence();
        
        console.log(`\n${colors.green}✓ All monitoring issues fixed!${colors.reset}`);
        console.log(`${colors.yellow}Please restart your application for changes to take effect.${colors.reset}`);
        
    } catch (error) {
        console.error(`${colors.red}Error applying fixes:${colors.reset}`, error);
    }
}

// Fix 1: Ensure monitoring starts automatically
async function fixAutoStartMonitoring() {
    console.log(`${colors.yellow}Fixing auto-start monitoring...${colors.reset}`);
    
    const mainPath = path.join('src', 'main', 'main.js');
    let content = await fs.readFile(mainPath, 'utf8');
    
    // Find initializeServices function and ensure auto-start
    // Note: Escaped forward slashes in the regex for the comment
    const initServicesPattern = /async function initializeServices\(\) {[\s\S]*?\/\/ Auto-start monitoring if configured[\s\S]*?}/gm;
    
    const autoStartFix = `    // Auto-start monitoring if configured
    if (dataManager.settings.autoStart !== false) {  // Default to true if not set
        console.log('Auto-starting monitoring service...');
        const startResult = await startMonitoring();
        if (startResult.success) {
            console.log('Monitoring service started automatically');
            
            // Send initial data to renderer after a short delay
            setTimeout(() => {
                if (mainWindow && !mainWindow.isDestroyed()) {
                    const usageData = dataManager.getUsageData();
                    mainWindow.webContents.send('initial-data-loaded', usageData);
                }
            }, 1000);
        } else {
            console.error('Failed to auto-start monitoring:', startResult.error);
        }
    }`;
    
    // Replace just the auto-start section
    content = content.replace(
        /\/\/ Auto-start monitoring if configured[\s\S]*?}[\s\S]*?}/m,
        autoStartFix
    );
    
    await fs.writeFile(mainPath, content);
    console.log(`${colors.green}✓ Auto-start monitoring fixed${colors.reset}`);
}

// Fix 2: Fix data loading in renderer
async function fixRendererDataLoading() {
    console.log(`${colors.yellow}Fixing renderer data loading...${colors.reset}`);
    
    const rendererPath = path.join('src', 'renderer', 'renderer.js');
    let content = await fs.readFile(rendererPath, 'utf8');
    
    // Add event listener for initial data
    const initDataListenerFix = `
        // Listen for initial data load
        window.electronAPI.onInitialDataLoaded = (callback) => {
            ipcRenderer.on('initial-data-loaded', (event, data) => callback(data));
        };`;
    
    // Find the setupEventListeners function and update it
    const setupEventListenersPattern = /function setupEventListeners\(\) {/;
    
    if (content.match(setupEventListenersPattern)) {
        content = content.replace(
            setupEventListenersPattern,
            `function setupEventListeners() {
    // Listen for initial data when app starts
    if (window.electronAPI.onInitialDataLoaded) {
        window.electronAPI.onInitialDataLoaded((data) => {
            console.log('Received initial data:', data);
            if (data) {
                state.usageData = data;
                updateCurrentView();
            }
        });
    }`
        );
    }
    
    // Fix the refreshData function to handle empty data better
    const refreshDataFix = `async function refreshData() {
    try {
        const data = await window.electronAPI.getUsageData();
        console.log('Loaded usage data:', data);
        
        // Initialize with proper structure if data is empty
        if (!data || !data.applications) {
            state.usageData = {
                applications: {},
                plugins: {},
                costs: {
                    applications: {
                        'Adobe After Effects': 55,
                        'Adobe Premiere Pro': 55,
                        'Adobe Photoshop': 35,
                        'Adobe Illustrator': 35,
                        'Cinema 4D': 94,
                        'Rhinoceros': 195,
                        '3ds Max': 215,
                        'Autodesk Maya': 215,
                        'DaVinci Resolve': 295,
                        'Nuke': 499,
                        'Houdini': 269,
                        'Blender': 0,
                        'Unity Editor': 150,
                        'Unreal Engine': 0,
                        'Substance Painter': 20,
                        'ZBrush': 40
                    }
                },
                metadata: {
                    firstRun: new Date().toISOString(),
                    lastSaved: new Date().toISOString(),
                    version: '2.0.0'
                }
            };
        } else {
            state.usageData = data;
        }
        
        state.lastUpdate = new Date();
        updateLastUpdateTime();
        
        // Check if monitoring is running
        const isMonitoring = await window.electronAPI.getMonitoringStatus();
        state.isMonitoring = isMonitoring;
        updateMonitoringStatus();
        
        // If no data and monitoring is not running, show helpful message
        if (Object.keys(state.usageData.applications || {}).length === 0 && !isMonitoring) {
            console.log('No applications tracked yet and monitoring is not running');
        }
        
    } catch (error) {
        console.error('Error refreshing data:', error);
        showToast('Failed to refresh data', 'error');
        
        // Initialize with empty data structure on error
        state.usageData = {
            applications: {},
            plugins: {},
            costs: { applications: {} },
            metadata: {
                firstRun: new Date().toISOString(),
                lastSaved: new Date().toISOString(),
                version: '2.0.0'
            }
        };
    }
}`;

    // Replace the refreshData function
    content = content.replace(
        /async function refreshData\(\) {[\s\S]*?^}/gm,
        refreshDataFix
    );
    
    // Update preload.js to add the new event listener
    const preloadPath = path.join('src', 'renderer', 'preload.js');
    let preloadContent = await fs.readFile(preloadPath, 'utf8');
    
    // Add the onInitialDataLoaded listener
    const preloadAddition = `
  onInitialDataLoaded: (callback) => {
    ipcRenderer.on('initial-data-loaded', (event, data) => callback(data));
  },`;
    
    // Find where to insert it (after onExportComplete)
    preloadContent = preloadContent.replace(
        /onExportComplete: \(callback\) => {[\s\S]*?},/,
        (match) => match + preloadAddition
    );
    
    await fs.writeFile(preloadPath, preloadContent);
    await fs.writeFile(rendererPath, content);
    
    console.log(`${colors.green}✓ Renderer data loading fixed${colors.reset}`);
}

// Fix 3: Fix monitoring service detection
async function fixMonitoringDetection() {
    console.log(`${colors.yellow}Fixing monitoring detection...${colors.reset}`);
    
    const monitoringPath = path.join('src', 'main', 'monitoring.js');
    let content = await fs.readFile(monitoringPath, 'utf8');
    
    // Update the Windows process detection to be more reliable
    const windowsProcessFix = `  async getWindowsProcesses() {
    let processes = [];
    
    // Try PowerShell first with better error handling
    try {
      const cmd = 'powershell -Command "Get-Process | Where-Object {$_.MainWindowTitle -ne \\"\\" -or $_.ProcessName -match \\"chrome|firefox|code|devenv|AfterFX|Photoshop|Illustrator|Cinema|Maya|Blender|Unity|Resolve\\"} | Select-Object ProcessName, Id, CPU, WorkingSet, MainWindowTitle | ConvertTo-Json"';
      const { stdout } = await execPromise(cmd, { maxBuffer: 1024 * 1024 * 10 }); // 10MB buffer
      
      let psProcesses;
      try {
        psProcesses = JSON.parse(stdout);
        if (!Array.isArray(psProcesses)) {
          psProcesses = [psProcesses]; // Handle single process case
        }
      } catch (parseError) {
        console.log('Failed to parse PowerShell output');
        psProcesses = [];
      }
      
      processes = psProcesses.filter(p => p && p.ProcessName).map(p => ({
        name: p.ProcessName.endsWith('.exe') ? p.ProcessName : p.ProcessName + '.exe',
        pid: p.Id || 0,
        cpu: p.CPU || 0,
        memory: p.WorkingSet || 0,
        windowTitle: p.MainWindowTitle || '',
        path: ''
      }));
      
      console.log(\`Found \${processes.length} processes via PowerShell\`);
      return processes;
    } catch (error) {
      console.log('PowerShell failed, trying tasklist...', error.message);
    }
    
    // Fallback to tasklist
    try {
      const cmd = 'tasklist /fo csv /v';
      const { stdout } = await execPromise(cmd, { maxBuffer: 1024 * 1024 * 10 });
      
      const lines = stdout.split('\\n').filter(line => line.trim());
      
      // Parse CSV header
      const headers = lines[0].split('","').map(h => h.replace(/"/g, '').trim());
      const nameIndex = headers.findIndex(h => h.includes('Image Name'));
      const pidIndex = headers.findIndex(h => h.includes('PID'));
      const memIndex = headers.findIndex(h => h.includes('Mem Usage'));
      const titleIndex = headers.findIndex(h => h.includes('Window Title'));
      
      lines.slice(1).forEach(line => {
        const parts = line.split('","').map(p => p.replace(/"/g, ''));
        if (parts.length > Math.max(nameIndex, pidIndex, memIndex)) {
          const name = parts[nameIndex] || '';
          const pid = parts[pidIndex] || '0';
          const memStr = parts[memIndex] || '0';
          const windowTitle = parts[titleIndex] || '';
          
          // Convert memory string to number (e.g., "1,234 K" to bytes)
          let memory = 0;
          const memMatch = memStr.match(/([\\d,]+)\\s*K/);
          if (memMatch) {
            memory = parseInt(memMatch[1].replace(/,/g, '')) * 1024;
          }
          
          if (name && name !== 'System Idle Process') {
            processes.push({
              name: name.trim(),
              pid: pid.trim(),
              path: '',
              memory: memory,
              cpu: 0,
              windowTitle: windowTitle.trim()
            });
          }
        }
      });
      
      console.log(\`Found \${processes.length} processes via tasklist\`);
    } catch (error) {
      console.error('All Windows process detection methods failed:', error.message);
    }
    
    return processes;
  }`;

    // Replace the getWindowsProcesses method
    content = content.replace(
        /async getWindowsProcesses\(\) {[\s\S]*?^  }/gm,
        windowsProcessFix
    );
    
    await fs.writeFile(monitoringPath, content);
    console.log(`${colors.green}✓ Monitoring detection fixed${colors.reset}`);
}

// Fix 4: Fix data persistence
async function fixDataPersistence() {
    console.log(`${colors.yellow}Fixing data persistence...${colors.reset}`);
    
    const dataManagerPath = path.join('src', 'main', 'data-manager.js');
    let content = await fs.readFile(dataManagerPath, 'utf8');
    
    // Ensure loadData preserves existing data
    const loadDataFix = `  async loadData() {
    try {
      // Load usage data
      const fileExists = require('fs').existsSync(this.dataPath);
      
      if (fileExists) {
        const data = await fs.readFile(this.dataPath, 'utf8');
        const loadedData = JSON.parse(data);
        
        // IMPORTANT: Preserve the loaded data structure completely
        this.usageData = loadedData;
        
        // Just ensure the structure is complete, don't reset values
        this.mergePluginStructure();
        
        console.log(\`Loaded existing usage data:\`);
        console.log(\`- Applications: \${Object.keys(this.usageData.applications || {}).length}\`);
        console.log(\`- Plugins: \${this.countPluginsInData(this.usageData.plugins || {})}\`);
        
        // Log sample data
        const apps = Object.entries(this.usageData.applications || {});
        if (apps.length > 0) {
          const [name, data] = apps[0];
          console.log(\`- Sample: \${name} - Total usage: \${data.totalUsage} minutes, Last used: \${data.lastUsed}\`);
        }
      } else {
        console.log('No existing usage data file found, creating new data structure');
        this.usageData = this.initializeUsageData();
        // Save initial data
        await this.saveData();
      }
    } catch (error) {
      console.error('Error loading usage data:', error);
      console.log('Initializing with default data structure');
      this.usageData = this.initializeUsageData();
    }

    // Load settings
    try {
      const settings = await fs.readFile(this.settingsPath, 'utf8');
      this.settings = { ...this.getDefaultSettings(), ...JSON.parse(settings) };
    } catch (error) {
      console.log('No existing settings found, using defaults');
      this.settings = this.getDefaultSettings();
      // Ensure autoStart is true by default
      this.settings.autoStart = true;
      await this.saveData();
    }

    // Load recommendations
    try {
      const recommendations = await fs.readFile(this.recommendationsPath, 'utf8');
      this.recommendations = JSON.parse(recommendations);
    } catch (error) {
      this.recommendations = [];
    }
  }`;

    // Replace loadData method
    content = content.replace(
        /async loadData\(\) {[\s\S]*?^  }/gm,
        loadDataFix
    );
    
    await fs.writeFile(dataManagerPath, content);
    console.log(`${colors.green}✓ Data persistence fixed${colors.reset}`);
}

// Run all fixes
fixAllMonitoringIssues().catch(console.error);