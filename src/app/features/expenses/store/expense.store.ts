import { computed, effect, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withHooks, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { catchError, of, pipe, switchMap, tap } from 'rxjs';
import { ExpenseApiService } from '../services/expense-api.service';
import { AuthStore } from '../../../store/auth.store';
import { PermissionStore } from '../../../store/permission.store';
import {
  ExpenseCategory,
  ExpensePaymentMethod,
  ExpensePermissions,
  ExpenseSettings,
} from '../models/expense.model';

interface ExpenseModuleState {
  permissions: ExpensePermissions | null;
  categories: ExpenseCategory[];
  paymentMethods: ExpensePaymentMethod[];
  settings: ExpenseSettings | null;
  loadingLookups: boolean;
  error: string | null;
}

const initialState: ExpenseModuleState = {
  permissions: null,
  categories: [],
  paymentMethods: [],
  settings: null,
  loadingLookups: false,
  error: null,
};

export const ExpenseStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed((store) => ({
    currencyCode: computed(() => store.settings()?.currencyCode || 'ETB'),
    activeCategories: computed(() => store.categories().filter((c) => c.isActive)),
    activePaymentMethods: computed(() => store.paymentMethods().filter((m) => m.isActive)),
    canCreate: computed(() => store.permissions()?.canCreate ?? false),
    canEdit: computed(() => store.permissions()?.canEdit ?? false),
    canDelete: computed(() => store.permissions()?.canDelete ?? false),
    canManageCategories: computed(() => store.permissions()?.canManageCategories ?? false),
    canManagePaymentMethods: computed(() => store.permissions()?.canManagePaymentMethods ?? false),
    canManageRecurring: computed(() => store.permissions()?.canManageRecurring ?? false),
    canManageBudgets: computed(() => store.permissions()?.canManageBudgets ?? false),
    canViewReports: computed(() => store.permissions()?.canViewReports ?? false),
    canExportReports: computed(() => store.permissions()?.canExportReports ?? false),
    canManageSettings: computed(() => store.permissions()?.canManageSettings ?? false),
  })),
  withMethods((store, api = inject(ExpenseApiService)) => ({
    loadPermissions: rxMethod<void>(
      pipe(
        switchMap(() =>
          api.getPermissions().pipe(
            tap((permissions) => patchState(store, { permissions })),
            catchError(() => of(null))
          )
        )
      )
    ),
    loadCategories: rxMethod<boolean | void>(
      pipe(
        tap(() => patchState(store, { loadingLookups: true, error: null })),
        switchMap((includeInactive) =>
          api.getCategories(includeInactive === undefined ? true : includeInactive).pipe(
            tap((categories) => patchState(store, { categories, loadingLookups: false })),
            catchError((err: Error) => {
              patchState(store, { loadingLookups: false, error: err?.message || 'Failed to load categories.' });
              return of([]);
            })
          )
        )
      )
    ),
    loadPaymentMethods: rxMethod<boolean | void>(
      pipe(
        switchMap((includeInactive) =>
          api.getPaymentMethods(includeInactive === undefined ? true : includeInactive).pipe(
            tap((paymentMethods) => patchState(store, { paymentMethods })),
            catchError(() => of([]))
          )
        )
      )
    ),
    loadSettings: rxMethod<void>(
      pipe(
        switchMap(() =>
          api.getSettings().pipe(
            tap((settings) => patchState(store, { settings })),
            catchError(() => of(null))
          )
        )
      )
    ),
    setSettings(settings: ExpenseSettings) {
      patchState(store, { settings });
    },
    setCategories(categories: ExpenseCategory[]) {
      patchState(store, { categories });
    },
    setPaymentMethods(paymentMethods: ExpensePaymentMethod[]) {
      patchState(store, { paymentMethods });
    },
    reset() {
      patchState(store, initialState);
    },
  })),
  withHooks({
    onInit(store, authStore = inject(AuthStore), permissionStore = inject(PermissionStore)) {
      let lastUserId: string | null | undefined = undefined;
      let lastPermVersion = permissionStore.version();
      effect(() => {
        const currentUserId = authStore.user()?.id ?? null;
        if (lastUserId !== undefined && currentUserId !== lastUserId) {
          store.reset();
        }
        lastUserId = currentUserId;
      });
      effect(() => {
        const ver = permissionStore.version();
        if (ver !== lastPermVersion) {
          lastPermVersion = ver;
          if (authStore.user()?.id) {
            store.loadPermissions();
          }
        }
      });
    },
  })
);

