import { Component, EventEmitter, Input, Output } from '@angular/core';
import { KaraokeBranding, KaraokeNavigation } from './karaoke.models';

@Component({
  selector: 'app-karaoke-header',
  standalone: false,
  templateUrl: './karaoke-header.component.html',
  styleUrl: './karaoke-header.component.scss',
})
export class KaraokeHeaderComponent {
  @Input({ required: true }) branding!: KaraokeBranding;
  @Input() navigation: readonly { id: KaraokeNavigation; label: string; icon: string }[] = [];
  @Input() showNavigation = true;
  @Input() activeNavigation: KaraokeNavigation = 'home';
  @Output() navigationSelected = new EventEmitter<{
    nav: KaraokeNavigation;
    opener: HTMLElement;
  }>();

  @Output() signOutRequested = new EventEmitter<void>();

  selectNavigation(nav: KaraokeNavigation, event: Event): void {
    if (event.currentTarget instanceof HTMLElement) this.navigationSelected.emit({nav, opener: event.currentTarget});
  }
  protected imageFailed(event: Event): void {
    if (event.target instanceof HTMLImageElement) event.target.hidden = true;
  }
}
