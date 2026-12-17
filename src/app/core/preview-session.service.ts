import { Injectable, signal } from '@angular/core';

// UI navigation only, not real authentication. No credentials, tokens or API calls.
// Refreshing the page clears this in-memory preview session and returns to Login.
@Injectable({ providedIn: 'root' })
export class PreviewSessionService {
  private readonly active = signal(false);
  readonly signedIn = this.active.asReadonly();

  readonly notice = signal('');
  signIn(): void { this.notice.set(''); this.active.set(true); }
  signOut(reason = ''): void { this.notice.set(reason); this.active.set(false); }
}
