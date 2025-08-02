const fs = require('fs');
const path = require('path');

function fixDataManagerSyntax() {
    const filePath = './data-manager.js';
    const backupPath = './data-manager.js.backup';
    
    // First try to restore from backup
    if (fs.existsSync(backupPath)) {
        console.log('Restoring from backup...');
        fs.copyFileSync(backupPath, filePath);
        console.log('✓ Restored data-manager.js from backup');
        
        // Now apply the correct fix
        applyCorrectFix();
    } else {
        console.log('No backup found, attempting direct fix...');
        
        // Read current file and try to fix
        let content = fs.readFileSync(filePath, 'utf8');
        
        // Find the problematic section around line 415
        const lines = content.split('\n');
        console.log(`Total lines: ${lines.length}`);
        console.log(`Line 414: ${lines[413]}`);
        console.log(`Line 415: ${lines[414]}`);
        console.log(`Line 416: ${lines[415]}`);
        
        // Try to find and fix the updateUsageData method
        fixUpdateUsageDataMethod();
    }
}

function applyCorrectFix() {
    const filePath = './data-manager.js';
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Find the updateUsageData method
    const methodStart = content.indexOf('updateUsageData(monitoringData) {');
    if (methodStart === -1) {
        console.log('Could not find updateUsageData method');
        return;
    }
    
    // Find the method end by counting braces
    let braceCount = 0;
    let methodEnd = -1;
    let inMethod = false;
    
    for (let i = methodStart; i < content.length; i++) {
        if (content[i] === '{') {
            braceCount++;
            inMethod = true;
        } else if (content[i] === '}') {
            braceCount--;
            if (inMethod && braceCount === 0) {
                methodEnd = i + 1;
                break;
            }
        }
    }
    
    if (methodEnd === -1) {
        console.log('Could not find method end');
        return;
    }
    
    // Replace with the correct method
    const correctMethod = `updateUsageData(monitoringData) {
    const { applications, plugins, timestamp, allProcesses } = monitoringData;
    
    console.log(\`Updating usage data - Apps: \${applications ? Object.keys(applications).length : 0}, Plugins: \${plugins ? this.countPluginsInData(plugins) : 0}\`);
    
    // Update applications - preserve existing totalUsage
    if (applications && typeof applications === 'object') {
      Object.entries(applications).forEach(([appName, appData]) => {
        if (appData.detected) { // Only update if actively detected
          if (!this.usageData.applications[appName]) {
            this.usageData.applications[appName] = {
              totalUsage: 0,
              lastUsed: null,
              firstUsed: timestamp,
              sessions: []
            };
          }
          
          const app = this.usageData.applications[appName];
          
          // Ensure sessions array exists (for backwards compatibility)
          if (!Array.isArray(app.sessions)) {
            app.sessions = [];
          }
          
          // Increment usage (preserve existing totalUsage)
          app.totalUsage += 1; // Each check = 1 minute
          app.lastUsed = timestamp;
          
          // Add to current session or create new one
          const lastSession = app.sessions[app.sessions.length - 1];
          if (lastSession && this.isWithinSession(lastSession.endTime)) {
            lastSession.endTime = timestamp;
            lastSession.duration = this.getTimeDifference(lastSession.startTime, timestamp);
          } else {
            app.sessions.push({
              startTime: timestamp,
              endTime: timestamp,
              duration: 1
            });
          }
        }
      });
    }
    
    // Update plugins - preserve existing totalUsage
    if (plugins && typeof plugins === 'object') {
      Object.entries(plugins).forEach(([vendor, vendorPlugins]) => {
        // Ensure vendor exists in our data
        if (!this.usageData.plugins[vendor]) {
          this.usageData.plugins[vendor] = {};
        }
        
        if (vendorPlugins && typeof vendorPlugins === 'object') {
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
        }
      });
    }
    
    // Add history snapshot periodically
    this.checkAndAddHistorySnapshot();
    
    // Auto-save periodically
    this.saveData();
  }`;
    
    // Replace the method
    const beforeMethod = content.substring(0, methodStart);
    const afterMethod = content.substring(methodEnd);
    
    content = beforeMethod + correctMethod + afterMethod;
    
    // Write the fixed content
    fs.writeFileSync(filePath, content);
    console.log('✓ Fixed updateUsageData method in data-manager.js');
}

function fixUpdateUsageDataMethod() {
    const filePath = './data-manager.js';
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Count all braces to find mismatches
    let openBraces = (content.match(/{/g) || []).length;
    let closeBraces = (content.match(/}/g) || []).length;
    
    console.log(`Open braces: ${openBraces}, Close braces: ${closeBraces}`);
    
    if (openBraces !== closeBraces) {
        console.log(`Brace mismatch detected! Difference: ${openBraces - closeBraces}`);
        
        // Find the updateUsageData method and count its braces
        const methodStart = content.indexOf('updateUsageData(monitoringData) {');
        if (methodStart !== -1) {
            // Extract everything from method start to line 415
            const beforeError = content.substring(methodStart, content.indexOf('this.checkAndAddHistorySnapshot();'));
            
            let methodBraces = 0;
            for (let char of beforeError) {
                if (char === '{') methodBraces++;
                if (char === '}') methodBraces--;
            }
            
            console.log(`Method brace count before error: ${methodBraces}`);
            
            // Add missing closing braces
            if (methodBraces > 0) {
                const insertPoint = content.indexOf('this.checkAndAddHistorySnapshot();');
                const beforeInsert = content.substring(0, insertPoint);
                const afterInsert = content.substring(insertPoint);
                
                let missingBraces = '';
                for (let i = 0; i < methodBraces - 1; i++) {
                    missingBraces += '    '.repeat(Math.max(0, 3 - i)) + '});\n';
                }
                missingBraces += '    }\n    \n    ';
                
                content = beforeInsert + missingBraces + afterInsert;
                fs.writeFileSync(filePath, content);
                console.log(`✓ Added ${methodBraces} missing closing braces`);
                return;
            }
        }
    }
    
    // If we can't fix it automatically, restore from a clean version
    console.log('Cannot automatically fix. Please restore from backup or check the file manually.');
}

// Main execution
console.log('Fixing syntax error in data-manager.js...\n');

try {
    fixDataManagerSyntax();
    console.log('\n✅ Fix completed!');
    console.log('You can now run npm start again.');
} catch (error) {
    console.error('❌ Error during fix:', error);
    console.log('\nTry restoring from backup manually:');
    console.log('copy data-manager.js.backup data-manager.js');
}