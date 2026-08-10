import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

export interface SessionUser {
  name: string;
  email: string;
}

/** Turn a failed auth request into a user-friendly message. */
export function authErrorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return 'Cannot reach the server. Is the backend running on port 8080?';
    }
    const body = err.error as { message?: string } | string | null;
    const message = typeof body === 'string' ? body : body?.message;
    if (message) {
      return message;
    }
  }
  return 'Something went wrong. Please try again.';
}

const SESSION_KEY = 'vanta.session';
/** Spring Boot backend base URL (CORS already allows http://localhost:4200). */
const API = 'http://localhost:8080/api/auth';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  /** Reactive current user — null when logged out. */
  readonly currentUser = signal<SessionUser | null>(this.readSession());

  isAuthenticated(): boolean {
    return this.currentUser() !== null;
  }

  /** Register a new user in the backend (MongoDB), then start a session. */
  register(name: string, email: string, password: string): Observable<SessionUser> {
    return this.http
      .post<SessionUser>(`${API}/register`, { name, email, password })
      .pipe(tap((user) => this.startSession(user)));
  }

  /** Authenticate against the backend, then start a session. */
  login(email: string, password: string): Observable<SessionUser> {
    return this.http
      .post<SessionUser>(`${API}/login`, { email, password })
      .pipe(tap((user) => this.startSession(user)));
  }

  /** Set a new password for an existing account. Does not start a session. */
  resetPassword(email: string, newPassword: string): Observable<SessionUser> {
    return this.http.post<SessionUser>(`${API}/reset-password`, { email, newPassword });
  }

  logout(): void {
    localStorage.removeItem(SESSION_KEY);
    this.currentUser.set(null);
  }

  // ── internals ──────────────────────────────────────────────────────────
  private startSession(user: SessionUser): void {
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    this.currentUser.set(user);
  }

  private readSession(): SessionUser | null {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as SessionUser) : null;
    } catch {
      return null;
    }
  }
}
