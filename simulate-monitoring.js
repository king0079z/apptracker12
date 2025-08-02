// simulate-monitoring.js - Simulate what the monitoring service does
const { exec } = require('child_process');
const util = require('util');
const fs = require('fs');
const path = require('path');
const os = require('os');
const execPromise = util.promisify(exec);

const colors = {
    green: '\x1b[32m',
    red: '\x1b[31m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    reset: '\x1b[0m'
};

// Simplified target applications map
const targetApplications = {
    'Acrobat.exe': 'Adobe Acrobat',
    'Acrobat': 'Adobe Acrobat',
    'Photoshop.exe': 'Adobe Photoshop',
    'Code.exe': 'Visual Studio Code',
    'chrome.exe': 'Google Chrome',
    'firefox.exe': 'Mozilla Firefox',
    'slack.exe': 'Slack',
    'OUTLOOK.EXE': 'Microsoft Outlook'
};

async function simulateMonitoring() {
    console.log(`${colors.blue}🔬 Simulating Monitoring Service${colors.reset}\n`);
    
    try {
        // Step 1: Get processes (like monitoring service does)
        console.log(`${colors.yellow}Step 1: Getting processes with PowerShell${colors.reset}`);
        
        const psCmd = `powershell -Command "Get-Process | Select-Object ProcessName, Id, CPU, WorkingSet, MainWindowTitle | ConvertTo-Json -Compress"`;
        
        const { stdout } = await execPromise(psCmd, { 
            maxBuffer: 1024 * 1024 * 10,
            windowsHide: true 
        });
        
        let processes = JSON.parse(stdout);
        if (!Array.isArray(processes)) {
            processes = [processes];
        }
        
        console.log(`Found ${colors.green}${processes.length}${colors.reset} total processes\n`);
        
        // Step 2: Filter and detect applications
        console.log(`${colors.yellow}Step 2: Detecting applications${colors.reset}`);
        
        const detectedApps = new Map();
        const checkedProcesses = [];
        
        processes.forEach(process => {
            const processName = process.ProcessName || '';
            const processNameLower = processName.toLowerCase();
            
            // Log processes we're checking (only those that might match)
            if (processNameLower.includes('adobe') || 
                processNameLower.includes('acro') ||
                processNameLower.includes('photo') ||
                processNameLower.includes('code') ||
                processNameLower.includes('chrome') ||
                processNameLower.includes('slack')) {
                
                checkedProcesses.push({
                    name: processName,
                    window: process.MainWindowTitle || 'No window'
                });
            }
            
            // Check against target applications
            for (const [targetProcess, appName] of Object.entries(targetApplications)) {
                const targetLower = targetProcess.toLowerCase();
                
                // Try exact match first
                if (processName === targetProcess || processName + '.exe' === targetProcess) {
                    console.log(`  ${colors.green}✓ Exact match:${colors.reset} ${processName} → ${appName}`);
                    detectedApps.set(appName, {
                        processName: processName,
                        pid: process.Id,
                        detected: true
                    });
                    break;
                }
                
                // Try case-insensitive match
                if (processNameLower === targetLower || 
                    processNameLower === targetLower.replace('.exe', '') ||
                    processNameLower + '.exe' === targetLower) {
                    console.log(`  ${colors.green}✓ Case-insensitive match:${colors.reset} ${processName} → ${appName}`);
                    detectedApps.set(appName, {
                        processName: processName,
                        pid: process.Id,
                        detected: true
                    });
                    break;
                }
                
                // Try partial match
                if (processNameLower.includes(targetLower.replace('.exe', ''))) {
                    console.log(`  ${colors.green}✓ Partial match:${colors.reset} ${processName} → ${appName}`);
                    detectedApps.set(appName, {
                        processName: processName,
                        pid: process.Id,
                        detected: true
                    });
                    break;
                }
            }
        });
        
        console.log(`\nProcesses checked: ${checkedProcesses.length}`);
        if (checkedProcesses.length > 0) {
            console.log(`${colors.magenta}Potentially matching processes:${colors.reset}`);
            checkedProcesses.forEach(p => {
                console.log(`  • ${p.name} - "${p.window}"`);
            });
        }
        
        console.log(`\n${colors.yellow}Step 3: Results${colors.reset}`);
        console.log(`Detected applications: ${colors.green}${detectedApps.size}${colors.reset}\n`);
        
        if (detectedApps.size > 0) {
            console.log(`${colors.green}✓ Applications detected:${colors.reset}`);
            detectedApps.forEach((data, appName) => {
                console.log(`  • ${appName} (Process: ${data.processName}, PID: ${data.pid})`);
            });
        } else {
            console.log(`${colors.red}✗ No applications detected${colors.reset}`);
        }
        
        // Step 4: Show what would be saved
        console.log(`\n${colors.yellow}Step 4: Data that would be saved${colors.reset}`);
        
        const dataStructure = {
            applications: {},
            plugins: {},
            timestamp: new Date().toISOString()
        };
        
        detectedApps.forEach((data, appName) => {
            dataStructure.applications[appName] = {
                totalUsage: 1,
                lastUsed: new Date().toISOString(),
                sessions: [{
                    startTime: new Date().toISOString(),
                    endTime: new Date().toISOString(),
                    duration: 1
                }]
            };
        });
        
        console.log(JSON.stringify(dataStructure, null, 2));
        
        // Step 5: Check current data file
        console.log(`\n${colors.yellow}Step 5: Checking existing data file${colors.reset}`);
        
        const appDataPath = path.join(
            os.homedir(), 
            'AppData', 
            'Roaming', 
            'enterprise-software-monitor',
            'usage-data.json'
        );
        
        if (fs.existsSync(appDataPath)) {
            const currentData = JSON.parse(fs.readFileSync(appDataPath, 'utf8'));
            console.log(`${colors.green}✓ Data file exists${colors.reset}`);
            console.log(`  Applications in file: ${Object.keys(currentData.applications || {}).length}`);
            console.log(`  Last saved: ${currentData.metadata?.lastSaved || 'Unknown'}`);
            
            if (Object.keys(currentData.applications || {}).length === 0) {
                console.log(`\n${colors.red}⚠️  Data file exists but has no applications!${colors.reset}`);
                console.log(`This suggests the monitoring service is running but not detecting apps.`);
            }
        } else {
            console.log(`${colors.yellow}⚠️  No data file found${colors.reset}`);
        }
        
        // Final recommendations
        console.log(`\n${colors.blue}Recommendations:${colors.reset}`);
        
        if (detectedApps.size === 0) {
            console.log(`\n1. ${colors.yellow}No applications were detected.${colors.reset} This could mean:`);
            console.log(`   • No target applications are running`);
            console.log(`   • Process names don't match expected patterns`);
            console.log(`   • PowerShell is returning unexpected data`);
            console.log(`\n2. Try starting one of these applications:`);
            console.log(`   • Adobe Acrobat`);
            console.log(`   • Visual Studio Code`);
            console.log(`   • Google Chrome`);
            console.log(`\n3. Then run this script again to see if it's detected.`);
        } else {
            console.log(`\n${colors.green}✓ Detection is working!${colors.reset} Found ${detectedApps.size} applications.`);
            console.log(`\nIf these aren't showing in your app:`);
            console.log(`1. The monitoring service might not be running`);
            console.log(`2. The data isn't being sent to the renderer`);
            console.log(`3. The renderer isn't updating the UI`);
            console.log(`\nTry:`);
            console.log(`• Running: ${colors.green}node fix-process-matching.js${colors.reset}`);
            console.log(`• Restarting the application`);
            console.log(`• Checking the console for errors`);
        }
        
    } catch (error) {
        console.error(`${colors.red}Error:${colors.reset}`, error);
    }
}

// Run simulation
simulateMonitoring().catch(console.error);