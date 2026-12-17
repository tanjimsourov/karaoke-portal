export type KaraokeView =
  | 'home'
  | 'results'
  | 'trending'
  | 'new'
  | 'favorites'
  | 'history'
  | 'playlists';
export type KaraokeNavigation =
  | 'home'
  | 'search'
  | 'playlists'
  | 'genres'
  | 'new'
  | 'favorites'
  | 'history';
export type KaraokeSearchMode = 'all' | 'lyrics' | 'artist' | 'title';
export type KaraokeBrowseField =
  | 'advanced'
  | 'artist'
  | 'title'
  | 'genre'
  | 'language'
  | 'decade'
  | 'musicalKey'
  | 'tempo';

export interface KaraokeSong {
  readonly id: string;
  readonly title: string;
  readonly artist: string;
  readonly artworkUrl?: string;
  readonly categoryIds: readonly string[];
  readonly genre?: string;
  readonly language?: string;
  readonly year?: number;
  readonly musicalKey?: string;
  readonly bpm?: number;
  readonly mediaKind?: 'audio' | 'video';
  readonly previewUrl?: string;
  readonly lyrics?: string;
  readonly trendingRank?: number;
  readonly isNew?: boolean;
  readonly fictional?: boolean;
}

export interface KaraokeCategory {
  readonly id: string;
  readonly label: string;
  readonly icon: string;
  readonly artworkUrl?: string;
}

export interface KaraokeFilters {
  artist: string;
  title: string;
  genre: string;
  language: string;
  decade: string;
  musicalKey: string;
  tempo: '' | 'slow' | 'medium' | 'fast';
  mediaKind: '' | 'audio' | 'video';
}

export interface KaraokePlaylist {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly songIds: readonly string[];
}

export interface KaraokeCatalog {
  readonly demo: boolean;
  readonly songs: readonly KaraokeSong[];
  readonly playlists: readonly KaraokePlaylist[];
}

export interface KaraokeBranding {
  readonly name: string;
  readonly subtitle: string;
  readonly logoUrl: string;
  readonly venue: string;
  readonly venueSubtitle: string;
  readonly country: string;
  readonly countryCode: string;
  readonly demoVenue: boolean;
}

export interface KaraokeSongSelection {
  readonly song: KaraokeSong;
  readonly opener: HTMLElement;
}

export function emptyKaraokeFilters(): KaraokeFilters {
  return {
    artist: '',
    title: '',
    genre: '',
    language: '',
    decade: '',
    musicalKey: '',
    tempo: '',
    mediaKind: '',
  };
}
