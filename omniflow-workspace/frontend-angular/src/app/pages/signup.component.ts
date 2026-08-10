import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService, authErrorMessage } from '../services/auth.service';

/** Cross-field validator: confirmPassword must match password. */
function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return password === confirm ? null : { mismatch: true };
}

@Component({
  selector: 'app-signup',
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
          <span class="eyebrow">⬦ PROVISION YOUR PRIVATE NODE</span>
          <h2>Start owning the whole operation.</h2>
          <p>
            Create your vault in seconds and bring every account, card and cash
            flow under one intelligent roof.
          </p>
          <ul class="brand-feats">
            <li><span class="tick">✓</span> Free to set up · no card required</li>
            <li><span class="tick">✓</span> Your data stays in your vault</li>
            <li><span class="tick">✓</span> Cinematic insights from day one</li>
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

          <h1>Create your vault</h1>
          <p class="lead">Set up a private node to start orchestrating your capital.</p>

          @if (formError()) {
            <div class="form-error">{{ formError() }}</div>
          }

          <form [formGroup]="form" (ngSubmit)="submit()">
            <div class="field">
              <label for="name">Full name</label>
              <input
                id="name"
                type="text"
                formControlName="name"
                placeholder="Ada Lovelace"
                [class.invalid]="isInvalid('name')" />
              @if (isInvalid('name')) {
                <div class="field-error">Name is required (min 2 characters).</div>
              }
            </div>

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
                placeholder="At least 6 characters"
                [class.invalid]="isInvalid('password')" />
              @if (isInvalid('password')) {
                <div class="field-error">Password must be at least 6 characters.</div>
              }
            </div>

            <div class="field">
              <label for="confirmPassword">Confirm password</label>
              <input
                id="confirmPassword"
                type="password"
                formControlName="confirmPassword"
                placeholder="Re-enter password"
                [class.invalid]="showMismatch()" />
              @if (showMismatch()) {
                <div class="field-error">Passwords do not match.</div>
              }
            </div>

            <button class="submit" type="submit" [disabled]="form.invalid || submitting()">
              {{ submitting() ? 'Provisioning…' : 'Create account →' }}
            </button>
          </form>

          <div class="divider">already a member?</div>
          <div class="swap">
            <a routerLink="/login">Sign in instead →</a>
          </div>
        </div>
      </main>
    </div>
  `,
})
export class SignupComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly formError = signal<string | null>(null);
  readonly submitting = signal(false);

  readonly form = this.fb.nonNullable.group(
    {
      name: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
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
    const { name, email, password } = this.form.getRawValue();
    this.submitting.set(true);
    this.auth.register(name, email, password).subscribe({
      next: () => this.router.navigate(['/dashboard']),
      error: (err) => {
        this.formError.set(authErrorMessage(err));
        this.submitting.set(false);
      },
    });
  }
}
