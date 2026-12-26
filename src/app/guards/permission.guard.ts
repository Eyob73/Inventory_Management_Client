import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { toObservable } from '@angular/core/rxjs-interop';
import { filter, map, switchMap, take, of } from 'rxjs';
import { AuthStore } from '../store/auth.store';
import { PermissionStore } from '../store/permission.store';

/**
 * Dynamic RBAC route guard.
 * Evaluates effective permissions loaded from the backend PermissionStore.
 * Redirects unauthorized authenticated users to /unauthorized with clear access-denied feedback.
 */
export const permissionGuard = (
  requiredPermissions: string | string[],
  mode: 'any' | 'all' = 'any'
): CanActivateFn => {
  return (_route, state) => {
    const authStore = inject(AuthStore);
    const permissionStore = inject(PermissionStore);
    const router = inject(Router);

    const codes = Array.isArray(requiredPermissions)
      ? requiredPermissions
      : [requiredPermissions];

    const evaluate = () => {
      if (!authStore.isLoggedIn()) {
        return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
      }

      const allowed =
        mode === 'all'
          ? permissionStore.canAll(codes)
          : permissionStore.canAny(codes);

      if (allowed) {
        return true;
      }

      return router.createUrlTree(['/unauthorized'], {
        queryParams: { from: state.url },
      });
    };

    const waitForPermissions$ = () => {
      if (!permissionStore.isLoaded() && !permissionStore.isLoading()) {
        permissionStore.loadMyPermissions();
      }

      if (permissionStore.isLoaded() && !permissionStore.isLoading()) {
        return of(evaluate());
      }

      return toObservable(permissionStore.isLoaded).pipe(
        filter((loaded) => loaded),
        take(1),
        map(() => evaluate())
      );
    };

    if (authStore.isLoading()) {
      return toObservable(authStore.isLoading).pipe(
        filter((isLoading) => !isLoading),
        take(1),
        switchMap(() => {
          if (!authStore.isLoggedIn()) {
            return of(router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } }));
          }
          return waitForPermissions$();
        })
      );
    }

    if (!authStore.isLoggedIn()) {
      return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
    }

    return waitForPermissions$();
  };
};

