const {root,compileCore} = require('./compile-core.cjs');
const fs = require('node:fs');
const {spawnSync} = require('node:child_process');
const out = compileCore();
try {
  const result=spawnSync(process.execPath,['--test','tests/flow.test.cjs'],{cwd:root,stdio:'inherit',env:{...process.env,KARAOKE_TEST_DIR:out}});
  process.exitCode=result.status ?? 1;
} finally {fs.rmSync(out,{recursive:true,force:true});}
