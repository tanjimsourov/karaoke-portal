import {
  Component,
  ElementRef,
  HostListener,
  Injector,
  OnDestroy,
  OnInit,
  ViewChild,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PreviewSessionService } from '../core/preview-session.service';
import { KARAOKE_ASSETS } from './karaoke-assets';
import { KARAOKE_BRANDING, KARAOKE_CATALOG } from './karaoke-catalog';
import { demoBooking } from './karaoke-booking';
import { KaraokeFlow, MediaMode, DemoRecording } from './karaoke-flow';
import { filterKaraokeSongs } from './karaoke-filter';
import { KARAOKE_CATEGORIES } from './karaoke.fixtures';
import { KaraokeSongDetailsComponent } from './karaoke-song-details.component';
import {
  KaraokeBrowseField,
  KaraokeFilters,
  KaraokeNavigation,
  KaraokeSearchMode,
  KaraokeSong,
  KaraokeSongSelection,
  KaraokeView,
  emptyKaraokeFilters,
} from './karaoke.models';

@Component({
  selector: 'app-karaoke',
  standalone: false,
  templateUrl: './karaoke.component.html',
  styleUrl: './karaoke.component.scss',
})
export class KaraokeComponent implements OnInit, OnDestroy {
  @ViewChild('searchInput') private searchInput?: ElementRef<HTMLInputElement>;
  @ViewChild('featurePanel') private featurePanel?: ElementRef<HTMLElement>;
  @ViewChild('songDetails') private songDetails?: KaraokeSongDetailsComponent;
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly session = inject(PreviewSessionService);
  private opener: HTMLElement | null = null;

  readonly catalog = inject(KARAOKE_CATALOG);
  readonly branding = inject(KARAOKE_BRANDING);
  readonly assets = KARAOKE_ASSETS;
  readonly categories = KARAOKE_CATEGORIES;
  readonly flow = new KaraokeFlow(this.catalog.songs, undefined, demoBooking(this.route.snapshot.queryParamMap.get('demoScenario') ?? new URLSearchParams(location.search).get('demoScenario') ?? ''));
  private expiryTimer?: ReturnType<typeof setInterval>;
  ngOnInit(): void { this.expiryTimer = setInterval(() => { if (this.flow.expireIfNeeded()) { this.session.signOut('Demo session expired. Sign in to begin a new session.'); void this.router.navigateByUrl('/login'); } }, 500); }
  onPerformanceStarted(id: string): void { this.historyIds.update(ids => [id, ...ids.filter(x => x !== id)]); }
  readonly page = signal<'dashboard' | 'flow' | 'recordings'>('dashboard');
  readonly reviewingRecord = signal<DemoRecording | null>(null);

  openFlow(mode: MediaMode, song?: KaraokeSong): void {
    this.closePanel(false);
    if (song ? this.flow.beginTrack(song.id) : this.flow.chooseMode(mode, this.category(), this.query())) {
      this.page.set('flow');
    }
  }

  beginSong(song: KaraokeSong): void {
    if (song.mediaKind) this.openFlow(song.mediaKind === 'audio' ? 'mp3' : 'video', song);
  }

