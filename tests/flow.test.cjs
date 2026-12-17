const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = name => require(path.join(process.env.KARAOKE_TEST_DIR, name + '.js'));
const { KARAOKE_CATEGORIES, KARAOKE_DEMO_CATALOG } = load('karaoke.fixtures');
const { KaraokeFlow, THEMES, SCREEN_PAIRS, DEMO_DURATION, DEMO_LYRICS } = load('karaoke-flow');
const {demoBooking}=load('karaoke-booking');
const songs = KARAOKE_DEMO_CATALOG.songs;
const audio = songs.filter(s => s.mediaKind === 'audio');
const video = songs.filter(s => s.mediaKind === 'video');
const flow = (booking = demoBooking()) => new KaraokeFlow(songs, () => '2026-12-14T00:00:00.000Z', booking);
function startReady(f) { const token=f.beginPreparation(); return token!==null && f.finishPreparation(token,true) && f.start(); }
function review(f, mode='mp3') { f.chooseMode(mode); if (mode==='mp3') {f.chooseTheme(THEMES[0].id); assert.ok(f.next());} assert.ok(f.selectTrack((mode==='mp3'?audio:video)[0].id)); assert.ok(f.next()); assert.ok(f.chooseOutput(SCREEN_PAIRS[0].id)); assert.ok(f.next()); assert.equal(f.step,'review'); }
test('categories match the sequential guide exactly', () => assert.deepEqual(KARAOKE_CATEGORIES.map(c=>c.id),['all','danish','top100','party','pop','rock','dance','nineties','eighties','seventies','duets','oldies','halloween','christmas']));
test('catalog keys and playlist references are valid', () => {assert.equal(new Set(songs.map(s=>s.id)).size,songs.length); for (const p of KARAOKE_DEMO_CATALOG.playlists) for(const id of p.songIds) assert.ok(songs.some(s=>s.id===id));});
test('all required categories have a selectable demo song', () => {for (const c of KARAOKE_CATEGORIES) {const f=flow(); f.chooseMode('mp3',c.id); const a=f.visibleSongs.length; f.chooseMode('video',c.id); assert.ok(a+f.visibleSongs.length>0,c.label);}});
test('MP3 requires theme before song; video bypasses theme', () => {const f=flow(); f.chooseMode('mp3'); assert.equal(f.step,'theme'); assert.equal(f.next(),false); assert.equal(f.selectTrack(audio[0].id),false); f.chooseTheme(THEMES[0].id); assert.equal(f.next(),true); assert.equal(f.step,'catalog'); f.chooseMode('video'); assert.equal(f.step,'catalog'); assert.equal(f.themeId,null); assert.ok(!f.steps.includes('theme'));});
test('mode, category, artist/title search and clear filters', () => {const f=flow(); f.chooseMode('mp3','all'); f.chooseTheme(THEMES[0].id); f.next(); assert.ok(f.visibleSongs.every(s=>s.mediaKind==='audio')); f.setQuery('  PAPER SATELLITES  '); assert.ok(f.visibleSongs.some(s=>s.id==='saturday-satellites')); f.selectTrack('saturday-satellites'); assert.equal(f.query,'  PAPER SATELLITES  '); f.setCategory('halloween'); assert.equal(f.visibleSongs.length,0); f.setCategory('all'); f.setQuery(''); assert.equal(f.visibleSongs.length,audio.length);});
test('Back and Continue retain theme, query, track and screen', () => {const f=flow(); review(f); f.setQuery('test'); f.back(); f.back(); assert.equal(f.step,'catalog'); assert.equal(f.query,'test'); assert.equal(f.trackId,audio[0].id); f.back(); assert.equal(f.themeId,THEMES[0].id); f.next(); f.next(); assert.equal(f.outputId,SCREEN_PAIRS[0].id);});
test('invalid track, mode, theme and screen cannot advance', () => {const f=flow(); f.chooseMode('mp3'); assert.equal(f.chooseTheme('bad'),false); f.chooseTheme(THEMES[0].id); f.next(); assert.equal(f.selectTrack(video[0].id),false); assert.equal(f.selectTrack('bad'),false); assert.equal(f.next(),false); f.selectTrack(audio[0].id); f.next(); assert.equal(f.chooseOutput('bad'),false); assert.equal(f.next(),false); assert.equal(f.start(),false);});
test('queue validates media, can reorder and remove; next uses queue order', () => {const f=flow(); f.chooseMode('mp3'); f.chooseTheme(THEMES[0].id); f.next(); f.selectTrack(audio[0].id); assert.ok(f.addToQueue(audio[1].id)); assert.ok(f.addToQueue(audio[2].id)); assert.equal(f.addToQueue(video[0].id),false); assert.equal(f.addToQueue(audio[1].id),false); f.moveQueue(1,-1); assert.deepEqual(f.queue,[audio[2].id,audio[1].id]); f.removeQueue(1); f.next(); f.chooseOutput(SCREEN_PAIRS[0].id); f.next(); assert.ok(startReady(f)); f.tick(5); assert.ok(f.nextSong()); assert.equal(f.trackId,audio[2].id); assert.equal(f.elapsed,0); assert.equal(f.nextSong(),false);});
test('recording defaults off and requires consent; switching off clears consent', () => {const f=flow(); review(f); assert.equal(f.recording,false); f.requestRecording(true); assert.equal(f.start(),false); f.setConsent(true); f.requestRecording(false); assert.equal(f.consent,false); f.requestRecording(true); assert.equal(f.start(),false); f.setConsent(true); assert.ok(startReady(f));});
test('single clock, seek, pause/resume, volume bounds and automatic end', () => {const f=flow(); review(f); assert.ok(startReady(f)); f.tick(4); assert.equal(f.elapsed,4); assert.equal(f.activeLyric,1); f.togglePlay(); f.tick(10); assert.equal(f.elapsed,4); f.seek(9); assert.equal(f.activeLyric,3); f.setVolume(999); assert.equal(f.volume,100); f.togglePlay(); f.tick(DEMO_DURATION); assert.equal(f.step,'home'); assert.equal(f.playing,false);});
test('consented performance creates metadata only, delete works, reset retains list', () => {const f=flow(); review(f); f.requestRecording(true); f.setConsent(true); assert.ok(startReady(f)); f.tick(5); f.stop(); assert.equal(f.records.length,1); const r=f.records[0]; assert.equal(r.duration,5); assert.equal(r.consent,true); assert.equal(r.demo,true); assert.equal(r.mediaAvailable,false); f.reset(); assert.equal(f.records.length,1); assert.ok(f.deleteRecord(r.id)); assert.equal(f.records.length,0);});
test('non-recorded performance does not create a record', () => {const f=flow(); review(f,'video'); assert.ok(startReady(f)); f.tick(5); f.stop(); assert.equal(f.records.length,0); assert.equal(f.step,'home');});
test('track-specific synthetic lyrics are not asserted to be licensed media', () => {assert.equal(DEMO_LYRICS.length,4); assert.equal(songs.filter(s=>s.previewUrl).length,0);});

