import { filterKaraokeSongs } from './karaoke-filter';
import { emptyKaraokeFilters, KaraokeSong } from './karaoke.models';
import { DemoBooking, demoBooking } from './karaoke-booking';
import { demoPlaybackFor } from './karaoke-demo-media';
export { DEMO_DURATION, DEMO_LYRICS } from './karaoke-demo-media';

export type MediaMode = 'mp3' | 'video';
export type FlowStep = 'home' | 'theme' | 'catalog' | 'outputs' | 'review' | 'play';
export const THEMES = [
  { id: 'sunset', name: 'Neon Stage', description: 'Vibrant stage lighting', background: 'radial-gradient(circle at 50% 68%, #ffd691 0 11%, transparent 12%), linear-gradient(180deg,#26136b,#a53c95 44%,#f68d65 69%,#132c55 70%,#081932)' },
  { id: 'disco', name: 'Northern Lights', description: 'Aurora-inspired colour movement', background: 'repeating-conic-gradient(from 10deg at 50% 45%,#38226d 0deg 18deg,#9f1e91 18deg 30deg,#121b4c 30deg 44deg)' },
  { id: 'neon', name: 'Disco Lights', description: 'Electric cyan and magenta', background: 'repeating-linear-gradient(128deg,#08142c 0 25px,#1b266b 25px 36px,#cf2faf 36px 39px,#08142c 39px 64px,#3fcef3 64px 67px)' },
  { id: 'city', name: 'Maximum Gold', description: 'Warm premium gold stage', background: 'repeating-linear-gradient(90deg,transparent 0 30px,#0b163e88 30px 48px,transparent 48px 56px),linear-gradient(180deg,#192a63,#6f2aaa,#db6088 65%,#121d3c 66%)' },
] as const;
export const THEME_FORMAT = { width: 1920, height: 1080, fps: 30 } as const;
export const SCREEN_PAIRS = [
  { id: 'room-a', name: 'Karaoke Room A', led: 'Main LED Wall A', singer: 'Singer Monitor A', width: 1920, height: 1080, fps: 30 },
  { id: 'room-b', name: 'Karaoke Room B', led: 'Main LED Wall B', singer: 'Singer Monitor B', width: 1920, height: 1080, fps: 30 },
] as const;
export interface DemoRecording {
  readonly id: string; readonly title: string; readonly artist: string;
  readonly recordedAt: string; readonly duration: number; readonly room: string;
  readonly consent: true; readonly demo: true; readonly mediaAvailable: false;
}

/** Pure, local UI state. No browser APIs, device control, or media capture. */
export class KaraokeFlow {
  step: FlowStep = 'home';
  mode: MediaMode | null = null;
  category = 'all';
  query = '';
  themeId: string | null = null;
  trackId: string | null = null;
  outputId: string | null = null;
  queue: string[] = [];
  recording = false;
  consent = false;
  playing = false;
  elapsed = 0;
  volume = 75;
  records: DemoRecording[] = [];
  preparation: 'idle' | 'loading' | 'error' | 'ready' = 'idle';
  signageRestored = false;
  expired = false;
  private failedOnce = false;
  private preparationGeneration = 0;
  private recordedSeconds = 0;
  private homeCategory = 'all';
  private homeQuery = '';
  private pendingTrackId: string | null = null;
  private recordSequence = 0;
  constructor(readonly songs: readonly KaraokeSong[], private readonly now = () => new Date().toISOString(), readonly booking: DemoBooking = demoBooking(), private readonly wallClock = () => Date.now()) {}

  get sessionActive(): boolean { return !this.expired && this.wallClock() < this.booking.expiresAt; }
  get authorizedOutputs() { return SCREEN_PAIRS.filter(o => this.booking.allowedOutputIds.includes(o.id)); }
  get recordingEntitled(): boolean { return this.booking.recordingEntitled && this.sessionActive; }
  get compatibleOutput(): boolean { const o = this.output; return !!o && (this.mode === 'video' || (o.width === THEME_FORMAT.width && o.height === THEME_FORMAT.height && o.fps === THEME_FORMAT.fps)); }
  get outputOnline(): boolean { return !!this.output && !this.booking.offlineOutputIds?.includes(this.output.id); }
  expireIfNeeded(): boolean {
    if (this.sessionActive) return false;
    if (!this.expired) { this.stop(); this.records = []; this.expired = true; }
    return true;
  }
  private invalidatePreparation(): void { this.preparationGeneration++; this.preparation = 'idle'; }
  beginPreparation(): number | null {
    if (!this.canStart || this.preparation === 'loading') return null;
    this.preparation = 'loading'; return ++this.preparationGeneration;
  }
  finishPreparation(token: number, ready: boolean): boolean {
    if (token !== this.preparationGeneration || this.preparation !== 'loading' || !this.canStart) return false;
    const simulatedFailure = this.booking.failFirstPreload && !this.failedOnce;
    if (simulatedFailure) this.failedOnce = true;
    this.preparation = ready && !simulatedFailure ? 'ready' : 'error';
    return this.preparation === 'ready';
  }

