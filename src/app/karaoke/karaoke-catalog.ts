import { InjectionToken } from '@angular/core';
import { KARAOKE_DEMO_CATALOG } from './karaoke.fixtures';
import { KaraokeBranding, KaraokeCatalog } from './karaoke.models';

// Local fixtures only. This preview has no API adapter or physical player commands.
export const KARAOKE_CATALOG = new InjectionToken<KaraokeCatalog>('Karaoke catalog', {
  providedIn: 'root',
  factory: () => KARAOKE_DEMO_CATALOG,
});

// Branding is self-contained and does not depend on the webPortal configuration.
export const KARAOKE_BRANDING = new InjectionToken<KaraokeBranding>('Karaoke branding', {
  providedIn: 'root',
  factory: () => ({
    name: 'Smart Media Control',
    subtitle: 'ALTERNATIVA INTERNATIONAL',
    logoUrl: 'assets/logo_SMC.png',
    venue: 'Bowl’n’Fun',
    venueSubtitle: 'MAXIMUM',
    country: 'Denmark',
    countryCode: 'DK',
    demoVenue: true,
  }),
});
