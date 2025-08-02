const fs = require('fs');
const path = require('path');

function fixMainSyntaxError() {
    const filePath = './main.js';
    
    // Read the file
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Find the syncHistoryWithEnterprise function and fix it properly
    const syncFunctionStart = content.indexOf('async function syncHistoryWithEnterprise()');
    
    if (syncFunctionStart === -1) {
        console.log('Could not find syncHistoryWithEnterprise function');
        return;
    }
    
    // Find the end of the function by counting braces
    let braceCount = 0;
    let inFunction = false;
    let functionEnd = -1;
    
    for (let i = syncFunctionStart; i < content.length; i++) {
        if (content[i] === '{') {
            braceCount++;
            inFunction = true;
        } else if (content[i] === '}') {
            braceCount--;
            if (inFunction && braceCount === 0) {
                functionEnd = i + 1;
                break;
            }
        }
    }
    
    // Replace with the correct function
    const correctFunction = `async function syncHistoryWithEnterprise() {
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
    
    // Replace the function
    if (functionEnd !== -1) {
        content = content.substring(0, syncFunctionStart) + correctFunction + content.substring(functionEnd);
        
        // Write the fixed content
        fs.writeFileSync(filePath, content);
        console.log('✓ Fixed syntax error in main.js');
    } else {
        console.log('❌ Could not determine function boundaries');
        
        // Alternative fix: Find the specific error location and fix it
        const errorLine = 568;
        const lines = content.split('\n');
        
        // Check if there's a try without catch
        let tryLineIndex = -1;
        for (let i = errorLine - 50; i < errorLine && i >= 0; i++) {
            if (lines[i] && lines[i].includes('try {')) {
                tryLineIndex = i;
            }
        }
        
        if (tryLineIndex !== -1) {
            // Find the corresponding closing brace and add catch
            let braceCount = 0;
            let foundTry = false;
            for (let i = tryLineIndex; i < lines.length && i < errorLine + 10; i++) {
                const line = lines[i];
                for (let char of line) {
                    if (char === '{') {
                        braceCount++;
                        if (line.includes('try')) foundTry = true;
                    } else if (char === '}') {
                        braceCount--;
                        if (foundTry && braceCount === 0) {
                            // Add catch block after this line
                            lines.splice(i + 1, 0, '    } catch (error) {', '        console.error("Enterprise sync error:", error);', '    }');
                            content = lines.join('\n');
                            fs.writeFileSync(filePath, content);
                            console.log('✓ Added missing catch block');
                            return;
                        }
                    }
                }
            }
        }
    }
}

// Also restore from backup if needed
function restoreFromBackup() {
    const mainBackup = './main.js.backup';
    if (fs.existsSync(mainBackup)) {
        console.log('Found backup file. Restoring and applying correct fix...');
        
        // Restore from backup
        fs.copyFileSync(mainBackup, './main.js');
        
        // Now apply the correct fix
        let content = fs.readFileSync('./main.js', 'utf8');
        
        // Find and replace the syncHistoryWithEnterprise function correctly
        const startMarker = 'async function syncHistoryWithEnterprise() {';
        const startIndex = content.indexOf(startMarker);
        
        if (startIndex !== -1) {
            // Find the complete function
            let depth = 0;
            let endIndex = startIndex;
            let foundStart = false;
            
            for (let i = startIndex; i < content.length; i++) {
                if (content[i] === '{') {
                    depth++;
                    foundStart = true;
                } else if (content[i] === '}' && foundStart) {
                    depth--;
                    if (depth === 0) {
                        endIndex = i + 1;
                        break;
                    }
                }
            }
            
            const newFunction = `async function syncHistoryWithEnterprise() {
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
            
            content = content.substring(0, startIndex) + newFunction + content.substring(endIndex);
            fs.writeFileSync('./main.js', content);
            console.log('✓ Successfully applied correct fix to main.js');
        }
    }
}

// Execute fixes
console.log('Fixing syntax error in main.js...\n');

try {
    // Try to restore from backup first
    restoreFromBackup();
    
    // If no backup, try direct fix
    if (!fs.existsSync('./main.js.backup')) {
        fixMainSyntaxError();
    }
    
    console.log('\n✅ Fix completed!');
    console.log('You can now run npm start again.');
} catch (error) {
    console.error('❌ Error during fix:', error);
}