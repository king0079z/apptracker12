// test-monitoring.js - Test if monitoring is working correctly
const { exec } = require('child_process');
const os = require('os');
const util = require('util');
const execPromise = util.promisify(exec);

const colors = {
    green: '\x1b[32m',
    red: '\x1b[31m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    reset: '\x1b[0m'
};

async function testMonitoring() {
    console.log(`${colors.blue}🔍 Testing Monitoring System${colors.reset}\n`);
    
    // Test 1: Check platform
    console.log(`${colors.yellow}1. Platform Information:${colors.reset}`);
    console.log(`   Platform: ${os.platform()}`);
    console.log(`   Architecture: ${os.arch()}`);
    console.log(`   Node Version: ${process.version}`);
    console.log(`   Hostname: ${os.hostname()}`);
    console.log(`   User: ${os.userInfo().username}\n`);
    
    // Test 2: Test process detection
    console.log(`${colors.yellow}2. Testing Process Detection:${colors.reset}`);
    
    try {
        let processes = [];
        
        if (os.platform() === 'win32') {
            // Test Windows process detection methods
            console.log('   Testing Windows detection methods...\n');
            
            // Test WMI
            try {
                console.log('   a) Testing WMI...');
                const { stdout } = await execPromise('wmic process get Name,ProcessId /format:list', { maxBuffer: 1024 * 1024 });
                const wmiProcesses = stdout.split('\n\n').filter(block => block.trim()).length;
                console.log(`      ${colors.green}✓${colors.reset} WMI working - Found ${wmiProcesses} processes`);
            } catch (e) {
                console.log(`      ${colors.red}✗${colors.reset} WMI failed: ${e.message}`);
            }
            
            // Test PowerShell
            try {
                console.log('\n   b) Testing PowerShell...');
                const { stdout } = await execPromise('powershell -Command "Get-Process | Select-Object -First 5 | ConvertTo-Json"');
                const psProcesses = JSON.parse(stdout);
                console.log(`      ${colors.green}✓${colors.reset} PowerShell working - Sample processes:`);
                if (Array.isArray(psProcesses)) {
                    psProcesses.forEach(p => {
                        console.log(`         - ${p.ProcessName || p.Name}`);
                    });
                }
            } catch (e) {
                console.log(`      ${colors.red}✗${colors.reset} PowerShell failed: ${e.message}`);
            }
            
            // Test tasklist
            try {
                console.log('\n   c) Testing tasklist...');
                const { stdout } = await execPromise('tasklist /fo csv | findstr /i "chrome firefox code"');
                const tasklistLines = stdout.split('\n').filter(line => line.trim()).length;
                console.log(`      ${colors.green}✓${colors.reset} Tasklist working - Found ${tasklistLines} matching processes`);
            } catch (e) {
                console.log(`      ${colors.red}✗${colors.reset} Tasklist failed: ${e.message}`);
            }
            
        } else if (os.platform() === 'darwin') {
            // Test macOS process detection
            console.log('   Testing macOS detection methods...\n');
            
            try {
                const { stdout } = await execPromise('ps aux | head -10');
                console.log(`      ${colors.green}✓${colors.reset} ps command working`);
            } catch (e) {
                console.log(`      ${colors.red}✗${colors.reset} ps command failed: ${e.message}`);
            }
        }
        
    } catch (error) {
        console.error(`${colors.red}Process detection test failed:${colors.reset}`, error);
    }
    
    // Test 3: Check for common applications
    console.log(`\n${colors.yellow}3. Checking for Common Applications:${colors.reset}`);
    
    const appsToCheck = [
        'chrome', 'firefox', 'code', 'vscode',
        'photoshop', 'illustrator', 'afterfx', 'premiere',
        'cinema', 'maya', 'blender', 'unity'
    ];
    
    try {
        if (os.platform() === 'win32') {
            for (const app of appsToCheck) {
                try {
                    const { stdout } = await execPromise(`tasklist /fi "IMAGENAME eq *${app}*" 2>nul | findstr /i "${app}"`);
                    if (stdout.trim()) {
                        console.log(`   ${colors.green}✓${colors.reset} Found: ${app}`);
                    }
                } catch (e) {
                    // App not found, skip
                }
            }
        }
    } catch (e) {
        console.log('   Could not check for applications');
    }
    
    // Test 4: Check monitoring data structure
    console.log(`\n${colors.yellow}4. Checking Data Structure:${colors.reset}`);
    
    try {
        const dataPath = require('path').join(os.homedir(), 'AppData', 'Roaming', 'enterprise-software-monitor', 'usage-data.json');
        const fs = require('fs');
        
        if (fs.existsSync(dataPath)) {
            const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
            console.log(`   ${colors.green}✓${colors.reset} Usage data file exists`);
            console.log(`   - Applications tracked: ${Object.keys(data.applications || {}).length}`);
            console.log(`   - Plugins tracked: ${countPlugins(data.plugins || {})}`);
            console.log(`   - Last saved: ${data.metadata?.lastSaved || 'Unknown'}`);
        } else {
            console.log(`   ${colors.yellow}!${colors.reset} No usage data file found yet`);
        }
    } catch (e) {
        console.log(`   ${colors.red}✗${colors.reset} Could not read usage data`);
    }
    
    console.log(`\n${colors.blue}Test complete!${colors.reset}`);
    console.log(`\nIf you're still having issues:`);
    console.log(`1. Make sure to run the comprehensive fix: ${colors.green}node comprehensive-monitoring-fix.js${colors.reset}`);
    console.log(`2. Restart the application after applying fixes`);
    console.log(`3. Run with debug mode: ${colors.green}npm run start:debug${colors.reset}`);
    console.log(`4. Check the debug log in your app data folder`);
}

function countPlugins(plugins) {
    let count = 0;
    Object.values(plugins).forEach(vendor => {
        Object.values(vendor).forEach(product => {
            if (product.totalUsage !== undefined) count++;
            else Object.values(product).forEach(sub => {
                if (sub.totalUsage !== undefined) count++;
            });
        });
    });
    return count;
}

// Run tests
testMonitoring().catch(console.error);