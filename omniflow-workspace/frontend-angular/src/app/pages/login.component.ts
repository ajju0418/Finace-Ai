import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService, authErrorMessage } from '../services/auth.service';

@Component({
  selector: 'app-login',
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
          <span class="eyebrow">⬦ AUTONOMOUS WEALTH INTELLIGENCE</span>
          <h2>Command every rupee with clarity.</h2>
          <p>
            Your private vault reconciles every account, card and hidden transfer —
            all in one cinematic control center.
          </p>
          <ul class="brand-feats">
            <li><span class="tick">✓</span> Bank-grade encrypted sessions</li>
            <li><span class="tick">✓</span> Real-time money-flow theater</li>
            <li><span class="tick">✓</span> AI-categorized spend & rewards</li>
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

          <h1>Welcome back</h1>
          <p class="lead">Sign in to unlock your wealth command center.</p>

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
              <label for="password">Password</label>
              <input
                id="password"
                type="password"
                formControlName="password"
                placeholder="••••••••"
                [class.invalid]="isInvalid('password')" />
              @if (isInvalid('password')) {
                <div class="field-error">Password is required.</div>
              }
              <div class="forgot"><a routerLink="/forgot-password">Forgot password?</a></div>
            </div>

            <button class="submit" type="submit" [disabled]="form.invalid || submitting()">
              {{ submitting() ? 'Unlocking…' : 'Sign in →' }}
            </button>
          </form>

          <div class="divider">new here?</div>
          <div class="swap">
            <a routerLink="/signup">Create your vault →</a>
          </div>
        </div>
      </main>
    </div>
  `,
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly formError = signal<string | null>(null);
  readonly submitting = signal(false);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  isInvalid(control: string): boolean {
    const c = this.form.get(control);
    return !!c && c.invalid && (c.dirty || c.touched);
  }

  submit(): void {
    this.formError.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { email, password } = this.form.getRawValue();
    this.submitting.set(true);
    this.auth.login(email, password).subscribe({
      next: () => this.router.navigate(['/dashboard']),
      error: (err) => {
        this.formError.set(authErrorMessage(err));
        this.submitting.set(false);
      },
    });
  }
}
