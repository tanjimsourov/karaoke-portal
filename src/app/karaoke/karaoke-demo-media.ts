/** Original, synthetic demo lyric cues; not a licensed catalogue or media asset. */
export interface LyricCue {
  readonly text: string;
  readonly start: number;
  readonly end: number;
}
export interface DemoPlayback {
  readonly duration: number;
  readonly cues: readonly LyricCue[];
}
export const DEMO_DURATION = 60;
export const DEMO_LYRICS = ['Feel the music tonight', 'Let the rhythm take you high', 'Sing together, all our friends', 'Make the moment never end'] as const;
const lines: Readonly<Record<string, readonly string[]>> = {
  'neon-afterglow': ['We draw our names in neon light', 'A paper moon keeps time tonight', 'The city hums beneath our feet', 'A thousand windows catch the beat'],
  'saturday-satellites': ['Saturday skies are turning blue', 'Our little signals travel through', 'We count the stars across the town', 'The morning never lets us down'],
  'voltage-hearts': ['Copper sparks across the floor', 'Turn the dial and ask for more', 'Every echo finds a start', 'Let the rhythm charge your heart'],
  'december-lanterns': ['Lanterns glow along the lane', 'Winter whispers on the pane', 'Warm hands hold a little light', 'Walk together through the night'],
  'two-voices': ['One voice rises, one replies', 'Like two birds beneath the skies', 'Every silence finds a tune', 'We can sing beneath the moon'],
  'jukebox-moonlight': ['Turn the record round and round', 'Find the soft familiar sound', 'Old lights flicker, shadows sway', 'Moonlight carries us away'],
  'northern-light-parade': ['Northern colours cross the bay', 'Evening lanterns light the way', 'Footsteps gather in the square', 'Songs of winter fill the air'],
  'medianoche-de-papel': ['Paper boats across the stream', 'Carry pieces of a dream', 'Midnight paints a silver line', 'Leave a little light to shine'],
  'copper-skyline': ['Evening falls on copper roofs', 'Little trails of golden hues', 'Follow where the streetlights lead', 'Find the quiet that we need'],
  'midnight-blueprints': ['Draw a map of midnight blue', 'Leave a space for something new', 'Pencil stars across the page', 'Every note becomes a stage'],
  'sunset-groove': ['Golden waves across the sand', 'Find the rhythm hand in hand', 'Sunset colours start to fade', 'Keep the groove that we have made'],
  'midnight-masquerade': ['Lantern shadows on the wall', 'Footsteps echo down the hall', 'Masks of silver, masks of gold', 'Sing the stories never told'],
  'retro-dance-floor': ['Bright reflections on the tile', 'Let the colours stay a while', 'Moving shapes beneath the glow', 'Follow where the records go'],
  'danse-hele-natten': ['Dance beneath the evening sky', 'Watch the silver clouds drift by', 'Every little step feels new', 'Keep the night alive with you'],
};
/** A small explicit cue sheet per demo track. The renderer never guesses a real song's lyrics. */
export function demoPlaybackFor(trackId: string | null): DemoPlayback {
  const text = (trackId && lines[trackId]) || DEMO_LYRICS;
  const starts = [0, 3, 6, 9, 15, 25, 35, 45];
  const verses = [...text, ...text];
  return { duration: DEMO_DURATION, cues: verses.map((line, i) => ({ text: line, start: starts[i], end: starts[i + 1] ?? DEMO_DURATION })) };
}
