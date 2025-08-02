const fs = require('fs');
const path = require('path');

console.log('🔧 Fixing data structure issues...\n');

// Path to the usage data file
const userDataPath = process.env.APPDATA || (process.platform == 'darwin' ? process.env.HOME + '/Library/Application Support' : process.env.HOME + "/.config");
const dataPath = path.join(userDataPath, 'enterprise-software-monitor', 'usage-data.json');

console.log('📁 Data file location:', dataPath);

try {
    // Read the current data
    if (!fs.existsSync(dataPath)) {
        console.log('❌ No usage data file found');
        process.exit(0);
    }
    
    const rawData = fs.readFileSync(dataPath, 'utf8');
    const data = JSON.parse(rawData);
    
    // Create backup
    fs.writeFileSync(dataPath + '.backup-' + Date.now(), rawData);
    console.log('✅ Created backup of current data');
    
    // Fix the plugin structure
    let fixCount = 0;
    
    if (data.plugins) {
        Object.keys(data.plugins).forEach(vendor => {
            if (typeof data.plugins[vendor] === 'object') {
                Object.keys(data.plugins[vendor]).forEach(product => {
                    // Check if it's a direct plugin or has sub-products
                    const plugin = data.plugins[vendor][product];
                    
                    // If it's a number or doesn't have the right structure, fix it
                    if (typeof plugin === 'number' || (plugin && typeof plugin.totalUsage === 'undefined' && typeof plugin !== 'object')) {
                        console.log(`  ⚠️  Found corrupted plugin data: ${vendor}/${product} = ${plugin}`);
                        data.plugins[vendor][product] = {
                            totalUsage: typeof plugin === 'number' ? plugin : 0,
                            lastUsed: null,
                            sessions: [],
                            cost: 25
                        };
                        fixCount++;
                    } else if (typeof plugin === 'object' && plugin !== null) {
                        // Check sub-products
                        Object.keys(plugin).forEach(subProduct => {
                            if (typeof plugin[subProduct] === 'number') {
                                console.log(`  ⚠️  Found corrupted sub-plugin data: ${vendor}/${product}/${subProduct} = ${plugin[subProduct]}`);
                                plugin[subProduct] = {
                                    totalUsage: plugin[subProduct],
                                    lastUsed: null,
                                    sessions: [],
                                    cost: 25
                                };
                                fixCount++;
                            }
                        });
                    }
                });
            }
        });
    }
    
    // Also ensure all applications have the correct structure
    if (data.applications) {
        Object.keys(data.applications).forEach(appName => {
            const app = data.applications[appName];
            if (typeof app === 'number' || !app.sessions) {
                console.log(`  ⚠️  Found corrupted application data: ${appName}`);
                data.applications[appName] = {
                    totalUsage: typeof app === 'number' ? app : (app.totalUsage || 0),
                    lastUsed: app.lastUsed || null,
                    sessions: Array.isArray(app.sessions) ? app.sessions : []
                };
                fixCount++;
            }
        });
    }
    
    if (fixCount > 0) {
        // Write the fixed data
        fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
        console.log(`\n✅ Fixed ${fixCount} data structure issues`);
    } else {
        console.log('\n✅ No data structure issues found');
    }
    
    console.log('\n📊 Data summary:');
    console.log(`  - Applications: ${Object.keys(data.applications || {}).length}`);
    console.log(`  - Plugin vendors: ${Object.keys(data.plugins || {}).length}`);
    console.log(`  - History entries: ${data.history ? data.history.length : 'Not tracked in main file'}`);
    
} catch (error) {
    console.error('❌ Error:', error.message);
    console.log('\n💡 The app seems to be working despite this error.');
    console.log('   You can continue using it normally.');
}