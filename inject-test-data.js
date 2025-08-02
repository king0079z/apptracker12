// inject-test-data.js - Inject test data to verify the app is working
const fs = require('fs').promises;
const path = require('path');
const os = require('os');

const colors = {
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    reset: '\x1b[0m'
};

async function injectTestData() {
    console.log(`${colors.blue}💉 Injecting Test Data${colors.reset}\n`);
    
    // Find the correct data path
    const appName = 'enterprise-software-monitor';
    let dataPath;
    
    if (process.platform === 'win32') {
        dataPath = path.join(os.homedir(), 'AppData', 'Roaming', appName);
    } else if (process.platform === 'darwin') {
        dataPath = path.join(os.homedir(), 'Library', 'Application Support', appName);
    } else {
        dataPath = path.join(os.homedir(), '.config', appName);
    }
    
    console.log(`Data path: ${dataPath}`);
    
    // Ensure directory exists
    await fs.mkdir(dataPath, { recursive: true });
    
    // Create test usage data
    const now = new Date();
    const testData = {
        applications: {
            'Adobe After Effects': {
                totalUsage: 245,
                lastUsed: new Date(now - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
                sessions: [
                    {
                        startTime: new Date(now - 3 * 60 * 60 * 1000).toISOString(),
                        endTime: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
                        duration: 60
                    }
                ]
            },
            'Adobe Photoshop': {
                totalUsage: 180,
                lastUsed: new Date(now - 24 * 60 * 60 * 1000).toISOString(), // 1 day ago
                sessions: [
                    {
                        startTime: new Date(now - 25 * 60 * 60 * 1000).toISOString(),
                        endTime: new Date(now - 24 * 60 * 60 * 1000).toISOString(),
                        duration: 60
                    }
                ]
            },
            'Visual Studio Code': {
                totalUsage: 420,
                lastUsed: now.toISOString(), // Just now
                sessions: [
                    {
                        startTime: new Date(now - 30 * 60 * 1000).toISOString(),
                        endTime: now.toISOString(),
                        duration: 30
                    }
                ]
            },
            'Cinema 4D': {
                totalUsage: 95,
                lastUsed: new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days ago
                sessions: []
            },
            'Blender': {
                totalUsage: 65,
                lastUsed: new Date(now - 40 * 24 * 60 * 60 * 1000).toISOString(), // 40 days ago (inactive)
                sessions: []
            }
        },
        plugins: {
            'Maxon': {
                'Trapcode': {
                    totalUsage: 120,
                    lastUsed: new Date(now - 3 * 60 * 60 * 1000).toISOString(),
                    sessions: [],
                    cost: 89
                },
                'Magic Bullet': {
                    totalUsage: 45,
                    lastUsed: new Date(now - 5 * 24 * 60 * 60 * 1000).toISOString(),
                    sessions: [],
                    cost: 89
                },
                'Redshift': {
                    'Core': {
                        totalUsage: 180,
                        lastUsed: new Date(now - 1 * 60 * 60 * 1000).toISOString(),
                        sessions: [],
                        cost: 45
                    },
                    'Shading': {
                        totalUsage: 150,
                        lastUsed: new Date(now - 1 * 60 * 60 * 1000).toISOString(),
                        sessions: [],
                        cost: 45
                    }
                }
            },
            'borisfx': {
                'Sapphire': {
                    totalUsage: 200,
                    lastUsed: new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString(),
                    sessions: [],
                    cost: 195
                },
                'Mocha Pro': {
                    totalUsage: 35,
                    lastUsed: new Date(now - 35 * 24 * 60 * 60 * 1000).toISOString(), // Inactive
                    sessions: [],
                    cost: 69
                }
            }
        },
        costs: {
            applications: {
                'Adobe After Effects': 55,
                'Adobe Photoshop': 35,
                'Visual Studio Code': 0,
                'Cinema 4D': 94,
                'Blender': 0
            }
        },
        metadata: {
            firstRun: new Date(now - 60 * 24 * 60 * 60 * 1000).toISOString(), // 60 days ago
            lastSaved: now.toISOString(),
            version: '2.0.0',
            isEnterprise: true,
            clientId: os.hostname()
        }
    };
    
    // Save usage data
    const usageDataPath = path.join(dataPath, 'usage-data.json');
    await fs.writeFile(usageDataPath, JSON.stringify(testData, null, 2));
    console.log(`${colors.green}✓${colors.reset} Created test usage data`);
    
    // Create settings
    const settings = {
        monitoringInterval: 60000,
        inactivityThreshold: 30,
        autoStart: true,
        minimizeToTray: true,
        notifications: {
            enabled: true,
            unusedSoftware: true,
            exportComplete: true
        },
        export: {
            defaultFormat: 'csv',
            includeInactive: true,
            includeMetadata: true
        }
    };
    
    const settingsPath = path.join(dataPath, 'settings.json');
    await fs.writeFile(settingsPath, JSON.stringify(settings, null, 2));
    console.log(`${colors.green}✓${colors.reset} Created settings`);
    
    // Create history data
    const history = [];
    for (let i = 0; i < 10; i++) {
        const timestamp = new Date(now - i * 60 * 60 * 1000); // Every hour
        history.push({
            timestamp: timestamp.toISOString(),
            applications: {
                'Visual Studio Code': {
                    totalUsage: 420 - (i * 10),
                    lastUsed: timestamp.toISOString(),
                    sessions: []
                }
            },
            plugins: {},
            system_info: {
                hostname: os.hostname(),
                platform: os.platform(),
                cpus: { cores: os.cpus().length, usage: Math.random() * 50 + 20 },
                memory: { 
                    total: Math.round(os.totalmem() / (1024 * 1024 * 1024)),
                    usagePercent: Math.random() * 30 + 40
                }
            }
        });
    }
    
    const historyPath = path.join(dataPath, 'usage-history.json');
    await fs.writeFile(historyPath, JSON.stringify(history, null, 2));
    console.log(`${colors.green}✓${colors.reset} Created history data`);
    
    console.log(`\n${colors.green}Test data injected successfully!${colors.reset}`);
    console.log(`\nData files created in: ${colors.yellow}${dataPath}${colors.reset}`);
    console.log(`\nNow restart your application and you should see:`);
    console.log(`- 5 applications (3 active, 1 low usage, 1 inactive)`);
    console.log(`- 6 plugins across 2 vendors`);
    console.log(`- Historical data for trends`);
    console.log(`\nThis will help verify that your UI is working correctly.`);
}

// Run injection
injectTestData().catch(console.error);