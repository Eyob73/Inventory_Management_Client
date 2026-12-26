import { Routes } from '@angular/router';
import { permissionGuard } from '../../guards/permission.guard';
import { PERMISSIONS } from '../../constants/permissions';

export const BOTTLE_ROUTES: Routes = [
  {
    path: 'dashboard',
    loadComponent: () => import('./bottle-dashboard/bottle-dashboard').then(m => m.BottleDashboardComponent),
    canActivate: [permissionGuard(PERMISSIONS.BOTTLES.VIEW_REPORTS)],
  },
  {
    path: 'types',
    loadComponent: () => import('./bottle-types/bottle-types').then(m => m.BottleTypesComponent),
    canActivate: [permissionGuard(PERMISSIONS.BOTTLES.MANAGE_DEPOSITS)],
  },
  {
    path: 'inventory',
    loadComponent: () => import('./bottle-inventory/bottle-inventory').then(m => m.BottleInventoryComponent),
    canActivate: [
      permissionGuard([
        PERMISSIONS.BOTTLES.ADJUST,
        PERMISSIONS.BOTTLES.ADD_FULL,
        PERMISSIONS.BOTTLES.REMOVE_FULL,
      ]),
    ],
  },
  {
    path: 'customers',
    loadComponent: () => import('./customer-bottles/customer-bottles').then(m => m.CustomerBottlesComponent),
    canActivate: [permissionGuard([PERMISSIONS.BOTTLES.MANAGE_EMPTY, PERMISSIONS.BOTTLES.VIEW])],
  },
  {
    path: 'transactions',
    loadComponent: () => import('./bottle-transactions/bottle-transactions').then(m => m.BottleTransactionsComponent),
    canActivate: [permissionGuard(PERMISSIONS.BOTTLES.VIEW)],
  },
  {
    path: 'reports',
    loadComponent: () => import('./bottle-reports/bottle-reports').then(m => m.BottleReportsComponent),
    canActivate: [permissionGuard(PERMISSIONS.BOTTLES.VIEW_REPORTS)],
  },
  {
    path: 'settings',
    loadComponent: () => import('./bottle-settings/bottle-settings').then(m => m.BottleSettingsComponent),
    canActivate: [permissionGuard(PERMISSIONS.BOTTLES.MANAGE_DEPOSITS)],
  },
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full',
  },
];
