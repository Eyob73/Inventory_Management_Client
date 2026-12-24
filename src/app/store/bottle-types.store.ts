import { computed, inject } from '@angular/core';
import { signalStore, withComputed, withMethods, patchState, withState } from '@ngrx/signals';
import { withEntities, setAllEntities, addEntity, updateEntity, removeEntity } from '@ngrx/signals/entities';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { pipe, tap, catchError, EMPTY, exhaustMap, switchMap } from 'rxjs';
import { BottleTypesService, BottleType } from '../core/services/bottle-types';
import { extractApiErrorMessage } from '../core/utils/bottle-transaction-type.util';

export const BottleTypesStore = signalStore(
  { providedIn: 'root' },
  withState({
    isLoading: false,
    error: null as string | null,
    pageIndex: 1,
    pageSize: 10,
    totalCount: 0,
    search: '',
    status: undefined as number | undefined
  }),
  withEntities<BottleType>(),
  withComputed((store) => ({
    bottleTypes: computed(() => store.entities()),
    activeBottleTypes: computed(() => store.entities().filter(b => b.isActive))
  })),
  withMethods((store, api = inject(BottleTypesService)) => ({
    loadBottleTypes: rxMethod<{ pageIndex?: number; pageSize?: number; search?: string; status?: number } | void>(
      pipe(
        tap(() => patchState(store, { isLoading: true, error: null })),
        switchMap((params) => {
          const query = params || {};
          const reqPageIndex = query.pageIndex ?? store.pageIndex();
          const reqPageSize = query.pageSize ?? store.pageSize();
          const search = 'search' in query ? (query.search ?? '') : store.search();
          const status = 'status' in query ? query.status : store.status();
          
          return api.getPagedBottleTypes(reqPageIndex, reqPageSize, search, status).pipe(
            tap((res) => {
              patchState(store, setAllEntities(res.items || []), { 
                isLoading: false,
                totalCount: res.totalCount || 0,
                pageIndex: res.page || reqPageIndex,
                pageSize: res.pageSize || reqPageSize,
                search: search,
                status: status
              });
            }),
            catchError((err) => {
              patchState(store, { isLoading: false, error: extractApiErrorMessage(err, 'Failed to load bottle types') });
              return EMPTY;
            })
          );
        })
      )
    ),
    createBottleType: rxMethod<Partial<BottleType>>(
      pipe(
        tap(() => patchState(store, { isLoading: true, error: null })),
        exhaustMap((payload) =>
          api.createBottleType(payload).pipe(
            switchMap(() => api.getPagedBottleTypes(store.pageIndex(), store.pageSize(), store.search(), store.status()).pipe(
               tap((res) => patchState(store, setAllEntities(res.items || []), {
                 isLoading: false,
                 totalCount: res.totalCount || 0
               }))
            )),
            catchError((err) => {
              patchState(store, { isLoading: false, error: extractApiErrorMessage(err, 'Failed to create bottle type') });
              return EMPTY;
            })
          )
        )
      )
    ),
    updateBottleType: rxMethod<{ id: string; payload: Partial<BottleType> }>(
      pipe(
        tap(() => patchState(store, { isLoading: true, error: null })),
        exhaustMap(({ id, payload }) =>
          api.updateBottleType(id, payload).pipe(
            switchMap(() => api.getPagedBottleTypes(store.pageIndex(), store.pageSize(), store.search(), store.status()).pipe(
               tap((res) => patchState(store, setAllEntities(res.items || []), {
                 isLoading: false,
                 totalCount: res.totalCount || 0
               }))
            )),
            catchError((err) => {
              patchState(store, { isLoading: false, error: extractApiErrorMessage(err, 'Failed to update bottle type') });
              return EMPTY;
            })
          )
        )
      )
    ),
    deleteBottleType: rxMethod<string | { id: string; onSuccess?: () => void; onError?: (message: string) => void }>(
      pipe(
        tap(() => patchState(store, { isLoading: true, error: null })),
        exhaustMap((input) => {
          const id = typeof input === 'string' ? input : input.id;
          const onSuccess = typeof input === 'string' ? undefined : input.onSuccess;
          const onError = typeof input === 'string' ? undefined : input.onError;

          return api.deleteBottleType(id).pipe(
            switchMap(() => {
              let pIndex = store.pageIndex();
              if (store.entities().length === 1 && pIndex > 1) {
                pIndex--;
              }
              return api.getPagedBottleTypes(pIndex, store.pageSize(), store.search(), store.status()).pipe(
                tap((res) => {
                  patchState(store, setAllEntities(res.items || []), {
                    isLoading: false,
                    totalCount: res.totalCount || 0,
                    pageIndex: res.page || pIndex
                  });
                  onSuccess?.();
                }),
                catchError((reloadErr) => {
                  patchState(store, { isLoading: false, error: extractApiErrorMessage(reloadErr, 'Bottle type deleted, but failed to refresh list') });
                  onSuccess?.();
                  return EMPTY;
                })
              );
            }),
            catchError((err) => {
              const message = extractApiErrorMessage(err, 'Failed to delete bottle type');
              patchState(store, { isLoading: false, error: message });
              onError?.(message);
              return EMPTY;
            })
          );
        })
      )
    )
  }))
);
