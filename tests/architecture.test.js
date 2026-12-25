'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const modules = require('../web/modules.cjs');

const root = path.resolve(__dirname, '..');
const registered = [
  ...modules.core,
  ...modules.workbenchPlugins,
  ...modules.editorStyles,
  ...modules.themeStyles,
  ...Object.values(modules.scripts),
  ...Object.values(modules.templates),
  ...Object.values(modules.typedCore),
  modules.three,
];
assert.equal(new Set(registered).size, registered.length, 'Duplicate web module');
for (const file of registered) {
  assert.ok(!path.isAbsolute(file) && !file.split('/').includes('..'), file);
  assert.ok(fs.lstatSync(path.join(root, file)).isFile(), file);
}
const folders = {
  'web/core': /\.js$/,
  'web/ui': /\.(?:js|html)$/,
  'web/bridge': /\.js$/,
  'web/styles': /\.css$/,
  'web/i18n': /\.js$/,
};
for (const [folder, extension] of Object.entries(folders)) {
  const expected = fs.readdirSync(path.join(root, folder))
    .filter(name => extension.test(name))
    .map(name => folder + '/' + name)
    .sort();
  assert.deepEqual(registered.filter(file => path.posix.dirname(file) === folder).sort(), expected, folder);
}

const typedFolder = 'web/core/typed';
const typedSources = fs.readdirSync(path.join(root, typedFolder), {recursive: true, withFileTypes: true})
  .filter(entry => entry.isFile() && entry.name.endsWith('.ts'))
  .map(entry => path.relative(root, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
  .sort();
assert.deepEqual(Object.values(modules.typedCore).sort(), typedSources, typedFolder);

// Keep I/O and rendering outside the core. Existing geometry tests can
// exercise this layer without loading a UI, host or network service.
const hostAccess = /\b(?:window|document)\s*(?:\?\.|\.)\s*(?:uksDesktop|UKSWebView|querySelector|createElement|getElementById)\b|\b(?:fetch|XMLHttpRequest)\s*\(/;
for (const file of modules.core) {
  assert.doesNotMatch(fs.readFileSync(path.join(root, file), 'utf8'), hostAccess, file);
}
assert.ok(modules.scripts.desktopBridge.startsWith('web/bridge/'));
console.log('PASS web registrations, asset locations and core boundary');
