import { KaraokeFilters, KaraokeSearchMode, KaraokeSong } from './karaoke.models';

export function filterKaraokeSongs(
  songs: readonly KaraokeSong[],
  query: string,
  mode: KaraokeSearchMode,
  category: string,
  filters: KaraokeFilters,
): KaraokeSong[] {
  const term = query.trim().toLocaleLowerCase();
  return songs.filter((song) => {
    // Danish is selected from supplied language metadata, not inferred from titles.
    const matchesCategory = category === 'all' || (category === 'danish'
      ? song.language?.trim().toLocaleLowerCase() === 'danish'
      : song.categoryIds.includes(category));
    if (!matchesCategory) return false;
    if (filters.artist && song.artist !== filters.artist) return false;
    if (filters.title && song.title !== filters.title) return false;
    if (filters.genre && song.genre !== filters.genre) return false;
    if (filters.language && song.language !== filters.language) return false;
    if (filters.musicalKey && song.musicalKey !== filters.musicalKey) return false;
    if (filters.mediaKind && song.mediaKind !== filters.mediaKind) return false;
    if (
      filters.decade &&
      (song.year === undefined || `${Math.floor(song.year / 10) * 10}s` !== filters.decade)
    )
      return false;
    if (filters.tempo) {
      if (song.bpm === undefined) return false;
      const tempo = song.bpm < 90 ? 'slow' : song.bpm <= 120 ? 'medium' : 'fast';
      if (tempo !== filters.tempo) return false;
    }
    // Lyrics mode never falls back to title/artist, even with an empty query.
    if (mode === 'lyrics' && !song.lyrics?.trim()) return false;
    const values =
      mode === 'all'
        ? [song.title, song.artist, song.lyrics]
        : [mode === 'lyrics' ? song.lyrics : song[mode]];
    return !term || values.some((value) => value?.toLocaleLowerCase().includes(term));
  });
}