// Regression checks for the second delivery. Expectations follow the client flow guide.
test('returning from Home to the same mode keeps draft search, category, track and queue', () => {
  const f=flow(); f.chooseMode('mp3','party',''); f.chooseTheme('city'); f.next();
  f.setQuery('Saturday'); f.setCategory('all'); f.selectTrack('saturday-satellites'); f.addToQueue(audio.find(s=>s.id!=='saturday-satellites').id);
  f.back(); f.back(); assert.equal(f.step,'home'); f.chooseMode('mp3','party',''); f.next();
  assert.equal(f.query,'Saturday'); assert.equal(f.category,'all'); assert.equal(f.trackId,'saturday-satellites'); assert.equal(f.queue.length,1);
});
test('a direct Sing action preselects the intended track only after mandatory MP3 theme', () => {
  const f=flow(); assert.ok(f.beginTrack('saturday-satellites')); assert.equal(f.step,'theme'); assert.equal(f.trackId,null);
  f.chooseTheme('sunset'); f.next(); assert.equal(f.trackId,'saturday-satellites'); assert.equal(f.canContinue,true);
  f.reset(); assert.ok(f.beginTrack(video[0].id)); assert.equal(f.step,'catalog'); assert.equal(f.trackId,video[0].id);
});
test('home recording opt-in is carried to review but never grants consent', () => {
  const f=flow({...demoBooking(), allowedOutputIds:['room-a','room-b']}); f.setRecordingPreference(true); review(f); assert.equal(f.recording,true); assert.equal(f.consent,false); assert.equal(f.start(),false);
  f.setConsent(true); f.back(); f.chooseOutput(SCREEN_PAIRS[1].id); f.next(); assert.equal(f.consent,false); assert.equal(f.start(),false);
});
test('guided title/artist search does not silently match lyrics-only terms', () => {
  const f=flow(); f.chooseMode('video'); f.setQuery('paper moon'); assert.equal(f.visibleSongs.length,0);
});
test('each typed track has an original timed demo cue sheet and video uses no selectable theme', () => {
  const f=flow(); review(f); assert.ok(f.lyricCues.length>=4); const first=f.lyricCues.map(c=>c.text);
  assert.equal(f.lyricCues[0].start,0); assert.equal(f.lyricCues.at(-1).end, f.duration);
  for(let i=1;i<f.lyricCues.length;i++)assert.equal(f.lyricCues[i].start,f.lyricCues[i-1].end);
  assert.ok(startReady(f)); f.seek(55); assert.equal(f.activeLyric,f.lyricCues.length-1); f.stop(); review(f,'video');
  assert.notDeepEqual(f.lyricCues.map(c=>c.text),first); assert.equal(f.theme,undefined);
});
test('one delayed timer tick preserves elapsed time across queued tracks and records separately', () => {
  const f=flow(); f.chooseMode('mp3'); f.chooseTheme('neon'); f.next(); f.selectTrack(audio[0].id); f.addToQueue(audio[1].id);
  f.next(); f.chooseOutput('room-a'); f.next(); f.requestRecording(true); f.setConsent(true); assert.ok(startReady(f)); f.tick(DEMO_DURATION+7);
  assert.equal(f.trackId,audio[1].id); assert.equal(f.elapsed,7); f.stop(); assert.deepEqual(f.records.map(r=>r.duration),[7,DEMO_DURATION]);
});
test('every catalog artwork path resolves to an included asset', () => {
  const fs=require('node:fs'); const base=path.resolve(__dirname,'../src');
  for(const item of [...songs,...KARAOKE_CATEGORIES])assert.ok(fs.existsSync(path.join(base,item.artworkUrl)),item.artworkUrl);
});

