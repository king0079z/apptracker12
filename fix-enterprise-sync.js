// fix-enterprise-sync.js - Fix the enterprise sync URL error
const fs = require('fs').promises;
const path = require('path');

async function fixEnterpriseSync() {
    console.log('Fixing enterprise sync URL error in main.js...');
    
    const filePath = path.join('src', 'main', 'main.js');
    
    try {
        let content = await fs.readFile(filePath, 'utf8');
        
        // Find and replace the syncHistoryWithEnterprise function
        const syncFunctionFix = `// Sync history with enterprise server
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
    const fullUrl = \`\${serverUrl}/api/clients/\${systemInfo.hostname}/update-with-history\`;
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
      throw new Error(\`Server returned \${response.status}\`);
    }
    
    console.log('Successfully synced history with enterprise server');
  } catch (error) {
    console.error('Enterprise history sync error:', error);
  }
}`;

        // Replace the function
        const functionPattern = /\/\/ Sync history with enterprise server[\s\S]*?^}/gm;
        if (content.match(functionPattern)) {
            content = content.replace(functionPattern, syncFunctionFix);
        } else {
            // If exact pattern not found, try to find the function by name
            const altPattern = /async function syncHistoryWithEnterprise\(\)\s*{[\s\S]*?^}/gm;
            if (content.match(altPattern)) {
                content = content.replace(altPattern, syncFunctionFix.replace('// Sync history with enterprise server\n', ''));
            } else {
                console.log('Warning: Could not find syncHistoryWithEnterprise function, adding it manually');
                // Add the function before the initializeServices function
                const insertPoint = content.indexOf('async function initializeServices()');
                if (insertPoint !== -1) {
                    content = content.substring(0, insertPoint) + syncFunctionFix + '\n\n' + content.substring(insertPoint);
                }
            }
        }

        // Also update the state initialization to ensure enterpriseConfig has default values
        const stateInitFix = `// Add state object to manage enterprise configuration
const state = {
  enterpriseConfig: {
    serverUrl: process.env.ENTERPRISE_SERVER_URL || '',
    apiKey: process.env.ENTERPRISE_API_KEY || '',
    department: process.env.DEPARTMENT || 'Unknown',
    syncEnabled: false
  }
};`;

        // Replace the state object
        const statePattern = /\/\/ Add state object to manage enterprise configuration[\s\S]*?^};/gm;
        if (content.match(statePattern)) {
            content = content.replace(statePattern, stateInitFix);
        } else {
            // Try alternative pattern
            const altStatePattern = /const state = {[\s\S]*?^};/gm;
            if (content.match(altStatePattern)) {
                content = content.replace(altStatePattern, stateInitFix.replace('// Add state object to manage enterprise configuration\n', 'const state = {'));
            }
        }

        await fs.writeFile(filePath, content);
        console.log('✓ Enterprise sync URL error fixed!');
        console.log('\nTo enable enterprise sync, you need to:');
        console.log('1. Configure the enterprise server settings in the app');
        console.log('2. Or set environment variables:');
        console.log('   - ENTERPRISE_SERVER_URL=http://your-server:3443');
        console.log('   - ENTERPRISE_API_KEY=your-api-key');
        console.log('   - DEPARTMENT=your-department');
        
    } catch (error) {
        console.error('Error fixing file:', error);
    }
}

// Run the fix
fixEnterpriseSync();