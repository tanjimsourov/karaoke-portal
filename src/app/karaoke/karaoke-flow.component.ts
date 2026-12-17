import { afterNextRender, ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Injector, Input, OnDestroy, OnInit, Output, ViewChild, inject } from '@angular/core';
import { KaraokeFlow, FlowStep, THEMES, THEME_FORMAT } from './karaoke-flow';
import { KARAOKE_CATEGORIES } from './karaoke.fixtures';
import { KARAOKE_ASSETS } from './karaoke-assets';
import { LyricCue } from './karaoke-demo-media';

@Component({ selector: 'app-karaoke-flow', standalone: false, changeDetection: ChangeDetectionStrategy.Default, templateUrl: './karaoke-flow.component.html', styleUrl: './karaoke-flow.component.scss' })
export class KaraokeFlowComponent implements OnInit, OnDestroy {
  @Input({ required: true }) flow!: KaraokeFlow;
  @Output() returnHome = new EventEmitter<void>();
  @Output() performanceStarted = new EventEmitter<string>();
  @ViewChild('audienceVideo') private audienceVideo?: ElementRef<HTMLVideoElement>;
  readonly themes = THEMES;
  readonly themeFormat = THEME_FORMAT;
  readonly categories = KARAOKE_CATEGORIES;
  readonly fallback = KARAOKE_ASSETS.fallback;
  readonly labels: Record<FlowStep, string> = { home: 'Home', theme: 'Theme', catalog: 'Song / Video', outputs: 'Screens', review: 'Review', play: 'Playback' };
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private timer?: ReturnType<typeof setInterval>;
  private lastTick = 0;
  private destroyed = false;
  private videoPlayPending = false;
  private preloadAbort?: AbortController;
  videoError = false;

