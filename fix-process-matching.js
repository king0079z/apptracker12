// fix-process-matching.js - Fix process name matching issues
const fs = require('fs').promises;
const path = require('path');

const colors = {
    green: '\x1b[32m',
    red: '\x1b[31m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    reset: '\x1b[0m'
};

async function fixProcessMatching() {
    console.log(`${colors.blue}🔧 Fixing Process Matching Issues...${colors.reset}\n`);
    
    try {
        // Fix 1: Update monitoring.js with better process matching
        await fixMonitoringProcessMatching();
        
        // Fix 2: Focus on PowerShell since it's working
        await optimizeForPowerShell();
        
        // Fix 3: Add comprehensive application mappings
        await addComprehensiveAppMappings();
        
        console.log(`\n${colors.green}✅ Process matching fixes applied!${colors.reset}`);
        console.log(`${colors.yellow}⚠️  Please restart your application for changes to take effect.${colors.reset}`);
        
    } catch (error) {
        console.error(`${colors.red}❌ Error applying fixes:${colors.reset}`, error);
    }
}

async function fixMonitoringProcessMatching() {
    console.log(`${colors.yellow}1. Fixing process matching in monitoring service...${colors.reset}`);
    
    const monitoringPath = path.join('src', 'main', 'monitoring.js');
    let content = await fs.readFile(monitoringPath, 'utf8');
    
    // Update the target applications with more variations
    const expandedApplications = `    // Extended application list for better detection
    this.targetApplications = {
      // Adobe Creative Suite - Multiple variations
      'AfterFX.exe': 'Adobe After Effects',
      'Adobe After Effects.exe': 'Adobe After Effects',
      'AfterEffects.exe': 'Adobe After Effects',
      'After Effects.exe': 'Adobe After Effects',
      'AfterFX': 'Adobe After Effects',
      
      'Premiere Pro.exe': 'Adobe Premiere Pro',
      'Adobe Premiere Pro.exe': 'Adobe Premiere Pro',
      'PremierePro.exe': 'Adobe Premiere Pro',
      'Premiere.exe': 'Adobe Premiere Pro',
      
      'Photoshop.exe': 'Adobe Photoshop',
      'Adobe Photoshop.exe': 'Adobe Photoshop',
      'Photoshop': 'Adobe Photoshop',
      'PhotoshopElements.exe': 'Adobe Photoshop',
      
      'Illustrator.exe': 'Adobe Illustrator',
      'Adobe Illustrator.exe': 'Adobe Illustrator',
      'Illustrator': 'Adobe Illustrator',
      
      'InDesign.exe': 'Adobe InDesign',
      'Adobe InDesign.exe': 'Adobe InDesign',
      'InDesign': 'Adobe InDesign',
      
      'Acrobat.exe': 'Adobe Acrobat',
      'Acrobat': 'Adobe Acrobat',
      'AcroRd32.exe': 'Adobe Acrobat Reader',
      'AcroCEF.exe': 'Adobe Acrobat',
      
      'Bridge.exe': 'Adobe Bridge',
      'Adobe Bridge.exe': 'Adobe Bridge',
      
      'Media Encoder.exe': 'Adobe Media Encoder',
      'Adobe Media Encoder.exe': 'Adobe Media Encoder',
      'MediaEncoder.exe': 'Adobe Media Encoder',
      'AMECore.exe': 'Adobe Media Encoder',
      
      // 3D Software
      'Cinema 4D.exe': 'Cinema 4D',
      'CINEMA 4D.exe': 'Cinema 4D',
      'c4d.exe': 'Cinema 4D',
      'Cinema4D.exe': 'Cinema 4D',
      
      'Rhino.exe': 'Rhinoceros',
      'Rhino6.exe': 'Rhinoceros 6',
      'Rhino7.exe': 'Rhinoceros 7',
      'Rhino8.exe': 'Rhinoceros 8',
      'Rhinoceros.exe': 'Rhinoceros',
      
      '3dsmax.exe': '3ds Max',
      '3dsmax': 'Autodesk 3ds Max',
      '3ds Max.exe': 'Autodesk 3ds Max',
      
      'Maya.exe': 'Autodesk Maya',
      'maya.bin': 'Autodesk Maya',
      'maya.exe': 'Autodesk Maya',
      'maya': 'Autodesk Maya',
      
      'Blender.exe': 'Blender',
      'blender.exe': 'Blender',
      'blender': 'Blender',
      
      // Video/Compositing
      'Resolve.exe': 'DaVinci Resolve',
      'DaVinci Resolve.exe': 'DaVinci Resolve',
      'DaVinciResolve.exe': 'DaVinci Resolve',
      
      'Nuke.exe': 'Nuke',
      'Nuke12.2.exe': 'Nuke',
      'Nuke13.0.exe': 'Nuke',
      'Nuke14.0.exe': 'Nuke',
      'Nuke15.0.exe': 'Nuke',
      
      'Houdini.exe': 'Houdini',
      'houdinifx.exe': 'Houdini FX',
      'houdini.exe': 'Houdini',
      'hindie.exe': 'Houdini',
      
      // Audio Software
      'Ableton Live.exe': 'Ableton Live',
      'Live.exe': 'Ableton Live',
      'Ableton Live 11.exe': 'Ableton Live',
      'Ableton Live 12.exe': 'Ableton Live',
      
      'Pro Tools.exe': 'Pro Tools',
      'ProTools.exe': 'Pro Tools',
      
      'FL64.exe': 'FL Studio',
      'FL.exe': 'FL Studio',
      'FL Studio.exe': 'FL Studio',
      
      'Cubase.exe': 'Cubase',
      'Cubase12.exe': 'Cubase',
      'Cubase13.exe': 'Cubase',
      
      'Studio One.exe': 'Studio One',
      'Studio One 6.exe': 'Studio One',
      
      // Game Engines
      'Unity.exe': 'Unity Editor',
      'Unity Hub.exe': 'Unity Hub',
      'UnityHub.exe': 'Unity Hub',
      
      'UnrealEditor.exe': 'Unreal Engine 5',
      'UE4Editor.exe': 'Unreal Engine 4',
      'UE5Editor.exe': 'Unreal Engine 5',
      
      // Other Creative Apps
      'SubstancePainter.exe': 'Substance Painter',
      'Substance Painter.exe': 'Substance Painter',
      
      'SubstanceDesigner.exe': 'Substance Designer',
      'Substance Designer.exe': 'Substance Designer',
      
      'ZBrush.exe': 'ZBrush',
      'ZBrush64.exe': 'ZBrush',
      
      'CorelDRAW.exe': 'CorelDRAW',
      'CorelDRW.exe': 'CorelDRAW',
      
      'SketchUp.exe': 'SketchUp',
      'SketchUpPro.exe': 'SketchUp',
      
      'Figma.exe': 'Figma',
      
      'AutoCAD.exe': 'AutoCAD',
      'acad.exe': 'AutoCAD',
      
      // Development
      'Code.exe': 'Visual Studio Code',
      'Code': 'Visual Studio Code',
      'VSCode.exe': 'Visual Studio Code',
      
      'devenv.exe': 'Visual Studio',
      'devenv': 'Visual Studio',
      
      'webstorm64.exe': 'WebStorm',
      'webstorm.exe': 'WebStorm',
      
      'idea64.exe': 'IntelliJ IDEA',
      'idea.exe': 'IntelliJ IDEA',
      
      // Browsers
      'chrome.exe': 'Google Chrome',
      'chrome': 'Google Chrome',
      
      'firefox.exe': 'Mozilla Firefox',
      'firefox': 'Mozilla Firefox',
      
      'msedge.exe': 'Microsoft Edge',
      'MicrosoftEdge.exe': 'Microsoft Edge',
      
      // Communication
      'slack.exe': 'Slack',
      'Slack.exe': 'Slack',
      
      'Teams.exe': 'Microsoft Teams',
      'ms-teams.exe': 'Microsoft Teams',
      
      // Microsoft Office
      'OUTLOOK.EXE': 'Microsoft Outlook',
      'Outlook.exe': 'Microsoft Outlook',
      
      'WINWORD.EXE': 'Microsoft Word',
      'WINWORD': 'Microsoft Word',
      
      'EXCEL.EXE': 'Microsoft Excel',
      'EXCEL': 'Microsoft Excel',
      
      'POWERPNT.EXE': 'Microsoft PowerPoint',
      'POWERPNT': 'Microsoft PowerPoint'
    };`;
    
    // Replace the targetApplications definition
    const targetAppsPattern = /this\.targetApplications = {[\s\S]*?};/;
    content = content.replace(targetAppsPattern, expandedApplications);
    
    await fs.writeFile(monitoringPath, content);
    console.log(`${colors.green}✓ Updated application mappings${colors.reset}`);
}

async function optimizeForPowerShell() {
    console.log(`${colors.yellow}2. Optimizing for PowerShell detection...${colors.reset}`);
    
    const monitoringPath = path.join('src', 'main', 'monitoring.js');
    let content = await fs.readFile(monitoringPath, 'utf8');
    
    // Update Windows process detection to prioritize PowerShell
    const optimizedDetection = `  async getWindowsProcesses() {
    let processes = [];
    
    console.log('Starting Windows process detection (PowerShell priority)...');
    
    // PowerShell first since it's working on your system
    try {
      const psCmd = \`powershell -Command "Get-Process | Where-Object { $_.MainWindowTitle -ne '' -or $_.ProcessName -match 'Adobe|Acrobat|Photoshop|Illustrator|After|Premiere|Cinema|Maya|Blender|Unity|Resolve|code|chrome|firefox|slack|teams' } | Select-Object ProcessName, Id, CPU, WorkingSet, MainWindowTitle, Path | ConvertTo-Json -Compress"\`;
      
      console.log('Executing PowerShell command...');
      const { stdout } = await execPromise(psCmd, { 
        maxBuffer: 1024 * 1024 * 10,
        windowsHide: true 
      });
      
      let psProcesses;
      try {
        psProcesses = JSON.parse(stdout);
        if (!Array.isArray(psProcesses)) {
          psProcesses = [psProcesses];
        }
      } catch (parseError) {
        console.log('Failed to parse PowerShell output:', parseError.message);
        psProcesses = [];
      }
      
      processes = psProcesses.filter(p => p && p.ProcessName).map(p => {
        const name = p.ProcessName;
        console.log(\`Found process: \${name} (Window: \${p.MainWindowTitle || 'No window'})\`);
        
        return {
          name: name.endsWith('.exe') ? name : name + '.exe',
          pid: p.Id || 0,
          cpu: p.CPU || 0,
          memory: p.WorkingSet || 0,
          windowTitle: p.MainWindowTitle || '',
          path: p.Path || ''
        };
      });
      
      console.log(\`PowerShell found \${processes.length} processes\`);
      
      // Also check for processes without windows
      if (processes.length < 10) {
        console.log('Checking for background processes...');
        const bgCmd = \`powershell -Command "Get-Process -Name '*Adobe*','*Photoshop*','*Illustrator*','*After*','*Premiere*','*Acrobat*','*Cinema*','*Maya*','*Blender*','*Unity*','*code*' -ErrorAction SilentlyContinue | Select-Object ProcessName, Id | ConvertTo-Json -Compress"\`;
        
        try {
          const { stdout: bgOutput } = await execPromise(bgCmd, { 
            maxBuffer: 1024 * 1024 * 10,
            windowsHide: true 
          });
          
          let bgProcesses = JSON.parse(bgOutput);
          if (!Array.isArray(bgProcesses)) {
            bgProcesses = [bgProcesses];
          }
          
          bgProcesses.forEach(p => {
            if (p && p.ProcessName && !processes.find(existing => existing.name === p.ProcessName)) {
              console.log(\`Found background process: \${p.ProcessName}\`);
              processes.push({
                name: p.ProcessName.endsWith('.exe') ? p.ProcessName : p.ProcessName + '.exe',
                pid: p.Id || 0,
                cpu: 0,
                memory: 0,
                windowTitle: '',
                path: ''
              });
            }
          });
        } catch (bgError) {
          console.log('Background process check failed:', bgError.message);
        }
      }
      
    } catch (error) {
      console.error('PowerShell detection failed:', error.message);
      console.error('Full error:', error);
    }
    
    // If PowerShell fails, try tasklist as fallback
    if (processes.length === 0) {
      console.log('Falling back to tasklist...');
      try {
        const { stdout } = await execPromise('tasklist /fo csv', { maxBuffer: 1024 * 1024 * 10 });
        const lines = stdout.split('\\n').filter(line => line.trim());
        
        if (lines.length > 1) {
          const headers = lines[0].split('","').map(h => h.replace(/"/g, '').trim());
          const nameIndex = headers.findIndex(h => h.includes('Image Name'));
          const pidIndex = headers.findIndex(h => h.includes('PID'));
          
          lines.slice(1).forEach(line => {
            const parts = line.split('","').map(p => p.replace(/"/g, ''));
            if (parts.length > Math.max(nameIndex, pidIndex)) {
              const name = parts[nameIndex] || '';
              const pid = parts[pidIndex] || '0';
              
              if (name && name !== 'System Idle Process') {
                processes.push({
                  name: name.trim(),
                  pid: pid.trim(),
                  path: '',
                  memory: 0,
                  cpu: 0,
                  windowTitle: ''
                });
              }
            }
          });
        }
      } catch (tasklistError) {
        console.error('Tasklist also failed:', tasklistError.message);
      }
    }
    
    console.log(\`Total processes found: \${processes.length}\`);
    return processes;
  }`;
    
    // Replace the getWindowsProcesses method
    content = content.replace(
        /async getWindowsProcesses\(\) {[\s\S]*?^  }/gm,
        optimizedDetection
    );
    
    await fs.writeFile(monitoringPath, content);
    console.log(`${colors.green}✓ Optimized for PowerShell detection${colors.reset}`);
}

async function addComprehensiveAppMappings() {
    console.log(`${colors.yellow}3. Adding comprehensive app detection logic...${colors.reset}`);
    
    const monitoringPath = path.join('src', 'main', 'monitoring.js');
    let content = await fs.readFile(monitoringPath, 'utf8');
    
    // Add more flexible detection logic
    const betterDetection = `  detectActiveApplications(processes) {
    // Clear previous active applications
    this.activeApplications.clear();
    
    console.log(\`\\n=== Application Detection Starting ===\`);
    console.log(\`Checking \${processes.length} processes...\`);
    
    // For macOS, also check using different method
    if (process.platform === 'darwin') {
      this.detectMacApplications();
    }
    
    // Check each process against our target applications
    processes.forEach(process => {
      const processName = process.name || '';
      const processNameLower = processName.toLowerCase();
      const windowTitle = (process.windowTitle || '').toLowerCase();
      
      // Check against target applications with multiple strategies
      for (const [targetProcess, appName] of Object.entries(this.targetApplications)) {
        const targetLower = targetProcess.toLowerCase();
        
        // Strategy 1: Exact match
        if (processNameLower === targetLower) {
          console.log(\`✓ Exact match: \${processName} → \${appName}\`);
          this.addActiveApplication(appName, process);
          break;
        }
        
        // Strategy 2: Process contains target (without extension)
        const targetWithoutExt = targetLower.replace('.exe', '');
        const processWithoutExt = processNameLower.replace('.exe', '');
        
        if (processWithoutExt.includes(targetWithoutExt) || 
            targetWithoutExt.includes(processWithoutExt)) {
          console.log(\`✓ Partial match: \${processName} → \${appName}\`);
          this.addActiveApplication(appName, process);
          break;
        }
        
        // Strategy 3: Window title contains app name
        const appNameParts = appName.toLowerCase().split(' ');
        if (windowTitle && appNameParts.some(part => windowTitle.includes(part))) {
          console.log(\`✓ Window title match: \${processName} (\${process.windowTitle}) → \${appName}\`);
          this.addActiveApplication(appName, process);
          break;
        }
        
        // Strategy 4: Special cases for Adobe products
        if (processNameLower.includes('adobe') && appName.includes('Adobe')) {
          // Match Adobe products more flexibly
          if ((processNameLower.includes('after') && appName.includes('After')) ||
              (processNameLower.includes('photo') && appName.includes('Photo')) ||
              (processNameLower.includes('illus') && appName.includes('Illus')) ||
              (processNameLower.includes('prem') && appName.includes('Prem')) ||
              (processNameLower.includes('acro') && appName.includes('Acro'))) {
            console.log(\`✓ Adobe product match: \${processName} → \${appName}\`);
            this.addActiveApplication(appName, process);
            break;
          }
        }
      }
      
      // Also check for plugins running as separate processes
      this.detectStandalonePlugins(process);
    });
    
    console.log(\`=== Detection Complete ===\`);
    console.log(\`Active applications: \${this.activeApplications.size}\`);
    if (this.activeApplications.size > 0) {
      console.log('Applications found:', Array.from(this.activeApplications.keys()).join(', '));
    } else {
      console.log('No applications matched. Sample processes:');
      processes.slice(0, 10).forEach(p => {
        console.log(\`  - \${p.name} (Window: \${p.windowTitle || 'none'})\`);
      });
    }
  }
  
  addActiveApplication(appName, process) {
    // Don't add duplicates
    if (!this.activeApplications.has(appName)) {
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
  }`;
    
    // Replace detectActiveApplications method
    const detectPattern = /detectActiveApplications\(processes\) {[\s\S]*?^  }/gm;
    content = content.replace(detectPattern, betterDetection);
    
    await fs.writeFile(monitoringPath, content);
    console.log(`${colors.green}✓ Added comprehensive detection logic${colors.reset}`);
}

// Run fixes
fixProcessMatching().catch(console.error);