  get steps(): FlowStep[] { return this.mode === 'video' ? ['home','catalog','outputs','review','play'] : ['home','theme','catalog','outputs','review','play']; }
  get theme() { return THEMES.find(x=>x.id===this.themeId); }
  get output() { return this.authorizedOutputs.find(x=>x.id===this.outputId); }
  get track() { return this.songs.find(x=>x.id===this.trackId); }
  get visibleSongs(): KaraokeSong[] {
    if (!this.mode) return [];
    const term = this.query.trim().toLocaleLowerCase();
    return filterKaraokeSongs(this.songs.filter(s=>s.fictional), '', 'all', this.category, {...emptyKaraokeFilters(), mediaKind: this.mode === 'mp3' ? 'audio' : 'video'})
      .filter(song => !term || [song.title, song.artist].some(value => value.toLocaleLowerCase().includes(term)));
  }
  get queuedSongs(): KaraokeSong[] { return this.queue.flatMap(id=>this.songs.filter(s=>s.id===id)); }
  private get playback() { return demoPlaybackFor(this.trackId); }
  get duration(): number { return this.playback.duration; }
  get lyricCues() { return this.playback.cues; }
  get activeLyric(): number { return this.lyricCues.findIndex(cue => this.elapsed >= cue.start && this.elapsed < cue.end); }
  /** Show one verse at a time while keeping the same cue index on both displays. */
  get visibleCues() { const first = Math.max(0, Math.floor(this.activeLyric / 4) * 4); return this.lyricCues.slice(first, first + 4); }
  get canContinue(): boolean {
    if (!this.sessionActive) return false;
    switch(this.step) {
      case 'theme': return !!this.theme;
      case 'catalog': return !!this.track && this.matchesMode(this.track.id);
      case 'outputs': return this.compatibleOutput && this.outputOnline;
      default: return false;
    }
  }
  get canStart(): boolean { return this.sessionActive && this.step==='review' && !!this.mode && !!this.track && this.matchesMode(this.track.id) && this.compatibleOutput && this.outputOnline && (this.mode==='video'||!!this.theme) && (!this.recording||(this.recordingEntitled&&this.consent)); }
  private matchesMode(id: string): boolean { return this.mode!==null && this.songs.some(s=>s.id===id && s.fictional && s.mediaKind===(this.mode==='mp3'?'audio':'video')); }
  chooseMode(mode: MediaMode, category='all', query=''): boolean {
    if(!this.sessionActive||this.step==='play'||(mode!=='mp3'&&mode!=='video')) return false;
    const changed = this.mode!==mode;
    if(changed) {
      const preference = this.step==='home' && this.recording;
      this.reset(); this.mode=mode; this.recording=preference;
    }
    if(changed||this.homeCategory!==category||this.homeQuery!==query) { this.category=category; this.query=query; }
    this.homeCategory=category; this.homeQuery=query;
    this.step=mode==='mp3'?'theme':'catalog';
    return true;
  }
  beginTrack(id: string): boolean {
    if(!this.sessionActive||this.step==='play') return false;
    const song=this.songs.find(s=>s.id===id && s.fictional && s.mediaKind);
    if(!song) return false;
    const preference=this.recording; this.reset(); this.recording=preference;
    this.chooseMode(song.mediaKind==='audio'?'mp3':'video', 'all', song.title);
    if(this.mode==='mp3') this.pendingTrackId=id; else this.selectTrack(id);
    return true;
  }
  setRecordingPreference(enabled: boolean): void { if(this.step==='home') { this.recording=enabled && this.recordingEntitled; this.consent=false; } }
  chooseTheme(id: string): boolean { if(!this.sessionActive||this.step!=='theme'||this.mode!=='mp3'||!THEMES.some(t=>t.id===id)) return false; if(this.themeId!==id) { this.consent=false; this.invalidatePreparation(); } this.themeId=id; return true; }
  setQuery(query: string): void { this.query=query; }
  setCategory(category: string): void { this.category=category; }
  selectTrack(id: string): boolean {
    if(!this.sessionActive||this.step!=='catalog'||!this.matchesMode(id)) return false;
    if(this.trackId!==id) { this.consent=false; this.invalidatePreparation(); } this.trackId=id; this.pendingTrackId=null; this.queue=this.queue.filter(x=>x!==id); return true;
  }
  addToQueue(id: string): boolean {
    if(!this.sessionActive||this.step!=='catalog'||!this.matchesMode(id)||this.trackId===id||this.queue.includes(id)) return false;
    this.queue=[...this.queue,id]; return true;
  }
  removeQueue(index: number): void { if(this.sessionActive&&this.step==='catalog'&&Number.isInteger(index)&&index>=0&&index<this.queue.length) this.queue=this.queue.filter((_,i)=>i!==index); }
  moveQueue(index: number, direction: -1|1): void {
    if(!this.sessionActive||this.step!=='catalog'||(direction!==-1&&direction!==1)||!Number.isInteger(index)||index<0||index>=this.queue.length||index+direction<0||index+direction>=this.queue.length) return;
    const copy=[...this.queue]; [copy[index],copy[index+direction]]=[copy[index+direction],copy[index]]; this.queue=copy;
  }
  chooseOutput(id: string): boolean { if(!this.sessionActive||this.step!=='outputs'||!this.authorizedOutputs.some(o=>o.id===id))return false;if(this.outputId!==id){this.consent=false;this.invalidatePreparation();}this.outputId=id;return true; }
  next(): boolean {
    if(!this.canContinue)return false;
    this.step=this.steps[this.steps.indexOf(this.step)+1];
    if(this.step==='catalog'&&this.pendingTrackId)this.selectTrack(this.pendingTrackId);
    return true;
  }
  back(): boolean { const i=this.steps.indexOf(this.step);if(i<=0||this.step==='play')return false;this.invalidatePreparation();this.step=this.steps[i-1];return true; }
  requestRecording(enabled: boolean): void { if(!this.sessionActive||this.step!=='review')return;this.invalidatePreparation();this.recording=enabled&&this.recordingEntitled;if(!this.recording)this.consent=false; }
  setConsent(consent: boolean): void { if(this.sessionActive&&this.step==='review'){this.invalidatePreparation();this.consent=this.recording&&this.recordingEntitled&&consent;} }
  start(): boolean { if(!this.canStart||this.preparation!=='ready')return false;this.signageRestored=false;this.step='play';this.elapsed=0;this.recordedSeconds=0;this.playing=true;return true; }
  togglePlay(): void { if(this.sessionActive&&this.step==='play')this.playing=!this.playing; }
  seek(seconds: number): void { if(this.sessionActive&&this.step==='play'&&Number.isFinite(seconds))this.elapsed=Math.max(0,Math.min(this.duration-1,Math.floor(seconds))); }
  setVolume(volume: number): void { if(Number.isFinite(volume))this.volume=Math.max(0,Math.min(100,Math.round(volume))); }
  tick(seconds=1): void {
    if(this.expireIfNeeded()||this.step!=='play'||!this.playing||!Number.isFinite(seconds)||seconds<=0)return;
    // A throttled browser timer can cover more than one track. Preserve the remainder.
    let remaining=seconds;
    while(remaining>0&&this.step==='play') {
      const advance=Math.min(remaining,this.duration-this.elapsed);
      this.elapsed+=advance; remaining-=advance;
      if(this.recording&&this.consent)this.recordedSeconds+=advance;
      if(this.elapsed>=this.duration&&!this.nextSong()) { this.stop(); break; }
      if(advance===0&&this.elapsed!==0) break;
    }
  }
  nextSong(): boolean {
    if(!this.sessionActive||this.step!=='play'||!this.queue.length)return false;
    const id=this.queue[0];if(!this.matchesMode(id))return false;
    this.saveRecording();this.queue=this.queue.slice(1);this.trackId=id;this.elapsed=0;this.recordedSeconds=0;return true;
  }
  stop(): void { if(this.step==='play') { this.saveRecording(); this.signageRestored=true; } this.reset(); }
  reset(): void {
    this.invalidatePreparation();
    this.step='home';this.mode=null;this.category='all';this.query='';this.themeId=null;this.trackId=null;this.outputId=null;this.queue=[];
    this.recording=false;this.consent=false;this.playing=false;this.elapsed=0;this.recordedSeconds=0;this.homeCategory='all';this.homeQuery='';this.pendingTrackId=null;
  }
  deleteRecord(id: string): boolean { const before=this.records.length;this.records=this.records.filter(r=>r.id!==id);return this.records.length!==before; }
  private saveRecording(): void {
    if(!this.recording||!this.booking.recordingEntitled||!this.consent||!this.track||!this.output||this.recordedSeconds<=0)return;
    const recordedAt=this.now();
    this.records=[{id:`demo-${++this.recordSequence}`,title:this.track.title,artist:this.track.artist,recordedAt,duration:Math.max(1,Math.floor(this.recordedSeconds)),room:this.output.name,consent:true,demo:true,mediaAvailable:false},...this.records];
    this.recordedSeconds=0;
  }
}
