// diagnose-processes.js - Diagnose why processes aren't being detected
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

const colors = {
    green: '\x1b[32m',
    red: '\x1b[31m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    cyan: '\x1b[36m',
    reset: '\x1b[0m'
};

async function diagnoseProcesses() {
    console.log(`${colors.blue}🔍 Diagnosing Process Detection${colors.reset}\n`);
    
    console.log(`${colors.yellow}1. Getting all running processes...${colors.reset}`);
    
    try {
        // Get ALL processes with PowerShell
        const psCmd = `powershell -Command "Get-Process | Select-Object ProcessName, Id, MainWindowTitle | ConvertTo-Json -Compress"`;
        
        const { stdout } = await execPromise(psCmd, { 
            maxBuffer: 1024 * 1024 * 10,
            windowsHide: true 
        });
        
        let allProcesses = JSON.parse(stdout);
        if (!Array.isArray(allProcesses)) {
            allProcesses = [allProcesses];
        }
        
        console.log(`Total processes found: ${colors.green}${allProcesses.length}${colors.reset}\n`);
        
        // Target applications to look for
        const targetApps = {
            'Adobe': ['acrobat', 'photoshop', 'illustrator', 'after', 'premiere', 'adobe', 'bridge', 'media encoder'],
            '3D Software': ['cinema', 'c4d', 'maya', 'blender', '3ds', 'rhino', 'houdini', 'zbrush'],
            'Video': ['resolve', 'davinci', 'nuke'],
            'Development': ['code', 'vscode', 'devenv', 'visual studio', 'webstorm', 'idea'],
            'Game Engines': ['unity', 'unreal'],
            'Browsers': ['chrome', 'firefox', 'edge', 'msedge'],
            'Communication': ['slack', 'teams', 'outlook'],
            'Office': ['word', 'excel', 'powerpoint', 'winword', 'powerpnt']
        };
        
        console.log(`${colors.yellow}2. Looking for specific applications...${colors.reset}\n`);
        
        const foundApps = {};
        
        // Check each process
        allProcesses.forEach(process => {
            const processName = (process.ProcessName || '').toLowerCase();
            const windowTitle = (process.MainWindowTitle || '').toLowerCase();
            
            // Check against each category
            for (const [category, keywords] of Object.entries(targetApps)) {
                for (const keyword of keywords) {
                    if (processName.includes(keyword) || windowTitle.includes(keyword)) {
                        if (!foundApps[category]) {
                            foundApps[category] = [];
                        }
                        
                        foundApps[category].push({
                            name: process.ProcessName,
                            pid: process.Id,
                            window: process.MainWindowTitle || 'No window',
                            matchedKeyword: keyword
                        });
                        break;
                    }
                }
            }
        });
        
        // Display results
        if (Object.keys(foundApps).length > 0) {
            console.log(`${colors.green}✓ Found the following applications:${colors.reset}\n`);
            
            for (const [category, apps] of Object.entries(foundApps)) {
                console.log(`${colors.cyan}${category}:${colors.reset}`);
                
                // Remove duplicates
                const uniqueApps = apps.filter((app, index, self) =>
                    index === self.findIndex((a) => a.name === app.name)
                );
                
                uniqueApps.forEach(app => {
                    console.log(`  ${colors.green}✓${colors.reset} ${app.name}`);
                    console.log(`    PID: ${app.pid}`);
                    console.log(`    Window: ${app.window}`);
                    console.log(`    Matched: "${app.matchedKeyword}"`);
                    console.log('');
                });
            }
        } else {
            console.log(`${colors.red}✗ No target applications found running${colors.reset}\n`);
        }
        
        // Show sample of all processes
        console.log(`${colors.yellow}3. Sample of all processes (first 20 with windows):${colors.reset}\n`);
        
        const processesWithWindows = allProcesses.filter(p => p.MainWindowTitle);
        processesWithWindows.slice(0, 20).forEach(p => {
            console.log(`  • ${p.ProcessName} - "${p.MainWindowTitle}"`);
        });
        
        if (processesWithWindows.length === 0) {
            console.log(`  ${colors.red}No processes with windows found${colors.reset}`);
        }
        
        // Check specific Adobe processes
        console.log(`\n${colors.yellow}4. Checking specifically for Adobe processes...${colors.reset}\n`);
        
        const adobeCmd = `powershell -Command "Get-Process -Name '*adobe*','*acro*','*photo*','*illus*','*after*','*premiere*' -ErrorAction SilentlyContinue | Select-Object ProcessName, Id, Path | ConvertTo-Json -Compress"`;
        
        try {
            const { stdout: adobeOutput } = await execPromise(adobeCmd, { 
                maxBuffer: 1024 * 1024 * 10,
                windowsHide: true 
            });
            
            if (adobeOutput.trim()) {
                let adobeProcesses = JSON.parse(adobeOutput);
                if (!Array.isArray(adobeProcesses)) {
                    adobeProcesses = [adobeProcesses];
                }
                
                console.log(`${colors.green}Found ${adobeProcesses.length} Adobe-related processes:${colors.reset}`);
                adobeProcesses.forEach(p => {
                    console.log(`  • ${p.ProcessName} (PID: ${p.Id})`);
                    if (p.Path) {
                        console.log(`    Path: ${p.Path}`);
                    }
                });
            } else {
                console.log(`${colors.yellow}No Adobe processes found${colors.reset}`);
            }
        } catch (e) {
            console.log(`${colors.yellow}No Adobe processes found${colors.reset}`);
        }
        
        // Recommendations
        console.log(`\n${colors.blue}5. Recommendations:${colors.reset}\n`);
        
        if (Object.keys(foundApps).length === 0) {
            console.log(`• No target applications are currently running`);
            console.log(`• Start one of these applications and run the monitoring again:`);
            console.log(`  - Adobe products (Photoshop, Illustrator, etc.)`);
            console.log(`  - Visual Studio Code`);
            console.log(`  - Chrome or Firefox`);
            console.log(`  - Any 3D software`);
        } else {
            console.log(`• Found ${Object.values(foundApps).flat().length} matching processes`);
            console.log(`• These should be detected by the monitoring service`);
            console.log(`• If they're not showing up in your app:`);
            console.log(`  1. Run: ${colors.green}node fix-process-matching.js${colors.reset}`);
            console.log(`  2. Restart your application`);
            console.log(`  3. Check the debug console for detection logs`);
        }
        
        // Debug info
        console.log(`\n${colors.blue}6. Debug Information:${colors.reset}\n`);
        console.log(`• Working directory: ${process.cwd()}`);
        console.log(`• Node version: ${process.version}`);
        console.log(`• Platform: ${process.platform}`);
        console.log(`• Architecture: ${process.arch}`);
        
    } catch (error) {
        console.error(`${colors.red}Error during diagnosis:${colors.reset}`, error);
    }
}

// Run diagnosis
diagnoseProcesses().catch(console.error);