const fs = require('fs');
const path = require('path');

console.log('🔧 Fixing enterprise-server.js syntax error...\n');

const filePath = path.join(__dirname, 'src', 'main', 'enterprise-server.js');

try {
    // Read the file
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Fix the specific syntax error
    // The error is: const client = this.getClientDetails(clientId) {
    // It should be just: getClientDetails(clientId) {
    
    content = content.replace(
        'const client = this.getClientDetails(clientId) {',
        'getClientDetails(clientId) {'
    );
    
    // Also check if there's a similar issue in the route handler around line 72
    // Look for the route that calls getClientDetails
    const routePattern = /app\.get\s*\(\s*['"]\/api\/clients\/:clientId['"]\s*,[\s\S]*?\{[\s\S]*?const\s+client\s*=\s*this\.getClientDetails\s*\(\s*clientId\s*\)\s*{/;
    
    if (content.includes('const client = this.getClientDetails(clientId) {')) {
        // Still has the error, let's fix it more thoroughly
        console.log('Found syntax error, fixing...');
        
        // Find the route handler and fix it
        const lines = content.split('\n');
        for (let i = 0; i < lines.length; i++) {
            if (lines[i].includes('const client = this.getClientDetails(clientId) {')) {
                // This line has the error - it should be calling the method, not defining it
                lines[i] = '        const client = this.getClientDetails(clientId);';
                console.log(`Fixed line ${i + 1}`);
            }
        }
        content = lines.join('\n');
    }
    
    // Let's also make sure the getClientDetails method is properly defined
    // It should be a method in the class, not inside another method
    
    // Find if getClientDetails is properly defined as a class method
    if (!content.includes('\n    getClientDetails(clientId) {') && !content.includes('\n  getClientDetails(clientId) {')) {
        console.log('getClientDetails method not found as class method, checking structure...');
        
        // Find where it should be (after other methods, before the closing brace of the class)
        const classEnd = content.lastIndexOf('\n}');
        if (classEnd !== -1) {
            // Insert the method before the class closing brace
            const methodCode = `
    getClientDetails(clientId) {
        const client = this.clientData.get(clientId);
        if (!client) return null;
        
        // Always include history, even if empty
        const history = this.clientHistory.get(clientId) || [];
        
        console.log(\`Getting details for client \${clientId}, history entries: \${history.length}\`);
        
        return {
            client: {
                ...client,
                is_online: this.isClientOnline(client.last_seen)
            },
            latestUsage: client.latest_usage,
            history: history // Ensure history is always included
        };
    }
`;
            content = content.substring(0, classEnd) + methodCode + content.substring(classEnd);
            console.log('Added getClientDetails method to class');
        }
    }
    
    // Write the fixed content back
    fs.writeFileSync(filePath, content);
    console.log('✅ Fixed enterprise-server.js\n');
    
    // Verify the fix by checking for the error pattern
    const verifyContent = fs.readFileSync(filePath, 'utf8');
    if (verifyContent.includes('const client = this.getClientDetails(clientId) {')) {
        console.log('⚠️  Warning: The syntax error pattern still exists. Manual fix may be needed.');
    } else {
        console.log('✅ Syntax error has been resolved!');
    }
    
} catch (error) {
    console.error('❌ Error fixing file:', error.message);
    console.log('\n💡 Manual fix instructions:');
    console.log('1. Open src/main/enterprise-server.js');
    console.log('2. Find the line with: const client = this.getClientDetails(clientId) {');
    console.log('3. Change it to: const client = this.getClientDetails(clientId);');
    console.log('4. Make sure getClientDetails is defined as a separate method in the class');
}