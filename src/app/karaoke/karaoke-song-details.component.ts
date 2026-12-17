import {
  Component,
  ElementRef,
  EventEmitter,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
  computed,
  input,
  signal,
} from '@angular/core';
import { KARAOKE_ASSETS } from './karaoke-assets';
import { KaraokeSong } from './karaoke.models';

@Component({
  selector: 'app-karaoke-song-details',
  standalone: false,
  templateUrl: './karaoke-song-details.component.html',
  styleUrl: './karaoke-song-details.component.scss',
})
export class KaraokeSongDetailsComponent implements OnChanges, OnDestroy {
  readonly song = input.required<KaraokeSong>();
  readonly favorite = input(false);
  @Output() favoriteToggled = new EventEmitter<void>();
  @Output() songPreviewStarted = new EventEmitter<string>();
  @ViewChild('previewPlayer') private player?: ElementRef<HTMLMediaElement>;
  readonly assets = KARAOKE_ASSETS;
  readonly error = signal('');
  readonly syntheticPreview = computed(() => {
    const song = this.song();
    return !!song.fictional && song.mediaKind === 'audio' && !song.previewUrl;
  });
  readonly syntheticPlaying = signal(false);
  readonly source = computed(() => {
    const song = this.song();
    // Only the known fictional videos have local synthetic media; reference titles stay browse-only.
    const supplied = song.previewUrl ?? (song.fictional && song.mediaKind === 'video' ? `assets/karaoke/demo-video/${song.id}.mp4` : null);
    if (!supplied || !song.mediaKind) return null;
    try {
      const url = new URL(supplied, document.baseURI);
      return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
    } catch {
      return null;
    }
  });
  readonly metadata = computed(() => {
    const song = this.song();
    return [
      song.genre,
      song.language,
      song.year?.toString(),
      song.musicalKey,
      song.bpm === undefined ? undefined : `${song.bpm} BPM`,
    ].filter((value): value is string => !!value);
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['song']) {
      this.stopPreview();
      this.error.set('');
    }
  }

  previewStarted(): void {
    if (this.source() && !this.error()) this.songPreviewStarted.emit(this.song().id);
  }

  toggleSyntheticPreview(): void {
    if (!this.syntheticPreview()) return;
    if (this.syntheticPlaying()) {
      this.stopSyntheticPreview();
      return;
    }
    const audioContext = new AudioContext();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = 220 + (this.song().title.length % 8) * 35;
    gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, audioContext.currentTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 2.4);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 2.5);
    this.syntheticPlaying.set(true);
    this.songPreviewStarted.emit(this.song().id);
    oscillator.addEventListener('ended', () => {
      this.syntheticPlaying.set(false);
      void audioContext.close();
    }, { once: true });
  }

  stopSyntheticPreview(): void {
    this.syntheticPlaying.set(false);
  }

  previewFailed(): void {
    this.stopPreview();
    this.error.set('Preview unavailable. This media could not be loaded.');
  }
  imageFailed(event: Event): void {
    if (event.target instanceof HTMLImageElement) event.target.hidden = true;
  }

  stopPreview(): void {
    this.stopSyntheticPreview();
    if (!this.player) return;
    this.player.nativeElement.pause();
    try {
      this.player.nativeElement.currentTime = 0;
    } catch {
      /* No loaded metadata yet. */
    }
  }

  ngOnDestroy(): void {
    this.stopPreview();
  }
}
