import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable, of, delay, tap } from 'rxjs';
import {
  AuthUser,
  AuthState,
  initialAuthState,
  ROLES,
  ROLE_PERMISSIONS,
} from './auth.model';

const STORAGE_KEY = 'bilet_auth_user';
const TOKEN_KEY = 'bilet_auth_token';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private authState$ = new BehaviorSubject<AuthState>(initialAuthState);

  get state(): Observable<AuthState> {
    return this.authState$.asObservable();
  }

  get user(): AuthUser | null {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch {
        return null;
      }
    }
    return null;
  }

  get token(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  isAuthenticated(): boolean {
    return !!this.token;
  }

  hasPermission(permission: string): boolean {
    const user = this.user;
    if (!user) return false;
    const rolePermissions = ROLE_PERMISSIONS[user.role] ?? [];
    return rolePermissions.includes(permission);
  }

  hasRole(role: string): boolean {
    const user = this.user;
    return user?.role === role;
  }

  login(credentials: { username: string; password: string }): Observable<AuthUser> {
    const state = this.authState$.value;
    this.authState$.next({ ...state, isLoading: true, error: null });

    // Simulate API call
    return of({
      id: '1',
      username: credentials.username,
      email: `${credentials.username}@example.com`,
      role: ROLES.ADMIN,
      token: 'mock-token-' + Date.now(),
      permissions: ROLE_PERMISSIONS[ROLES.ADMIN],
    }).pipe(
      delay(800),
      tap((user) => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
        localStorage.setItem(TOKEN_KEY, user.token);
        const current = this.authState$.value;
        this.authState$.next({
          ...current,
          user,
          isAuthenticated: true,
          isLoading: false,
          error: null,
        });
      })
    );
  }

  logout(): void {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(TOKEN_KEY);
    this.authState$.next(initialAuthState);
  }

  refreshToken(): Observable<string> {
    const token = this.token;
    if (!token) {
      return of('');
    }
    return of(token).pipe(delay(200));
  }
}