// Client acceptance red-team cases: preserve the previous tests and add adversarial gates.
test('room A booking excludes room B and vice versa; no public output is available', () => {
 const f=flow(); f.chooseMode('video'); f.selectTrack(video[0].id); f.next();
 assert.deepEqual(f.authorizedOutputs.map(x=>x.id),['room-a']); assert.equal(f.chooseOutput('room-b'),false);
 assert.equal(f.chooseOutput('public-led'),false); assert.equal(f.next(),false); assert.ok(f.chooseOutput('room-a')); assert.ok(f.next());
 const b=flow(demoBooking('room-b')); b.chooseMode('video'); b.selectTrack(video[0].id); b.next(); assert.deepEqual(b.authorizedOutputs.map(x=>x.id),['room-b']); assert.equal(b.chooseOutput('room-a'),false); assert.ok(b.chooseOutput('room-b'));
});
test('offline linked pair prevents Continue and start', () => {
 const f=flow(demoBooking('offline-screen')); f.chooseMode('video'); f.selectTrack(video[0].id); f.next(); f.chooseOutput('room-a'); assert.equal(f.outputOnline,false); assert.equal(f.canContinue,false); assert.equal(f.next(),false); assert.equal(f.beginPreparation(),null);
});
test('recording entitlement cannot be manufactured by preference or consent', () => {
 const f=flow(demoBooking('no-recording')); f.setRecordingPreference(true); review(f); assert.equal(f.recording,false); f.requestRecording(true); f.setConsent(true); assert.equal(f.recording,false); assert.equal(f.consent,false); assert.ok(startReady(f)); f.tick(4); f.stop(); assert.equal(f.records.length,0);
});
test('preload is mandatory, failure retries and stale callbacks cannot start playback', () => {
 const f=flow(demoBooking('preload-failure')); review(f); assert.equal(f.start(),false); const a=f.beginPreparation(); assert.ok(a); assert.equal(f.beginPreparation(),null); assert.equal(f.finishPreparation(a,true),false); assert.equal(f.preparation,'error'); assert.equal(f.step,'review'); assert.equal(f.start(),false);
 const b=f.beginPreparation(); assert.ok(b); f.back(); assert.equal(f.finishPreparation(b,true),false); f.next(); const c=f.beginPreparation(); assert.equal(f.finishPreparation(c,true),true); assert.ok(f.start()); assert.equal(f.signageRestored,false); f.stop(); assert.equal(f.signageRestored,true);
});
test('readiness failure does not start; a real local load can retry', () => {
 const f=flow(); review(f); const token=f.beginPreparation(); assert.equal(f.finishPreparation(token,false),false); assert.equal(f.preparation,'error'); assert.equal(f.start(),false); assert.ok(startReady(f));
});
test('expiry overrides idle and paused playback, restores signage and removes recording metadata', () => {
 let clock=1000; const booking={...demoBooking('',clock),expiresAt:2000}; const f=new KaraokeFlow(songs,()=> '2026-12-14T00:00:00Z',booking,()=>clock); review(f); f.requestRecording(true); f.setConsent(true); assert.ok(startReady(f)); f.tick(4); f.togglePlay(); clock=2000; assert.ok(f.expireIfNeeded()); assert.equal(f.playing,false); assert.equal(f.step,'home'); assert.equal(f.signageRestored,true); assert.equal(f.records.length,0); assert.equal(f.chooseMode('video'),false); assert.equal(f.start(),false);
 const idle=new KaraokeFlow(songs,undefined,booking,()=>clock); assert.equal(idle.chooseMode('mp3'),false); assert.equal(idle.expireIfNeeded(),true);
});
test('a theme change revokes consent and invalidates prepared work', () => {
 const f=flow(); review(f); f.requestRecording(true); f.setConsent(true); const token=f.beginPreparation(); f.back(); f.back(); f.back(); f.chooseTheme(THEMES[1].id); assert.equal(f.consent,false); assert.equal(f.finishPreparation(token,true),false); f.next(); f.next(); f.next(); assert.equal(f.canStart,false);
});
test('each fictional video has a bundled original silent media asset', () => {
 const fs=require('node:fs'); for(const v of video) { const media=path.resolve(__dirname,'../src/assets/karaoke/demo-video',v.id+'.mp4'); assert.ok(fs.statSync(media).size>10000); }
});

test('fictional catalogue lyric search is tied to the exact track timing sheet; reference titles have no invented lyrics', () => {
 const {demoPlaybackFor}=load('karaoke-demo-media');
 for(const song of songs) { if(song.fictional) assert.equal(song.lyrics,demoPlaybackFor(song.id).cues.map(x=>x.text).join(' ')); else assert.equal(song.lyrics,undefined); }
});
