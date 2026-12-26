import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { catchError, of, pipe, switchMap, tap } from 'rxjs';
import { PermissionApiService } from '../services/permission.service';

export interface PermissionState {
  permissions: string[];
  roles: string[];
  isSuperAdmin: boolean;
  isLoaded: boolean;
  isLoading: boolean;
  version: number;
  error: string | null;
}

const initialState: PermissionState = {
  permissions: [],
  roles: [],
  isSuperAdmin: false,
  isLoaded: false,
  isLoading: false,
  version: 0,
  error: null,
};

export const PermissionStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed((store) => {
    const permissionSet = computed(
      () => new Set(store.permissions().map((p) => p.toLowerCase()))
    );

    return {
      permissionSet,
      hasPermission: computed(() => (code: string): boolean => {
        if (!code) return false;
        const set = permissionSet();
        if (set.has(code.toLowerCase())) return true;
        // SuperAdmin bypasses non-expense-tenantless checks (actual effective list from server already reflects exact rules)
        if (store.isSuperAdmin() && !code.toLowerCase().startsWith('expenses.')) {
          return true;
        }
        return false;
      }),
      hasAnyPermission: computed(() => (codes: string[]): boolean => {
        if (!codes || codes.length === 0) return true;
        const set = permissionSet();
        const isSuper = store.isSuperAdmin();
        return codes.some(
          (code) =>
            set.has(code.toLowerCase()) ||
            (isSuper && !code.toLowerCase().startsWith('expenses.'))
        );
      }),
      hasAllPermissions: computed(() => (codes: string[]): boolean => {
        if (!codes || codes.length === 0) return true;
        const set = permissionSet();
        const isSuper = store.isSuperAdmin();
        return codes.every(
          (code) =>
            set.has(code.toLowerCase()) ||
            (isSuper && !code.toLowerCase().startsWith('expenses.'))
        );
      }),
    };
  }),
  withMethods((store, api = inject(PermissionApiService)) => ({
    loadMyPermissions: rxMethod<void>(
      pipe(
        tap(() => patchState(store, { isLoading: true, error: null })),
        switchMap(() =>
          api.getMyPermissions().pipe(
            tap((res) => {
              patchState(store, {
                permissions: res.permissions ?? [],
                roles: res.roles ?? [],
                isSuperAdmin: res.isSuperAdmin ?? false,
                version: res.version ?? 0,
                isLoaded: true,
                isLoading: false,
                error: null,
              });
            }),
            catchError((err) => {
              patchState(store, {
                isLoading: false,
                isLoaded: true,
                error: err?.message || 'Failed to load permissions.',
              });
              return of(null);
            })
          )
        )
      )
    ),

    refreshSilently(): void {
      api.getMyPermissions().pipe(catchError(() => of(null))).subscribe((res) => {
        if (res) {
          patchState(store, {
            permissions: res.permissions ?? [],
            roles: res.roles ?? [],
            isSuperAdmin: res.isSuperAdmin ?? false,
            version: res.version ?? 0,
            isLoaded: true,
            isLoading: false,
            error: null,
          });
        }
      });
    },

    can(code: string): boolean {
      return store.hasPermission()(code);
    },

    canAny(codes: string[]): boolean {
      return store.hasAnyPermission()(codes);
    },

    canAll(codes: string[]): boolean {
      return store.hasAllPermissions()(codes);
    },

    setPermissions(permissions: string[], isSuperAdmin = false, roles: string[] = []): void {
      patchState(store, {
        permissions,
        isSuperAdmin,
        roles,
        isLoaded: true,
        isLoading: false,
        error: null,
      });
    },

    clear(): void {
      patchState(store, initialState);
    },
  }))
);

