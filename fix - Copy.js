const fs = require('fs');
const path = require('path');

// Path to the renderer.js file
const RENDERER_PATH = path.join(__dirname, 'src', 'renderer', 'renderer.js');

// Read the current renderer.js file
function readRendererFile() {
    try {
        return fs.readFileSync(RENDERER_PATH, 'utf8');
    } catch (error) {
        console.error('Error reading renderer.js:', error);
        process.exit(1);
    }
}

// Write the updated content back to renderer.js
function writeRendererFile(content) {
    try {
        fs.writeFileSync(RENDERER_PATH, content, 'utf8');
        console.log('✓ Successfully updated renderer.js');
    } catch (error) {
        console.error('Error writing renderer.js:', error);
        process.exit(1);
    }
}

// Main fix function
function applyFixes() {
    console.log('Starting renderer.js fixes...');
    
    let content = readRendererFile();
    let modified = false;
    
    // Fix 1: Add lastFullRefresh to state object
    console.log('1. Adding lastFullRefresh to state object...');
    
    // Find the state object and add lastFullRefresh if not present
    const stateRegex = /const state = {[\s\S]*?enterpriseClients:\s*\[\]/;
    const stateMatch = content.match(stateRegex);
    
    if (stateMatch && !content.includes('lastFullRefresh:')) {
        const stateEnd = stateMatch.index + stateMatch[0].length;
        const insertion = ',\n    lastFullRefresh: 0 // Add this to track when we last refreshed full data';
        content = content.slice(0, stateEnd) + insertion + content.slice(stateEnd);
        console.log('  ✓ Added lastFullRefresh to state');
        modified = true;
    } else if (content.includes('lastFullRefresh:')) {
        console.log('  → lastFullRefresh already exists in state');
    }
    
    // Fix 2: Replace the onUsageUpdate handler
    console.log('2. Replacing onUsageUpdate handler...');
    
    // Define the new onUsageUpdate handler
    const newOnUsageUpdateHandler = `window.electronAPI.onUsageUpdate((data) => {
    console.log('Received usage update:', data);
    
    // Ensure we have valid data structure
    if (!data || typeof data !== 'object') {
        console.error('Invalid usage update data received');
        return;
    }
    
    // Initialize usage data if not already loaded
    if (!state.usageData) {
        state.usageData = {
            applications: {},
            plugins: {},
            costs: {
                applications: {}
            },
            metadata: {
                firstRun: new Date().toISOString(),
                lastSaved: new Date().toISOString(),
                version: '2.0.0'
            }
        };
    }
    
    // Update only the detection status - DO NOT OVERRIDE totalUsage
    if (data.applications && typeof data.applications === 'object') {
        console.log('Updating application detection status:', Object.keys(data.applications).length);
        
        Object.entries(data.applications).forEach(([appName, appData]) => {
            // Mark app as currently detected
            if (!state.usageData.applications[appName]) {
                state.usageData.applications[appName] = {
                    totalUsage: 0,
                    lastUsed: null,
                    sessions: [],
                    currentlyActive: false
                };
            }
            
            // Update current activity status
            state.usageData.applications[appName].currentlyActive = appData.detected;
            state.usageData.applications[appName].lastDetected = new Date().toISOString();
            
            // Store real-time data separately
            state.realtimeProcesses.set(\`app-\${appName}\`, {
                type: 'application',
                name: appName,
                data: appData,
                lastSeen: Date.now()
            });
        });
    }
    
    // Update plugin detection status - DO NOT OVERRIDE totalUsage
    if (data.plugins && typeof data.plugins === 'object') {
        console.log('Updating plugin detection status');
        
        Object.entries(data.plugins).forEach(([vendor, vendorPlugins]) => {
            Object.entries(vendorPlugins).forEach(([product, productData]) => {
                if (productData.detected) {
                    // Mark plugin as currently detected
                    const key = \`plugin-\${vendor}-\${product}\`;
                    state.realtimeProcesses.set(key, {
                        type: 'plugin',
                        name: product,
                        vendor,
                        data: productData,
                        lastSeen: Date.now()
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
    
    // Clean up old real-time entries
    const now = Date.now();
    state.realtimeProcesses.forEach((value, key) => {
        if (now - value.lastSeen > 120000) { // Remove if not seen for 2 minutes
            state.realtimeProcesses.delete(key);
            
            // Mark as inactive in usage data
            if (key.startsWith('app-')) {
                const appName = key.substring(4);
                if (state.usageData.applications[appName]) {
                    state.usageData.applications[appName].currentlyActive = false;
                }
            }
        }
    });
    
    // Store historical data for trends
    storeHistoricalData(data);
    
    // Periodically refresh full data to get accurate accumulated totals
    if (!state.lastFullRefresh || Date.now() - state.lastFullRefresh > 60000) { // Every minute
        console.log('Refreshing full usage data from storage...');
        refreshData().then(() => {
            state.lastFullRefresh = Date.now();
            updateCurrentView();
        });
    } else {
        // Update UI with current activity
        updateLastUpdateTime();
        if (state.currentView === 'realtime' || state.currentView === 'monitoring') {
            updateCurrentView();
        }
    }
});`;
    
    // Find and replace the onUsageUpdate handler
    const onUsageUpdateRegex = /window\.electronAPI\.onUsageUpdate\s*\(\s*\(\s*data\s*\)\s*=>\s*{[\s\S]*?\n}\s*\);/;
    const onUsageUpdateMatch = content.match(onUsageUpdateRegex);
    
    if (onUsageUpdateMatch) {
        content = content.replace(onUsageUpdateRegex, newOnUsageUpdateHandler);
        console.log('  ✓ Replaced onUsageUpdate handler');
        modified = true;
    } else {
        console.log('  ⚠ Could not find onUsageUpdate handler to replace');
    }
    
    // Fix 3: Replace the refreshData function
    console.log('3. Replacing refreshData function...');
    
    const newRefreshDataFunction = `async function refreshData() {
    try {
        // Get the full accumulated data from the backend
        const data = await window.electronAPI.getUsageData();
        console.log('Loaded full usage data:', data);
        
        // Ensure we have a valid data structure
        if (!data || typeof data !== 'object') {
            console.warn('Invalid or empty usage data received, initializing defaults');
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
            // Use the full data from backend (with accumulated totals)
            state.usageData = data;
            
            // Ensure required structures exist
            if (!state.usageData.applications) {
                state.usageData.applications = {};
            }
            if (!state.usageData.plugins) {
                state.usageData.plugins = {};
            }
            if (!state.usageData.costs) {
                state.usageData.costs = { applications: {} };
            }
            if (!state.usageData.metadata) {
                state.usageData.metadata = {
                    firstRun: new Date().toISOString(),
                    lastSaved: new Date().toISOString(),
                    version: '2.0.0'
                };
            }
        }
        
        // Mark currently active items based on real-time data
        state.realtimeProcesses.forEach((process, key) => {
            if (key.startsWith('app-') && process.type === 'application') {
                const appName = process.name;
                if (state.usageData.applications[appName]) {
                    state.usageData.applications[appName].currentlyActive = true;
                }
            }
        });
        
        state.lastUpdate = new Date();
        updateLastUpdateTime();
        
        // Log summary with actual accumulated data
        const appCount = Object.keys(state.usageData.applications).length;
        const pluginCount = countPlugins(state.usageData.plugins);
        let totalUsage = 0;
        
        Object.values(state.usageData.applications).forEach(app => {
            totalUsage += app.totalUsage || 0;
        });
        
        console.log(\`Data loaded: \${appCount} applications, \${pluginCount} plugins, \${Math.round(totalUsage / 60)} total hours\`);
        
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
    
    // Find and replace the refreshData function
    const refreshDataRegex = /async function refreshData\(\)\s*{[\s\S]*?^}/m;
    const refreshDataMatch = content.match(refreshDataRegex);
    
    if (refreshDataMatch) {
        // Need to find the complete function including nested braces
        let startIndex = content.indexOf('async function refreshData()');
        if (startIndex !== -1) {
            let braceCount = 0;
            let inFunction = false;
            let endIndex = startIndex;
            
            for (let i = startIndex; i < content.length; i++) {
                if (content[i] === '{') {
                    braceCount++;
                    inFunction = true;
                } else if (content[i] === '}') {
                    braceCount--;
                    if (inFunction && braceCount === 0) {
                        endIndex = i + 1;
                        break;
                    }
                }
            }
            
            if (endIndex > startIndex) {
                const originalFunction = content.substring(startIndex, endIndex);
                content = content.replace(originalFunction, newRefreshDataFunction);
                console.log('  ✓ Replaced refreshData function');
                modified = true;
            }
        }
    } else {
        console.log('  ⚠ Could not find refreshData function to replace');
    }
    
    // Write the updated content if modifications were made
    if (modified) {
        // Create a backup first
        const backupPath = RENDERER_PATH + '.backup.' + Date.now();
        fs.writeFileSync(backupPath, readRendererFile(), 'utf8');
        console.log(`\n✓ Created backup at: ${backupPath}`);
        
        // Write the updated content
        writeRendererFile(content);
        console.log('\n✅ All fixes applied successfully!');
        console.log('\nThe following changes were made:');
        console.log('  1. Added lastFullRefresh to state object');
        console.log('  2. Updated onUsageUpdate handler to properly accumulate usage data');
        console.log('  3. Updated refreshData function to load accumulated totals');
        console.log('\nYour renderer.js has been updated. A backup was created just in case.');
    } else {
        console.log('\n⚠ No modifications were needed or some fixes could not be applied.');
        console.log('Please check the output above for any warnings.');
    }
}

// Run the fixes
console.log('Software Usage Monitor - Renderer.js Fix Script');
console.log('==============================================\n');

// Check if renderer.js exists
if (!fs.existsSync(RENDERER_PATH)) {
    console.error(`Error: renderer.js not found at ${RENDERER_PATH}`);
    console.error('Please make sure you run this script from the project root directory.');
    process.exit(1);
}

// Apply the fixes
applyFixes();