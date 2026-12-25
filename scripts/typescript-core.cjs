'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {typedCore} = require('../web/modules.cjs');
const root = path.resolve(__dirname, '..');

function compilerPath() {
  try {
    return require.resolve('typescript/bin/tsc');
  } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
    throw Error('缺少 TypeScript 构建依赖。先在仓库根目录执行 npm ci。');
  }
}

function failOnErrors(ts, diagnostics) {
  const errors = diagnostics.filter(item => item.category === ts.DiagnosticCategory.Error);
  if (errors.length) {
    throw Error(ts.formatDiagnostics(errors, {
      getCanonicalFileName: name => name,
      getCurrentDirectory: () => root,
      getNewLine: () => '\n',
    }));
  }
}

function renderTypedCore() {
  compilerPath();
  const ts = require('typescript');
  const file = path.join(root, 'tsconfig.json');
  const config = ts.readConfigFile(file, ts.sys.readFile);
  if (config.error) failOnErrors(ts, [config.error]);
  const {options, errors} = ts.convertCompilerOptionsFromJson(config.config.compilerOptions, root);
  failOnErrors(ts, errors);
  const modules = Object.entries(typedCore).map(([name, relative]) => {
    const fileName = path.join(root, relative);
    const source = fs.readFileSync(fileName, 'utf8');
    const parsed = ts.createSourceFile(fileName, source, options.target, true);
    // The editor still embeds one script. Type-only imports are erased;
    // runtime dependencies enter through a factory called by the adapter.
    function runtimeImport(node) {
      return (ts.isImportDeclaration(node) && !node.importClause?.isTypeOnly) ||
        (ts.isExportDeclaration(node) && !!node.moduleSpecifier && !node.isTypeOnly) ||
        ts.isImportEqualsDeclaration(node) ||
        (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) ||
        !!ts.forEachChild(node, child => runtimeImport(child) || undefined);
    }
    if (runtimeImport(parsed)) {
      throw Error('请由适配层传入运行时依赖 · ' + relative);
    }
    const result = ts.transpileModule(source, {fileName, compilerOptions: options, reportDiagnostics: true});
    failOnErrors(ts, result.diagnostics ?? []);
    return JSON.stringify(name) + ':((exports)=>{\n' + result.outputText + '\nreturn exports;\n})({})';
  });
  return 'const UKSTypedCore=Object.freeze({\n' + modules.join(',\n') + '\n});\n';
}

module.exports = {compilerPath, renderTypedCore};
