/** Explicit local scenarios, never a real booking, authorization or device mapping. */
export interface DemoBooking {
  readonly id: string;
  readonly allowedOutputIds: readonly string[];
  readonly recordingEntitled: boolean;
  readonly expiresAt: number;
  readonly failFirstPreload: boolean;
  readonly offlineOutputIds?: readonly string[];
}
export function demoBooking(scenario = '', now = Date.now()): DemoBooking {
  return {
    id: scenario === 'room-b' ? 'DEMO-B' : 'DEMO-A',
    allowedOutputIds: [scenario === 'room-b' ? 'room-b' : 'room-a'],
    recordingEntitled: scenario !== 'no-recording',
    expiresAt: now + (scenario === 'short-session' ? 20_000 : 30 * 60_000),
    failFirstPreload: scenario === 'preload-failure',
    offlineOutputIds: scenario === 'offline-screen' ? ['room-a'] : [],
  };
}
