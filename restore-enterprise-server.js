const fs = require('fs');
const path = require('path');

console.log('🔧 Restoring and fixing enterprise-server.js...\n');

const filePath = path.join(__dirname, 'src', 'main', 'enterprise-server.js');
const backupPath = filePath + '.backup';

try {
    // First, restore from backup
    if (fs.existsSync(backupPath)) {
        console.log('📦 Restoring from backup...');
        const backupContent = fs.readFileSync(backupPath, 'utf8');
        fs.writeFileSync(filePath, backupContent);
        console.log('✅ Restored from backup');
    } else {
        console.log('⚠️  No backup found, working with current file');
    }
    
    // Now read the file and apply the correct fix
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Only fix the getClientDetails method to ensure history is included
    // Find the existing getClientDetails method and update it
    const methodStart = content.indexOf('getClientDetails(clientId) {');
    
    if (methodStart !== -1) {
        // Find the end of this method
        let braceCount = 0;
        let methodEnd = methodStart;
        let foundStart = false;
        
        for (let i = methodStart; i < content.length; i++) {
            if (content[i] === '{') {
                braceCount++;
                foundStart = true;
            } else if (content[i] === '}' && foundStart) {
                braceCount--;
                if (braceCount === 0) {
                    methodEnd = i + 1;
                    break;
                }
            }
        }
        
        // Check if this is the actual method definition (not inside a route)
        // by checking if it's preceded by proper indentation and not by 'const client ='
        const lineStart = content.lastIndexOf('\n', methodStart) + 1;
        const precedingText = content.substring(lineStart, methodStart).trim();
        
        // If this is the proper method definition (not inside a route handler)
        if (!precedingText.includes('const') && !precedingText.includes('=')) {
            console.log('  ✓ Found getClientDetails method at position', methodStart);
            
            // Replace just the return statement to ensure history is included
            const methodContent = content.substring(methodStart, methodEnd);
            
            // Look for the return statement
            const returnMatch = methodContent.match(/return\s*{[\s\S]*?};/);
            if (returnMatch) {
                const newReturn = `return {
        client: {
            ...client,
            is_online: this.isClientOnline(client.last_seen)
        },
        latestUsage: client.latest_usage,
        history: this.clientHistory.get(clientId) || [] // Ensure history is always included
    };`;
                
                const updatedMethod = methodContent.replace(returnMatch[0], newReturn);
                content = content.substring(0, methodStart) + updatedMethod + content.substring(methodEnd);
                console.log('  ✓ Updated getClientDetails to include history');
            }
        }
    }
    
    // Write the fixed content
    fs.writeFileSync(filePath, content);
    console.log('\n✅ Successfully fixed enterprise-server.js');
    console.log('🎉 The file should now work correctly');
    
} catch (error) {
    console.error('❌ Error:', error.message);
    console.log('\n💡 Manual restoration instructions:');
    console.log('1. Copy the backup file:');
    console.log('   Windows: copy src\\main\\enterprise-server.js.backup src\\main\\enterprise-server.js');
    console.log('   Mac/Linux: cp src/main/enterprise-server.js.backup src/main/enterprise-server.js');
    console.log('\n2. Then manually update the getClientDetails method to include history in the return statement');
}