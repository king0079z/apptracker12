// debug-monitoring.js - Debug monitoring issues
const { app } = require('electron');
const path = require('path');
const fs = require('fs');

// Enable verbose logging
process.env.DEBUG_MONITORING = 'true';

// Create debug log file
const logPath = path.join(app.getPath('userData'), 'monitoring-debug.log');
const logStream = fs.createWriteStream(logPath, { flags: 'a' });

// Override console.log to also write to file
const originalLog = console.log;
console.log = function(...args) {
    const timestamp = new Date().toISOString();
    const message = `[${timestamp}] ${args.join(' ')}`;
    logStream.write(message + '\n');
    originalLog.apply(console, args);
};

console.log('=== MONITORING DEBUG SESSION STARTED ===');
console.log('Platform:', process.platform);
console.log('Node version:', process.version);
console.log('Electron version:', process.versions.electron);

module.exports = {
    logPath,
    isDebugMode: true
};