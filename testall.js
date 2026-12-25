'use strict';
const {execFileSync} = require('node:child_process');
const {readdirSync} = require('node:fs');
const path = require('node:path');
const {compilerPath} = require('./scripts/typescript-core.cjs');

execFileSync(process.execPath, [compilerPath(), '--project', path.join(__dirname, 'tsconfig.json')], {
  cwd: __dirname, stdio: 'inherit',
});
console.log('TypeScript checks passed.');

const dir = path.join(__dirname, 'tests');
const tests = readdirSync(dir).filter(name => name.endsWith('.test.js')).sort();
if (!tests.length) throw Error('No JavaScript tests found in tests/');
for (const file of tests) {
  execFileSync(process.execPath, [path.join(dir, file)], {cwd: __dirname, stdio: 'inherit'});
}
console.log('Passed ' + tests.length + ' JavaScript test files.');