  returnDashboard(): void {
    this.page.set('dashboard');
    afterNextRender(() => this.searchInput?.nativeElement.focus({ preventScroll: true }), { injector: this.injector });
  }
  openRecordings(): void { this.closePanel(false); this.reviewingRecord.set(null); this.page.set('recordings'); }
  reviewRecord(record: DemoRecording): void { this.reviewingRecord.set(record); }
  deleteRecording(record: DemoRecording): void {
    if (!window.confirm('Delete this demo recording entry?')) return;
    this.flow.deleteRecord(record.id);
    if (this.reviewingRecord()?.id === record.id) this.reviewingRecord.set(null);
  }
  downloadRecording(record: DemoRecording): void {
    const url = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = `karaoke-${record.id}-metadata.json`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  readonly navigation: readonly { id: KaraokeNavigation; label: string; icon: string }[] = [
    { id: 'home', label: 'Home', icon: 'pi pi-home' },
    { id: 'search', label: 'Search', icon: 'pi pi-search' },
    { id: 'playlists', label: 'Playlists', icon: 'pi pi-headphones' },
    { id: 'genres', label: 'Genres', icon: 'pi pi-th-large' },
    { id: 'new', label: 'New', icon: 'pi pi-sparkles' },
    { id: 'favorites', label: 'Favorites', icon: 'pi pi-heart' },
    { id: 'history', label: 'History', icon: 'pi pi-history' },
  ];
  readonly discovery: readonly { field: KaraokeBrowseField; label: string; icon: string }[] = [
    { field: 'artist', label: 'Artist', icon: 'pi pi-user' },
    { field: 'title', label: 'Title', icon: 'pi pi-sort-alpha-down' },
    { field: 'genre', label: 'Genres', icon: 'pi pi-sliders-h' },
    { field: 'language', label: 'Languages', icon: 'pi pi-globe' },
    { field: 'decade', label: 'Decades', icon: 'pi pi-calendar' },
    { field: 'musicalKey', label: 'Key', icon: 'pi pi-headphones' },
    { field: 'tempo', label: 'Tempo', icon: 'pi pi-gauge' },
  ];
  readonly searchModes: readonly { id: KaraokeSearchMode; label: string; icon: string }[] = [
    { id: 'lyrics', label: 'Lyrics', icon: 'pi pi-file' },
    { id: 'artist', label: 'Artist', icon: 'pi pi-user' },
    { id: 'title', label: 'Title', icon: 'pi pi-headphones' },
  ];
  readonly tempoOptions: { label: string; value: KaraokeFilters['tempo'] }[] = [
    { label: 'Slow · below 90 BPM', value: 'slow' },
    { label: 'Medium · 90–120 BPM', value: 'medium' },
    { label: 'Fast · above 120 BPM', value: 'fast' },
  ];
  readonly mediaOptions: { label: string; value: KaraokeFilters['mediaKind'] }[] = [
    { label: 'Audio', value: 'audio' },
    { label: 'Video', value: 'video' },
  ];
  readonly metadataFields: readonly {
    id: 'artist' | 'title' | 'genre' | 'language' | 'decade' | 'musicalKey';
    label: string;
  }[] = [
    { id: 'artist', label: 'Artist' },
    { id: 'title', label: 'Title' },
    { id: 'genre', label: 'Genre' },
    { id: 'language', label: 'Language' },
    { id: 'decade', label: 'Decade' },
    { id: 'musicalKey', label: 'Musical key' },
  ];

  readonly view = signal<KaraokeView>('home');
  readonly activeNavigation = signal<KaraokeNavigation>('home');
  readonly query = signal('');
  readonly appliedQuery = signal('');
  readonly searchMode = signal<KaraokeSearchMode>('all');
  readonly category = signal('all');
  readonly filters = signal<KaraokeFilters>(emptyKaraokeFilters());
  readonly draftFilters = signal<KaraokeFilters>(emptyKaraokeFilters());
  readonly panel = signal<'filters' | 'details' | null>(null);
  readonly browseField = signal<KaraokeBrowseField>('advanced');
  readonly selectedSong = signal<KaraokeSong | null>(null);
  readonly selectedPlaylistId = signal('');
  readonly favoriteIds = signal<ReadonlySet<string>>(new Set());
  readonly historyIds = signal<readonly string[]>([]);

  readonly videoCount = computed(
    () => this.catalog.songs.filter((song) => song.mediaKind === 'video').length,
  );
  readonly lyricCount = computed(
    () => this.catalog.songs.filter((song) => song.lyrics?.trim()).length,
  );
  readonly selectedPlaylist = computed(() =>
    this.catalog.playlists.find((list) => list.id === this.selectedPlaylistId()),
  );
  readonly sourceSongs = computed(() => {
    switch (this.view()) {
      case 'trending':
        return this.catalog.songs
          .filter((song) => song.trendingRank !== undefined)
          .sort((a, b) => a.trendingRank! - b.trendingRank!);
      case 'new':
        return this.catalog.songs.filter((song) => song.isNew);
      case 'favorites':
        return this.catalog.songs.filter((song) => this.favoriteIds().has(song.id));
      case 'history':
        return this.historyIds().flatMap((id) =>
          this.catalog.songs.filter((song) => song.id === id),
        );
      case 'playlists':
        return (this.selectedPlaylist()?.songIds ?? []).flatMap(id => this.catalog.songs.filter(song => song.id === id));
      default:
        return this.catalog.songs;
    }
  });
  readonly filteredSongs = computed(() =>
    filterKaraokeSongs(
      this.sourceSongs(),
      this.appliedQuery(),
      this.searchMode(),
      this.category(),
      this.filters(),
    ),
  );
  readonly hasFilters = computed(
    () =>
      !!this.appliedQuery() ||
      this.category() !== 'all' ||
      this.searchMode() !== 'all' ||
      Object.values(this.filters()).some(Boolean),
  );
  readonly panels = computed(() => [
    {
      id: 'results',
      title: this.resultsTitle(),
      kind: this.view(),
      songs: this.filteredSongs(),
      expandable: false,
    },
  ]);
  readonly resultsTitle = computed(() => {
    switch (this.view()) {
      case 'trending':
        return 'Trending Now';
      case 'new':
        return 'New Songs';
      case 'favorites':
        return 'Your Favorites';
      case 'history':
        return 'Preview History';
      case 'playlists':
        return this.selectedPlaylist()?.name ?? 'Demo Playlists';
      default:
        return this.appliedQuery()
          ? `Results for “${this.appliedQuery()}”`
          : (this.categories.find(
              (item) => item.id === this.category(),
            )?.label ?? 'Songs');
    }
  });
  readonly emptyMessage = computed(() => {
    if (this.searchMode() === 'lyrics' && !this.lyricCount())
      return 'Lyrics are not available in this catalog.';
    if (this.hasFilters())
      return 'No songs match these filters. Try another search or clear your filters.';
    if (this.view() === 'favorites')
      return 'Open a song and add it to your favorites. Your selections stay in this page session.';
    if (this.view() === 'history')
      return 'No demo performances or media previews have started this session.';
    if (this.view() === 'playlists')
      return 'Choose a demo playlist above. These are separate from customer playlists.';
    return 'There are no songs in this collection yet.';
  });
  readonly metadataOptions = computed(() => {
    const unique = (values: readonly (string | undefined)[]) =>
      [...new Set(values.filter((value): value is string => !!value))].sort();
    return {
      artist: unique(this.catalog.songs.map((song) => song.artist)),
      title: unique(this.catalog.songs.map((song) => song.title)),
      genre: unique(this.catalog.songs.map((song) => song.genre)),
      language: unique(this.catalog.songs.map((song) => song.language)),
      musicalKey: unique(this.catalog.songs.map((song) => song.musicalKey)),
      decade: unique(
        this.catalog.songs.map((song) =>
          song.year === undefined ? undefined : `${Math.floor(song.year / 10) * 10}s`,
        ),
      ),
    };
  });
  readonly hasTempo = computed(() => this.catalog.songs.some((song) => song.bpm !== undefined));
  readonly hasMediaKinds = computed(() =>
    this.catalog.songs.some((song) => song.mediaKind !== undefined),
  );
  readonly browseTitle = computed(() =>
    this.browseField() === 'advanced'
      ? 'Advanced filters'
      : `Browse by ${this.discovery.find((item) => item.field === this.browseField())?.label.toLowerCase() ?? 'metadata'}`,
  );

  navigate(nav: KaraokeNavigation, opener?: HTMLElement): void {
    // Navigation events must not abandon a running session or mutate hidden dashboard state.
    if (this.page() === 'flow') return;
    if (this.page() === 'recordings') this.returnDashboard();
    if (nav === 'home') {
      this.resetFilters();
      return;
    }
    this.closePanel(false);
    this.activeNavigation.set(nav);
    if (nav !== 'search' && nav !== 'genres') { this.query.set(''); this.appliedQuery.set(''); this.category.set('all'); this.searchMode.set('all'); this.filters.set(emptyKaraokeFilters()); }
    if (nav === 'genres') {
      this.openFilters('genre', opener);
      return;
    }
    this.selectedPlaylistId.set('');
    this.view.set(nav === 'search' ? 'results' : nav);
    if (nav === 'search') afterNextRender(() => this.searchInput?.nativeElement.focus(), { injector: this.injector });
  }

  signOut(): void {
    if (this.flow.step === 'play' && !window.confirm('End this demo session and sign out?')) return;
    this.flow.stop();
    this.closePanel(false);
    this.session.signOut();
    void this.router.navigateByUrl('/login');
  }

  updateSearch(value: string): void {
    this.query.set(value);
    this.appliedQuery.set(value.trim());
    this.view.set('results');
    this.activeNavigation.set('search');
  }

  applySearch(): void {
    this.appliedQuery.set(this.query().trim());
    this.query.set(this.appliedQuery());
    this.view.set('results');
    this.activeNavigation.set('search');
  }

  clearSearch(): void {
    this.query.set('');
    this.appliedQuery.set('');
    this.searchInput?.nativeElement.focus();
  }

  setSearchMode(mode: KaraokeSearchMode): void {
    this.searchMode.set(this.searchMode() === mode ? 'all' : mode);
    this.view.set('results');
    this.activeNavigation.set('search');
    this.searchInput?.nativeElement.focus();
  }

  selectCategory(id: string): void {
    this.closePanel();
    this.category.set(id);
    this.view.set('results');
    this.activeNavigation.set('genres');
  }

  showVideos(): void {
    this.filters.update((filters) => ({
      ...filters,
      mediaKind: filters.mediaKind === 'video' ? '' : 'video',
    }));
    this.view.set('results');
    this.activeNavigation.set('search');
  }

  showAll(collection: string): void {
    this.closePanel(false);
    this.view.set(collection === 'new' ? 'new' : 'trending');
    this.activeNavigation.set(collection === 'new' ? 'new' : 'home');
  }

  openFilters(field: KaraokeBrowseField, opener?: HTMLElement): void {
    this.draftFilters.set({ ...this.filters() });
    this.browseField.set(field);
    this.openPanel('filters', opener);
  }

  updateDraft<K extends keyof KaraokeFilters>(field: K, value: KaraokeFilters[K]): void {
    this.draftFilters.update((filters) => ({ ...filters, [field]: value }));
  }

  applyFilters(): void {
    this.filters.set({ ...this.draftFilters() });
    this.view.set('results');
    this.activeNavigation.set('search');
    this.closePanel();
  }

  resetFilters(): void {
    this.query.set('');
    this.appliedQuery.set('');
    this.searchMode.set('all');
    this.category.set('all');
    this.filters.set(emptyKaraokeFilters());
    this.draftFilters.set(emptyKaraokeFilters());
    this.selectedPlaylistId.set('');
    this.view.set('home');
    this.activeNavigation.set('home');
    this.closePanel();
  }

  openPlaylist(id: string): void {
    this.selectedPlaylistId.set(id);
  }

  openSong(selection: KaraokeSongSelection): void {
    this.selectedSong.set(selection.song);
    this.openPanel('details', selection.opener);
  }

  onSongDialogVisibilityChange(visible: boolean): void {
    if (!visible && this.panel() === 'details') this.closePanel();
  }

  toggleFavorite(): void {
    const song = this.selectedSong();
    if (!song) return;
    this.favoriteIds.update((ids) => {
      const next = new Set(ids);
      if (next.has(song.id)) next.delete(song.id);
      else next.add(song.id);
      return next;
    });
  }

  recordPreview(songId: string): void {
    if (this.selectedSong()?.id !== songId) return;
    this.historyIds.update((ids) => [songId, ...ids.filter((id) => id !== songId)]);
  }

  closePanel(restoreFocus = true): void {
    this.stopPreview();
    this.panel.set(null);
    if (restoreFocus) {
      if (this.opener?.isConnected) this.opener.focus();
      else if (this.opener) this.searchInput?.nativeElement.focus();
    }
    this.opener = null;
  }

  @HostListener('keydown.escape', ['$event'])
  onEscape(event: Event): void {
    if (!this.panel()) return;
    event.preventDefault();
    event.stopPropagation();
    this.closePanel();
  }

  imageFailed(event: Event): void {
    if (event.target instanceof HTMLImageElement) event.target.hidden = true;
  }

  ngOnDestroy(): void {
    if (this.expiryTimer !== undefined) clearInterval(this.expiryTimer);
    this.stopPreview();
    this.flow.stop();
  }

  private openPanel(panel: 'filters' | 'details', opener?: HTMLElement): void {
    this.stopPreview();
    this.opener =
      opener ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    this.panel.set(panel);
    if (panel === 'filters') {
      afterNextRender(
        () => {
          if (this.panel() !== 'filters') return;
          const element = this.featurePanel?.nativeElement;
          element?.focus({ preventScroll: true });
          element?.scrollIntoView?.({ block: 'nearest', behavior: 'auto' });
        },
        { injector: this.injector },
      );
    }
  }

  private stopPreview(): void {
    this.songDetails?.stopPreview();
  }
}
