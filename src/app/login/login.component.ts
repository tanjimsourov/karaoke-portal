import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { PreviewSessionService } from '../core/preview-session.service';

@Component({
  selector: 'app-login',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly session = inject(PreviewSessionService);
  private readonly formBuilder = inject(FormBuilder);
  readonly sessionNotice = this.session.notice.asReadonly();
  readonly submitted = signal(false);
  readonly useSecurityCode = signal(true);
  // Keep the bundled sign-in-qr.svg asset in sync if this temporary URL changes.
  readonly qrSignInUrl = 'https://app.smartmediacontrol.com/';
  readonly codeForm = this.formBuilder.nonNullable.group({
    // Code length/format is not defined yet; preserve letters and leading zeros.
    securityCode: ['', [Validators.required, Validators.pattern(/\S/)]]
  });

  switchSignInMethod(): void {
    this.useSecurityCode.update((value) => !value);
    this.codeForm.reset();
    this.submitted.set(false);
  }

  submit(): void {
    this.submitted.set(true);
    if (this.codeForm.invalid) {
      this.codeForm.markAllAsTouched();
      return;
    }
    // Code sign-in only enters the UI preview; staff codes are not verified,
    // transmitted or stored. The QR link cannot authenticate this screen yet.
    this.session.signIn();
    this.codeForm.reset();
    this.submitted.set(false);
    const demoScenario = this.route.snapshot.queryParamMap.get('demoScenario') ?? new URLSearchParams(location.search).get('demoScenario');
    void this.router.navigate(['/karaoke'], { queryParams: demoScenario ? { demoScenario } : {} });
  }
}
