// Custom Test Runner utilizing jiti + node:test
const path = require('node:path');
const fs = require('node:fs');
const rootDir = path.resolve(__dirname, '..');
const jiti = require('jiti')(rootDir, {
    alias: {
        '@': rootDir,
        'server-only': path.resolve(__dirname, 'mock-server-only.js')
    }
});

const testFiles = [];

function collectTestFiles(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            collectTestFiles(fullPath);
        } else if (entry.isFile() && (entry.name.endsWith('.test.ts') || entry.name.endsWith('.test.js'))) {
            testFiles.push(fullPath);
        }
    }
}

const targetDir = process.argv[2] ? path.resolve(process.cwd(), process.argv[2]) : path.resolve(__dirname);
if (fs.existsSync(targetDir) && fs.statSync(targetDir).isFile()) {
    testFiles.push(targetDir);
} else {
    collectTestFiles(targetDir);
}

console.log(`\n======================================================`);
console.log(`Running ${testFiles.length} test suite(s)...`);
console.log(`======================================================\n`);

for (const file of testFiles) {
    const relative = path.relative(process.cwd(), file);
    console.log(`[SUITE] ${relative}`);
    try {
        jiti(file);
    } catch (err) {
        console.error(`Error loading test file ${file}:`, err);
        process.exitCode = 1;
    }
}
