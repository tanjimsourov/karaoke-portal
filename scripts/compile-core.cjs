const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
function compileCore() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'karaoke-core-'));
  const local = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc');
  const args = ['--strict','--skipLibCheck','--target','ES2022','--module','commonjs','--outDir',temp,'src/app/karaoke/karaoke-flow.ts','src/app/karaoke/karaoke.fixtures.ts'];
  const p = fs.existsSync(local) ? spawnSync(process.execPath,[local,...args],{cwd:root,stdio:'inherit'}) : spawnSync('tsc',args,{cwd:root,stdio:'inherit',shell:process.platform==='win32'});
  if(p.status!==0) { fs.rmSync(temp,{recursive:true,force:true}); throw new Error('TypeScript compile failed: install dependencies with npm ci first.'); }
  return temp;
}
module.exports = {root,compileCore};
