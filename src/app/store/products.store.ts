import { computed, inject } from '@angular/core';
import {
    signalStore,
    withComputed,
    withMethods,
    patchState,
    withState,
} from '@ngrx/signals';
import {
    withEntities,
    setAllEntities,
    addEntity,
    updateEntity,
} from '@ngrx/signals/entities';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { pipe, tap, catchError, EMPTY, switchMap, exhaustMap } from 'rxjs';
import { ProductService } from '../services/product';
import { Product, PagedProductResponse } from '../models/products.model';
import { AuthStore } from './auth.store';
import { PermissionStore } from './permission.store';
import { PERMISSIONS } from '../constants/permissions';
import { canViewProductCost } from '../utils/product-permissions';

export const ProductStore = signalStore(
    { providedIn: 'root' },
    withState({
        isLoading: false,
        error: null as string | null,
        totalCount: 0,
        pageIndex: 1,
        pageSize: 10,
        totalPages: 1,
        hasPreviousPage: false,
        hasNextPage: false,
        search: '',
        categoryId: 'ALL',
        status: null as number | null,
        lowStockCount: 0,
        outOfStockCount: 0,
        totalInventoryValue: 0,
    }),
    withEntities<Product>(),
    withComputed((store) => ({
        products: computed(() => store.entities()),
        totalProducts: computed(() => store.entities().length),
    })),
    withMethods((store, api = inject(ProductService), authStore = inject(AuthStore), permissionStore = inject(PermissionStore)) => {
        const calcInventoryValue = (items: Product[]): number => {
            const showCost = permissionStore.isLoaded()
                ? permissionStore.can(PERMISSIONS.PRODUCTS.MANAGE_PRICING)
                : canViewProductCost(authStore.userRole());
            const round2 = (n: number) => Math.round(n * 100) / 100;
            return round2(
                items.reduce((sum, p) => {
                    if (p.hasVariants && p.variants && p.variants.length > 0) {
                        const varSum = p.variants.reduce(
                            (vs, v) => vs + round2(((showCost ? v.cost : v.price) || 0) * (v.stockQuantity || 0)),
                            0
                        );
                        return sum + varSum;
                    }
                    return sum + round2(((showCost ? p.cost : p.price) || 0) * (p.quantityInStock || 0));
                }, 0)
            );
        };

        const extractErrorMessage = (err: any, fallback: string): string => {
            if (typeof err?.error === 'string' && err.error.trim().length > 0) return err.error;
            if (typeof err?.error?.detail === 'string' && err.error.detail.trim().length > 0) return err.error.detail;
            if (typeof err?.error?.message === 'string' && err.error.message.trim().length > 0) return err.error.message;
            return err?.message || fallback;
        };

        return {
        loadProducts: rxMethod<{ pageIndex?: number; pageSize?: number; search?: string; categoryId?: string; status?: number | null } | void>(
            pipe(
                tap(() => patchState(store, { isLoading: true, error: null })),
                switchMap((params) => {
                    const query = params || {};
                    const reqPageIndex = query.pageIndex ?? store.pageIndex();
                    const reqPageSize = query.pageSize ?? store.pageSize();
                    const search = query.search ?? store.search();
                    const categoryId = query.categoryId ?? store.categoryId();
                    const status = query.status !== undefined ? query.status : store.status();

                    return api.getAll(reqPageIndex, reqPageSize, search || undefined, categoryId, status || undefined).pipe(
                        tap((res: PagedProductResponse | Product[]) => {
                            if (Array.isArray(res)) {
                                patchState(
                                    store,
                                    setAllEntities(res),
                                    {
                                        isLoading: false,
                                        totalCount: res.length,
                                        pageIndex: 1,
                                        pageSize: res.length,
                                        totalPages: 1,
                                        hasPreviousPage: false,
                                        hasNextPage: false,
                                        search,
                                        status,
                                        lowStockCount: res.filter((p) => p.quantityInStock > 0 && p.quantityInStock <= 15).length,
                                        outOfStockCount: res.filter((p) => p.quantityInStock <= 0).length,
                                        totalInventoryValue: calcInventoryValue(res),
                                    }
                                );
                            } else {
                                patchState(
                                    store,
                                    setAllEntities(res.items || []),
                                    {
                                        isLoading: false,
                                        totalCount: res.totalCount || 0,
                                        pageIndex: res.pageIndex || reqPageIndex,
                                        pageSize: res.pageSize || reqPageSize,
                                        totalPages: res.totalPages || 1,
                                        hasPreviousPage: res.hasPreviousPage || false,
                                        hasNextPage: res.hasNextPage || false,
                                        search,
                                        status,
                                        lowStockCount: res.lowStockCount ?? 0,
                                        outOfStockCount: res.outOfStockCount ?? 0,
                                        totalInventoryValue: res.totalInventoryValue ?? 0,
                                    }
                                );
                            }
                        }),
                        catchError((err) => {
                            patchState(store, {
                                isLoading: false,
                                error: err.message || 'Failed to load products',
                            });
                            return EMPTY;
                        })
                    );
                })
            )
        ),

        createProduct: rxMethod<{ payload: Partial<Product>; image?: File; variantImages?: Record<string, File> }>(
            pipe(
                tap(() => patchState(store, { isLoading: true, error: null })),
                exhaustMap(({ payload, image, variantImages }) =>
                    api.create(payload, image, variantImages).pipe(
                        tap((newProduct) => {
                            patchState(store, addEntity(newProduct), { isLoading: false });
                        }),
                        catchError((err) => {
                            patchState(store, {
                                isLoading: false,
                                error: extractErrorMessage(err, 'Failed to create product'),
                            });
                            return EMPTY;
                        })
                    )
                )
            )
        ),

        updateProduct: rxMethod<{ id: string; payload: Partial<Product>; image?: File; removeImage?: boolean; variantImages?: Record<string, File> }>(
            pipe(
                tap(() => patchState(store, { isLoading: true, error: null })),
                exhaustMap(({ id, payload, image, removeImage, variantImages }) =>
                    api.update(id, payload, image, removeImage, variantImages).pipe(
                        tap((updated) => {
                            patchState(store, updateEntity({ id, changes: updated }), { isLoading: false });
                        }),
                        catchError((err) => {
                            patchState(store, {
                                isLoading: false,
                                error: extractErrorMessage(err, 'Failed to update product'),
                            });
                            return EMPTY;
                        })
                    )
                )
            )
        ),

        deleteProduct: rxMethod<string>(
            pipe(
                tap(() => patchState(store, { isLoading: true, error: null })),
                exhaustMap((id) =>
                    api.delete(id).pipe(
                        switchMap(() => {
                            const pageIndex =
                                store.entities().length <= 1 && store.pageIndex() > 1
                                    ? store.pageIndex() - 1
                                    : store.pageIndex();
                            return api.getAll(pageIndex, store.pageSize(), store.search() || undefined).pipe(
                                tap((res: PagedProductResponse | Product[]) => {
                                    if (Array.isArray(res)) {
                                        patchState(store, setAllEntities(res), {
                                            isLoading: false,
                                            totalCount: res.length,
                                            pageIndex: 1,
                                            pageSize: res.length,
                                            totalPages: 1,
                                            hasPreviousPage: false,
                                            hasNextPage: false,
                                            lowStockCount: res.filter((p) => p.quantityInStock > 0 && p.quantityInStock <= 15).length,
                                            outOfStockCount: res.filter((p) => p.quantityInStock <= 0).length,
                                            totalInventoryValue: calcInventoryValue(res),
                                        });
                                    } else {
                                        patchState(store, setAllEntities(res.items || []), {
                                            isLoading: false,
                                            totalCount: res.totalCount || 0,
                                            pageIndex: res.pageIndex || pageIndex,
                                            pageSize: res.pageSize || store.pageSize(),
                                            totalPages: res.totalPages || 1,
                                            hasPreviousPage: res.hasPreviousPage || false,
                                            hasNextPage: res.hasNextPage || false,
                                            lowStockCount: res.lowStockCount ?? 0,
                                            outOfStockCount: res.outOfStockCount ?? 0,
                                            totalInventoryValue: res.totalInventoryValue ?? 0,
                                        });
                                    }
                                })
                            );
                        }),
                        catchError((err) => {
                            patchState(store, {
                                isLoading: false,
                                error: err.message || 'Failed to delete product',
                            });
                            return EMPTY;
                        })
                    )
                )
            )
        ),
    };
    })
);