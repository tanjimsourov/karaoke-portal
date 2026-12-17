import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { PreviewSessionService } from './preview-session.service';

// This is a client-side UI preview guard, not an authorization boundary.
export const previewGuard: CanActivateFn = () =>
  inject(PreviewSessionService).signedIn() || inject(Router).createUrlTree(['/login']);