  ngOnInit(): void {
    this.lastTick = performance.now();
    this.timer = setInterval(() => this.advanceClock(), 100);
    this.focusStep();
  }
  private advanceClock(): void {
    const now = performance.now();
    const elapsed = Math.max(0, (now - this.lastTick) / 1000);
    this.lastTick = now;
    if (this.flow.step !== 'play' || !this.flow.playing || !this.flow.sessionActive) return;
    // A local video must have a usable decoded frame before its singer clock advances.
    const video = this.audienceVideo?.nativeElement;
    if (this.flow.mode === 'video' && (!video || video.readyState < 2 || video.seeking || video.paused || this.videoError)) { this.syncVideo(); return; }
    const track = this.flow.trackId;
    this.flow.tick(elapsed);
    if (this.notifyIfFinished()) return;
    if (track !== this.flow.trackId) { this.trackChanged(); return; }
    this.syncVideo();
  }
  private notifyIfFinished(): boolean { if (this.flow.step !== 'home') return false; this.returnHome.emit(); return true; }
  private trackChanged(): void {
    this.videoError = false;
    if (this.flow.trackId) this.performanceStarted.emit(this.flow.trackId);
    afterNextRender(() => this.syncVideo(true), { injector: this.injector });
  }
  private focusStep(): void {
    afterNextRender(() => {
      const heading = this.host.nativeElement.querySelector<HTMLElement>('.heading h1');
      heading?.focus({ preventScroll: true });
      this.host.nativeElement.scrollIntoView({ block: 'start', behavior: 'auto' });
    }, { injector: this.injector });
  }
  ngOnDestroy(): void {
    this.destroyed = true;
    this.preloadAbort?.abort();
    if (this.timer !== undefined) clearInterval(this.timer);
    this.audienceVideo?.nativeElement.pause();
  }
  back(): void {
    this.preloadAbort?.abort();
    if (!this.flow.back()) return;
    if (this.flow.step === 'home') this.returnHome.emit(); else this.focusStep();
  }
  next(): void { if (this.flow.next()) this.focusStep(); }
  /** Real local video decode check, or explicit simulated preparation for the silent MP3 model. */
  async start(): Promise<void> {
    const token = this.flow.beginPreparation();
    if (token === null) return;
    this.preloadAbort?.abort();
    const controller = new AbortController(); this.preloadAbort = controller;
    const urls = this.flow.mode === 'video' ? [this.flow.trackId, ...this.flow.queue].map(id => this.videoUrl(id)) : [];
    const ready = urls.length ? (await Promise.all(urls.map(url => this.preloadVideo(url, controller.signal)))).every(Boolean) : await this.mockPreload(controller.signal);
    if (this.destroyed || controller.signal.aborted) return;
    if (this.flow.finishPreparation(token, ready) && this.flow.start()) {
      this.lastTick = performance.now(); this.trackChanged(); this.focusStep();
    }
  }
  private mockPreload(signal: AbortSignal): Promise<boolean> {
    return new Promise(resolve => {
      const done = (ready: boolean) => { clearTimeout(timer); signal.removeEventListener('abort', cancel); resolve(ready); };
      const cancel = () => done(false);
      const timer = setTimeout(() => done(true), 350);
      signal.addEventListener('abort', cancel, { once: true });
    });
  }
  private preloadVideo(url: string, signal: AbortSignal): Promise<boolean> {
    return new Promise(resolve => {
      const video = document.createElement('video');
      video.preload = 'auto'; video.muted = true;
      let settled = false;
      const finish = (ready: boolean) => {
        if (settled) return; settled = true;
        clearTimeout(timer); signal.removeEventListener('abort', cancel);
        video.removeEventListener('loadeddata', loaded); video.removeEventListener('error', failed);
        video.removeAttribute('src'); video.load(); resolve(ready);
      };
      const loaded = () => finish(Math.abs(video.duration - this.flow.duration) < 0.5);
      const failed = () => finish(false); const cancel = () => finish(false);
      const timer = setTimeout(failed, 7000);
      video.addEventListener('loadeddata', loaded, { once: true });
      video.addEventListener('error', failed, { once: true });
      signal.addEventListener('abort', cancel, { once: true });
      video.src = url; video.load();
    });
  }
  toggle(): void { this.advanceClock(); if (this.flow.step === 'play' && !this.videoError) { this.flow.togglePlay(); this.syncVideo(true); } }
  seek(value: number): void { this.advanceClock(); this.flow.seek(value); this.syncVideo(true); }
  nextSong(): void { this.advanceClock(); if (this.flow.nextSong()) this.trackChanged(); }
  stop(): void {
    this.advanceClock();
    if (this.flow.step !== 'play') return;
    if (!window.confirm('Stop this demo performance and restore the simulated room signage?')) { this.lastTick = performance.now(); return; }
    this.flow.stop(); this.returnHome.emit();
  }
  get modeLabel(): string { return this.flow.mode === 'mp3' ? 'MP3 Karaoke' : 'Music Videos'; }
  get nextLabel(): string { return this.flow.step === 'theme' ? 'Find a song' : this.flow.step === 'catalog' ? 'Choose screens' : 'Review selection'; }
  get position(): number { return Math.floor(this.flow.elapsed); }
  get videoSource(): string { return this.videoUrl(this.flow.trackId); }
  private videoUrl(id: string | null): string { return this.flow.songs.some(song => song.id === id && song.fictional && song.mediaKind === 'video') ? `assets/karaoke/demo-video/${id}.mp4` : ''; }
  /** Only native media is shown on the audience video display; no lyric HTML is layered over it. */
  syncVideo(force = false): void {
    const video = this.audienceVideo?.nativeElement;
    if (!video || this.flow.mode !== 'video' || this.flow.step !== 'play' || this.videoError) return;
    if (video.readyState >= 1 && !video.seeking && (force || Math.abs(video.currentTime - this.flow.elapsed) > 0.28)) {
      if (Math.abs(video.currentTime - this.flow.elapsed) > 0.045) video.currentTime = this.flow.elapsed;
    }
    if (!this.flow.playing) { video.pause(); return; }
    if (video.paused && !this.videoPlayPending && video.readyState >= 2) {
      this.videoPlayPending = true;
      void video.play().catch((err: unknown) => {
        if (this.destroyed || video !== this.audienceVideo?.nativeElement || !this.flow.playing) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        this.onVideoError();
      }).finally(() => { this.videoPlayPending = false; });
    }
  }
  onVideoError(): void { if (this.flow.step !== 'play') return; this.videoError = true; if (this.flow.playing) this.flow.togglePlay(); this.audienceVideo?.nativeElement.pause(); }
  retryVideo(): void {
    if (!this.videoError || this.flow.step !== 'play') return;
    this.videoError = false; this.lastTick = performance.now();
    if (!this.flow.playing) this.flow.togglePlay();
    this.audienceVideo?.nativeElement.load();
  }
  categoryLabels(ids: readonly string[]): string { return ids.map(id => this.categories.find(c => c.id === id)?.label).filter(Boolean).join(' · '); }
  cueProgress(cue: LyricCue): number { return Math.max(0, Math.min(100, 100 * (this.flow.elapsed - cue.start) / (cue.end - cue.start))); }
  format(seconds: number): string { return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`; }
}
