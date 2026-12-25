'use strict';
// Check the exact index or commit, even when the working tree differs.
const { execFileSync } = require('node:child_process');
const { isDeepStrictEqual } = require('node:util');

function git(args, input) {
  return execFileSync('git', ['--no-replace-objects', ...args], { input, maxBuffer: 64 * 1024 * 1024 });
}

const sample = 'orig/ubo_hb_lidu.map';
const emptySupport = { currency: 'CNY', amountFen: 500, provider: '', jpegBase64: '' };
const source = /(?:\.(?:[cm]?js|[cm]?ts|css|html|go|mod|sum|json|md|txt|cmd|fgd|ya?ml|sh|ps1)|(?:^|\/)(?:LICENSE|NOTICE|\.gitignore|\.gitattributes|\.editorconfig|Makefile))$/i;
const privatePath = /(?:^|\/)(?:\.env(?:\..*)?|\.qa[^/]*|personal|public|release|distcache|builds|node_modules|tools|uks-backups|uks-(?:preferences|actions|resources)\.json|UKS\.html|credentials\.json|secrets?\.json)(?:\/|$)/i;
const secret = /gh[oprsu]_[a-z0-9]{24,}|github_pat_[a-z0-9_]{30,}|sk-[a-z0-9_-]{20,}|AKIA[A-Z0-9]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:api[_-]?key|access[_-]?token|password)["']?\s*[:=]\s*["'][^"'\s]{12,}["']|data:image\/[a-z0-9+.\-]+;base64,[a-z0-9+/]{100,}/i;
const personal = /\/(?:Users|home)\/[^/\s]+\/|[a-z]:[\\/]+Users[\\/]+[^\\/\s]+[\\/]+/i;

function checkBlob(name, bytes) {
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  if (text.includes('\0')) throw Error('binary data');
  if (secret.test(text) || personal.test(text)) throw Error('possible credential, embedded image or personal path');
  if (name === 'support.json' && !isDeepStrictEqual(JSON.parse(text), emptySupport))
    throw Error('payment configuration must stay empty');
  if (name === 'paths.ini' && !/^VHLT=\r?\nHalfLife=\r?\n?$/.test(text))
    throw Error('local paths must stay empty');
}

function main() {
  const args = process.argv.slice(2);
  if (args.length > 1) throw Error('Usage: node scripts/check-public.cjs [commit-or-tree]');
  const tree = git(args.length
    ? ['rev-parse', '--verify', '--end-of-options', args[0] + '^{tree}']
    : ['write-tree']).toString().trim();
  const entries = git(['ls-tree', '-rlz', '--full-tree', tree]).toString().split('\0').filter(Boolean);
  const files = new Map();
  for (const entry of entries) {
    const [meta, name] = entry.split('\t');
    const [mode, type, oid, size] = meta.split(/\s+/);
    if (type !== 'blob' || !['100644', '100755'].includes(mode) || /[\x00-\x1f\\]/.test(entry.slice(meta.length + 1)))
      throw Error('invalid path, link or submodule: ' + JSON.stringify(name));
    if (name !== sample && (name.startsWith('orig/') || (!['paths.ini', '.githooks/pre-commit'].includes(name) && !source.test(name)) ||
        privatePath.test(name) || (name !== 'support.json' && /(?:^|\/)support\.json$/i.test(name))))
      throw Error('non-public file: ' + name);
    if (Number(size) > 2 * 1024 * 1024) throw Error('oversized source file: ' + name);
    files.set(name, oid);
  }
  for (const required of ['support.json', sample]) {
    if (!files.has(required)) throw Error('missing public file: ' + required);
  }

  // Read raw blobs in batches. Do not invoke filters, checkouts or files from the tree.
  const rows = [...files];
  for (let i = 0; i < rows.length; i += 24) {
    const batch = rows.slice(i, i + 24);
    const data = git(['cat-file', '--batch'], batch.map(([, oid]) => oid + '\n').join(''));
    let start = 0;
    for (const [name, oid] of batch) {
      const end = data.indexOf(10, start);
      const [id, type, length] = data.toString('ascii', start, end).split(' ');
      const next = end + 1 + Number(length);
      if (id !== oid || type !== 'blob' || data[next] !== 10) throw Error('unreadable blob: ' + name);
      try { checkBlob(name, data.subarray(end + 1, next)); }
      catch { throw Error('review source content or public defaults: ' + name); }
      start = next + 1;
    }
  }
  console.log('Public source checks passed:', files.size, 'files, tree', tree);
}

try { main(); }
catch (error) {
  console.error('Public source check failed:', error.message);
  process.exitCode = 1;
}
