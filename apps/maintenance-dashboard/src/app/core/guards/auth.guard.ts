import { CanActivateFn, CanMatchFn, RedirectCommand, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../auth/auth.service';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.isAuthenticated()) {
    return true;
  }
  return new RedirectCommand(router.createUrlTree(['/login']));
};

export const authMatchGuard: CanMatchFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.isAuthenticated()) {
    return true;
  }
  return new RedirectCommand(router.createUrlTree(['/login']));
};

export const roleGuard = (allowedRoles: string[]): CanActivateFn => {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const user = auth.user;
    if (!user || !allowedRoles.includes(user.role)) {
      return new RedirectCommand(router.createUrlTree(['/unauthorized']));
    }
    return true;
  };
};

export const permissionGuard = (permission: string): CanActivateFn => {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    if (!auth.hasPermission(permission)) {
      return new RedirectCommand(router.createUrlTree(['/unauthorized']));
    }
    return true;
  };
};
