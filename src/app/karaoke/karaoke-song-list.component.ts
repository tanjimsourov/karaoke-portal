import { Component, EventEmitter, Input, Output } from '@angular/core';
import { KARAOKE_ASSETS } from './karaoke-assets';
import { KaraokeSong, KaraokeSongSelection } from './karaoke.models';

@Component({
  selector: 'app-karaoke-song-list',
  standalone: false,
  templateUrl: './karaoke-song-list.component.html',
  styleUrl: './karaoke-song-list.component.scss',
})
export class KaraokeSongListComponent {
  @Input({ required: true }) songs: readonly KaraokeSong[] = [];
  @Input() label = 'Songs';
  @Output() singRequested = new EventEmitter<KaraokeSong>();
  @Output() songSelected = new EventEmitter<KaraokeSongSelection>();
  protected readonly fallbackArtwork = KARAOKE_ASSETS.fallback;

  protected select(song: KaraokeSong, event: Event): void {
    if (event.currentTarget instanceof HTMLElement)
      this.songSelected.emit({ song, opener: event.currentTarget });
  }

  protected imageFailed(event: Event): void {
    if (event.target instanceof HTMLImageElement) event.target.hidden = true;
  }
}
