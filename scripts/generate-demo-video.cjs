// Reproducible original synthetic clips. Requires Python Pillow and ffmpeg.
const { root, compileCore } = require('./compile-core.cjs');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const dir = compileCore();
try {
  const { KARAOKE_DEMO_CATALOG } = require(path.join(dir, 'karaoke.fixtures.js'));
  const { demoPlaybackFor } = require(path.join(dir, 'karaoke-demo-media.js'));
  const videos = KARAOKE_DEMO_CATALOG.songs.filter(x => x.mediaKind === 'video').map(x => ({id:x.id,title:x.title,...demoPlaybackFor(x.id)}));
  const result = spawnSync('python', ['scripts/generate-demo-video.py'], {cwd:root,input:JSON.stringify(videos),encoding:'utf8',stdio:['pipe','inherit','inherit']});
  process.exitCode = result.status ?? 1;
} finally { fs.rmSync(dir,{recursive:true,force:true}); }
