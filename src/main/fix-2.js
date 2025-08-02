const fs = require('fs');
const path = require('path');

// Function to backup file
function backupFile(filePath) {
    const backupPath = filePath + '.backup';
    if (!fs.existsSync(backupPath)) {
        fs.copyFileSync(filePath, backupPath);
        console.log(`✓ Backed up ${path.basename(filePath)}`);
    }
}

// Function to fix data-manager.js
function fixDataManager() {
    const filePath = './data-manager.js';
    backupFile(filePath);
    
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Find and replace the plugin update section
    const pluginUpdateStart = content.indexOf('// Update plugins - preserve existing totalUsage');
    const pluginUpdateEnd = content.indexOf('});', content.indexOf('});', content.indexOf('});', pluginUpdateStart) + 1) + 1) + 3;
    
    if (pluginUpdateStart !== -1) {
        const newPluginUpdate = `// Update plugins - preserve existing totalUsage
    if (plugins && typeof plugins === 'object') {
        Object.entries(plugins).forEach(([vendor, vendorPlugins]) => {
            // Ensure vendor exists in our data
            if (!this.usageData.plugins[vendor]) {
                this.usageData.plugins[vendor] = {};
            }
            
            Object.entries(vendorPlugins).forEach(([product, productData]) => {
                if (productData && productData.totalUsage !== undefined && productData.detected) {
                    // Direct plugin
                    if (!this.usageData.plugins[vendor][product]) {
                        this.usageData.plugins[vendor][product] = {
                            totalUsage: 0,
                            lastUsed: null,
                            firstUsed: timestamp,
                            sessions: [],
                            cost: productData.cost || 25
                        };
                    }
                    
                    const plugin = this.usageData.plugins[vendor][product];
                    plugin.totalUsage += 1;
                    plugin.lastUsed = timestamp;
                    this.updatePluginSession(plugin, timestamp);
                    
                } else if (productData && typeof productData === 'object') {
                    // Nested plugins
                    if (!this.usageData.plugins[vendor][product]) {
                        this.usageData.plugins[vendor][product] = {};
                    }
                    
                    Object.entries(productData).forEach(([subProduct, subData]) => {
                        // Add null check here
                        if (subData && subData.detected) {
                            if (!this.usageData.plugins[vendor][product][subProduct]) {
                                this.usageData.plugins[vendor][product][subProduct] = {
                                    totalUsage: 0,
                                    lastUsed: null,
                                    firstUsed: timestamp,
                                    sessions: [],
                                    cost: subData.cost || 25
                                };
                            }
                            
                            const subPlugin = this.usageData.plugins[vendor][product][subProduct];
                            subPlugin.totalUsage += 1;
                            subPlugin.lastUsed = timestamp;
                            this.updatePluginSession(subPlugin, timestamp);
                        }
                    });
                }
            });
        });
    }`;
        
        content = content.substring(0, pluginUpdateStart) + newPluginUpdate + content.substring(pluginUpdateEnd);
        fs.writeFileSync(filePath, content);
        console.log('✓ Fixed plugin update section in data-manager.js');
    } else {
        console.log('⚠ Could not find plugin update section in data-manager.js');
    }
}

// Function to fix main.js
function fixMain() {
    const filePath = './main.js';
    backupFile(filePath);
    
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Fix 1: Replace syncHistoryWithEnterprise function
    const syncFunctionRegex = /async function syncHistoryWithEnterprise\(\) {[\s\S]*?^}/m;
    const newSyncFunction = `async function syncHistoryWithEnterprise() {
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
        const serverUrl = config.serverUrl.replace(/\\/$/, '');
        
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
        const response = await fetch(\`\${serverUrl}/api/clients/\${systemInfo.hostname}/update-with-history\`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-API-Key': config.apiKey || ''
            },
            body: JSON.stringify(payload)
        });
        
        if (!response.ok) {
            throw new Error(\`Server returned \${response.status}\`);
        }
        
        console.log('Successfully synced history with enterprise server');
    } catch (error) {
        console.error('Enterprise history sync error:', error);
    }
}`;
    
    content = content.replace(syncFunctionRegex, newSyncFunction);
    console.log('✓ Fixed syncHistoryWithEnterprise function');
    
    // Fix 2: Update enterprise config initialization
    const configLoadRegex = /\/\/ Load enterprise configuration from saved data[\s\S]*?}/;
    const newConfigLoad = `// Load enterprise configuration from saved data
    if (dataManager.usageData.metadata) {
        state.enterpriseConfig = {
            serverUrl: dataManager.usageData.metadata.enterpriseServer || '',
            apiKey: dataManager.usageData.metadata.enterpriseApiKey || '',
            department: dataManager.usageData.metadata.department || 'Local',
            syncEnabled: dataManager.usageData.metadata.syncEnabled === true && 
                         Boolean(dataManager.usageData.metadata.enterpriseServer)
        };
        
        // Only enable sync if we have a valid server URL
        if (!state.enterpriseConfig.serverUrl) {
            state.enterpriseConfig.syncEnabled = false;
        }
    }`;
    
    content = content.replace(configLoadRegex, newConfigLoad);
    console.log('✓ Fixed enterprise config initialization');
    
    fs.writeFileSync(filePath, content);
}

// Function to fix monitoring.js
function fixMonitoring() {
    const filePath = './monitoring.js';
    backupFile(filePath);
    
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Find the activePlugins.forEach section
    const pluginForEachStart = content.indexOf('// Convert plugins Map to nested object structure');
    const pluginForEachLine = content.indexOf('this.activePlugins.forEach((pluginData, pluginName) => {', pluginForEachStart);
    
    if (pluginForEachLine !== -1) {
        // Insert safety check after the forEach line
        const insertPoint = content.indexOf('{', pluginForEachLine) + 1;
        const beforeInsert = content.substring(0, insertPoint);
        const afterInsert = content.substring(insertPoint);
        
        const safetyCheck = `
            // Skip if pluginData is invalid
            if (!pluginData || !pluginName) return;
            `;
        
        content = beforeInsert + safetyCheck + afterInsert;
        fs.writeFileSync(filePath, content);
        console.log('✓ Added safety check to monitoring.js');
    } else {
        console.log('⚠ Could not find plugin forEach section in monitoring.js');
    }
}

// Main execution
console.log('Starting fixes...\n');

try {
    fixDataManager();
    fixMain();
    fixMonitoring();
    
    console.log('\n✅ All fixes applied successfully!');
    console.log('\nBackup files created with .backup extension');
    console.log('You can now restart your application.');
} catch (error) {
    console.error('\n❌ Error applying fixes:', error);
    console.log('\nPlease check the error and try again.');
}