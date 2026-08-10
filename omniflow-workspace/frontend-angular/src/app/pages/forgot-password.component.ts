import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService, authErrorMessage } from '../services/auth.service';

/** Cross-field validator: confirmPassword must match newPassword. */
function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('newPassword')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return password === confirm ? null : { mismatch: true };
}

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  styleUrls: ['./auth.css'],
  template: `
    <div class="auth-shell">
      <!-- Aurora branding panel -->
      <aside class="brand-panel">
        <div class="brand-mark">
          <span class="glyph">V</span>
          <span>VANTA <b>VAULT</b></span>
        </div>

        <div class="brand-hero">
          <span class="eyebrow">⬦ ACCOUNT RECOVERY</span>
          <h2>Locked out? Reset in seconds.</h2>
          <p>
            Confirm your email and choose a new password to regain access to
            your private vault.
          </p>
          <ul class="brand-feats">
            <li><span class="tick">✓</span> Instant, self-service reset</li>
            <li><span class="tick">✓</span> Passwords always stored encrypted</li>
            <li><span class="tick">✓</span> Your vault stays under your control</li>
          </ul>
        </div>

        <div class="brand-foot"><span class="dot"></span> SECURE NODE · ENCRYPTED</div>
      </aside>

      <!-- Form panel -->
      <main class="form-panel">
        <div class="form-inner">
          <div class="mobile-mark">
            <span class="glyph">V</span>
            <span>VANTA <b>VAULT</b></span>
          </div>

          @if (done()) {
            <h1>Password updated</h1>
            <p class="lead">Your password has been reset. You can now sign in with it.</p>
            <div class="success">Password changed successfully.</div>
            <a class="submit" routerLink="/login" style="display:block;text-align:center;text-decoration:none;">
              Back to sign in →
            </a>
          } @else {
            <h1>Reset password</h1>
            <p class="lead">Enter your email and pick a new password.</p>

            @if (formError()) {
              <div class="form-error">{{ formError() }}</div>
            }

            <form [formGroup]="form" (ngSubmit)="submit()">
              <div class="field">
                <label for="email">Email</label>
                <input
                  id="email"
                  type="email"
                  formControlName="email"
                  placeholder="you@example.com"
                  [class.invalid]="isInvalid('email')" />
                @if (isInvalid('email')) {
                  <div class="field-error">Enter a valid email address.</div>
                }
              </div>

              <div class="field">
                <label for="newPassword">New password</label>
                <input
                  id="newPassword"
                  type="password"
                  formControlName="newPassword"
                  placeholder="At least 6 characters"
                  [class.invalid]="isInvalid('newPassword')" />
                @if (isInvalid('newPassword')) {
                  <div class="field-error">Password must be at least 6 characters.</div>
                }
              </div>

              <div class="field">
                <label for="confirmPassword">Confirm new password</label>
                <input
                  id="confirmPassword"
                  type="password"
                  formControlName="confirmPassword"
                  placeholder="Re-enter new password"
                  [class.invalid]="showMismatch()" />
                @if (showMismatch()) {
                  <div class="field-error">Passwords do not match.</div>
                }
              </div>

              <button class="submit" type="submit" [disabled]="form.invalid || submitting()">
                {{ submitting() ? 'Updating…' : 'Reset password →' }}
              </button>
            </form>

            <div class="divider">remembered it?</div>
            <div class="swap">
              <a routerLink="/login">Back to sign in →</a>
            </div>
          }
        </div>
      </main>
    </div>
  `,
})
export class ForgotPasswordComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);

  readonly formError = signal<string | null>(null);
  readonly submitting = signal(false);
  readonly done = signal(false);

  readonly form = this.fb.nonNullable.group(
    {
      email: ['', [Validators.required, Validators.email]],
      newPassword: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatch },
  );

  isInvalid(control: string): boolean {
    const c = this.form.get(control);
    return !!c && c.invalid && (c.dirty || c.touched);
  }

  showMismatch(): boolean {
    const confirm = this.form.get('confirmPassword');
    return (
      this.form.hasError('mismatch') && !!confirm && (confirm.dirty || confirm.touched)
    );
  }

  submit(): void {
    this.formError.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { email, newPassword } = this.form.getRawValue();
    this.submitting.set(true);
    this.auth.resetPassword(email, newPassword).subscribe({
      next: () => this.done.set(true),
      error: (err) => {
        this.formError.set(authErrorMessage(err));
        this.submitting.set(false);
      },
    });
  }
}
