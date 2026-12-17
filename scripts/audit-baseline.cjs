// Reproduce acceptance gaps against the unmodified second-delivery archive.
// Usage: node scripts/audit-baseline.cjs /path/to/extracted/original/KaraokePortal
const fs = require('node:fs'); const path = require('node:path');
const root=path.resolve(process.argv[2]||'.');
const {compileCore}=require(path.join(root,'scripts/compile-core.cjs'));const dir=compileCore();
try {
 const {KaraokeFlow}=require(path.join(dir,'karaoke-flow.js'));
 const {KARAOKE_DEMO_CATALOG}=require(path.join(dir,'karaoke.fixtures.js'));
 const f=new KaraokeFlow(KARAOKE_DEMO_CATALOG.songs);
 f.chooseMode('mp3');f.chooseTheme('neon');f.next();f.selectTrack('saturday-satellites');f.next();
 console.log('Cross-room pair selectable with no booking model:',f.chooseOutput('room-b'));
 f.next();f.requestRecording(true);f.setConsent(true);f.back();f.back();f.back();f.chooseTheme('sunset');
 console.log('Consent retained after changing background:',f.consent);
 f.next();f.next();f.next();console.log('Start without distinct preload readiness:',f.start());
 console.log('Session expiry API:',typeof f.expireIfNeeded);
 console.log('Recording entitlement gate:',typeof f.recordingEntitled);
 const text=(name)=>fs.readFileSync(path.join(root,'src/app/karaoke',name),'utf8');
 console.log('Header renders navigation:',text('karaoke-header.component.html').includes('navigation;'));
 console.log('Details renders favorite action:',text('karaoke-song-details.component.html').includes('favoriteToggled.emit'));
 console.log('Audience uses a native video in guided flow:',text('karaoke-flow.component.html').includes('<video '));
} finally {fs.rmSync(dir,{recursive:true,force:true});}
