'use strict';
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const git = (cwd, ...args) => execFileSync('git', args, {cwd, encoding: 'utf8'});
const refList = repo => git(repo, 'for-each-ref', '--format=%(objectname) %(refname)').trim();
const headAt = repo => git(repo, 'rev-parse', 'HEAD').trim();

function backup(destination) {
  if (git(root, 'rev-parse', '--is-shallow-repository').trim() === 'true') {
    throw Error('当前仓库的历史不完整，请在完整仓库中备份。');
  }
  if (git(root, 'status', '--porcelain').trim()) {
    console.warn('此备份只包含 Git 已记录的对象和引用。未提交的文件改动需要另存。');
  }
  fs.mkdirSync(destination, {recursive: true});
  const head = headAt(root);
  const refs = refList(root);
  const stamp = new Date().toISOString().replace(/[-:.]/g, '');
  const name = 'UKS-' + head.slice(0, 12) + '-' + stamp + '.bundle';
  const staging = fs.mkdtempSync(path.join(destination, '.uks-backup-'));
  try {
    const bundle = path.join(staging, name);
    git(root, 'bundle', 'create', bundle, '--all');
    const mirror = path.join(staging, 'restored.git');
    git(staging, 'clone', '--quiet', '--mirror', '--', bundle, mirror);
    git(mirror, 'fsck', '--full', '--no-dangling');
    if (headAt(mirror) !== head || refList(mirror) !== refs) {
      throw Error('备份期间的提交或引用有变化，请重试。');
    }
    const digest = createHash('sha256').update(fs.readFileSync(bundle)).digest('hex');
    const output = path.join(destination, name);
    fs.copyFileSync(bundle, output, fs.constants.COPYFILE_EXCL);
    console.log('Git backup verified by independent restore:', output);
    console.log('HEAD', head);
    console.log('SHA256', digest);
  } finally {
    fs.rmSync(staging, {recursive: true, force: true});
  }
}

try {
  if (process.argv.length !== 3) throw Error('Usage: node scripts/backup.cjs <backup-directory>');
  backup(path.resolve(process.argv[2]));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
