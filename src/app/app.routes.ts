import { Routes } from '@angular/router';
import { inject } from '@angular/core';
import { roleGuard, authGuard, noAuthGuard } from './guards/role.guard';
import { permissionGuard } from './guards/permission.guard';
import { bottleManagementGuard } from './guards/bottle-management.guard';
import { AuthStore } from './store/auth.store';
import { PERMISSIONS } from './constants/permissions';

export const routes: Routes = [
  // ── Public ──────────────────────────────────────────────────────
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login').then((m) => m.LoginComponent),
    canActivate: [noAuthGuard],
  },
  {
    path: 'forgot-password',
    loadComponent: () => import('./features/auth/forgot-password/forgot-password').then((m) => m.ForgotPasswordComponent),
    canActivate: [noAuthGuard],
  },
  {
    path: 'reset-password',
    loadComponent: () => import('./features/auth/reset-password/reset-password').then((m) => m.ResetPasswordComponent),
    canActivate: [noAuthGuard],
  },
  {
    path: 'unauthorized',
    loadComponent: () =>
      import('./features/auth/unauthorized/unauthorized').then((m) => m.UnauthorizedComponent),
  },
  {
    path: 'offline',
    loadComponent: () =>
      import('./features/offline/offline').then((m) => m.OfflineComponent),
  },

  // ── Authenticated Shell (requires any logged-in user) ───────────
  {
    path: '',
    loadComponent: () => import('./layout/shell/shell').then((m) => m.Shell),
    canActivate: [authGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: () => {
          const store = inject(AuthStore);
          const role = store.userRole();
          return role?.toLowerCase() === 'systemadmin' ? 'system-admin/dashboard' : 'dashboard';
        },
      },

      // ── Dashboard & Core Modules (Dynamic RBAC) ──────────────────
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard),
        canActivate: [permissionGuard(PERMISSIONS.REPORTS.VIEW_DASHBOARD)],
      },
      {
        path: 'products',
        loadComponent: () => import('./features/products/products').then((m) => m.Products),
        canActivate: [permissionGuard(PERMISSIONS.PRODUCTS.VIEW)],
      },
      {
        path: 'add-products',
        loadComponent: () =>
          import('./features/add-products/add-products').then((m) => m.AddProducts),
        canActivate: [permissionGuard(PERMISSIONS.PRODUCTS.CREATE)],
      },
      {
        path: 'products/:id/edit',
        loadComponent: () =>
          import('./features/add-products/add-products').then((m) => m.AddProducts),
        canActivate: [permissionGuard(PERMISSIONS.PRODUCTS.EDIT)],
      },
      {
        path: 'products/:id',
        loadComponent: () =>
          import('./features/products/product-details-page/product-details-page').then(
            (m) => m.ProductDetailsPage
          ),
        canActivate: [permissionGuard(PERMISSIONS.PRODUCTS.VIEW)],
      },
      {
        path: 'pos',
        loadComponent: () => import('./features/pos/pos').then((m) => m.PosComponent),
        canActivate: [permissionGuard(PERMISSIONS.SALES.CREATE)],
      },
      {
        path: 'sales-history',
        loadComponent: () =>
          import('./features/sales-history/sales-history').then((m) => m.SalesHistoryComponent),
        canActivate: [permissionGuard(PERMISSIONS.SALES.VIEW)],
      },
      {
        path: 'sales-history/:id',
        loadComponent: () =>
          import('./features/sales-history/sales-history').then((m) => m.SalesHistoryComponent),
        canActivate: [permissionGuard(PERMISSIONS.SALES.VIEW)],
      },
      {
        path: 'payments/verification',
        loadComponent: () =>
          import('./features/payment-verification/payment-verification').then(
            (m) => m.PaymentVerificationComponent
          ),
        canActivate: [permissionGuard([PERMISSIONS.PAYMENTS.VERIFY, PERMISSIONS.PAYMENTS.MANAGE])],
      },
      {
        path: 'sales',
        redirectTo: 'pos',
        pathMatch: 'full',
      },
      {
        path: 'customers',
        loadComponent: () => import('./features/customers/customers').then((m) => m.Customers),
        canActivate: [permissionGuard(PERMISSIONS.CUSTOMERS.VIEW)],
      },
      {
        path: 'profile',
        loadComponent: () => import('./features/profile/profile').then((m) => m.ProfileComponent),
        canActivate: [roleGuard(['Admin', 'Manager', 'Sales', 'User', 'SystemAdmin'])],
      },
      {
        path: 'categories',
        loadComponent: () => import('./features/categories/categories').then((m) => m.Categories),
        canActivate: [permissionGuard(PERMISSIONS.CATEGORIES.VIEW)],
      },
      {
        path: 'inventory',
        loadComponent: () => import('./features/inventory/inventory').then((m) => m.Inventory),
        canActivate: [
          permissionGuard([
            PERMISSIONS.INVENTORY.VIEW,
            PERMISSIONS.INVENTORY.VIEW_MOVEMENTS,
            PERMISSIONS.INVENTORY.ADJUST,
            PERMISSIONS.INVENTORY.ADD_STOCK,
            PERMISSIONS.INVENTORY.REMOVE_STOCK,
          ]),
        ],
      },
      {
        path: 'suppliers',
        loadComponent: () => import('./features/suppliers/suppliers').then((m) => m.Suppliers),
        canActivate: [permissionGuard(PERMISSIONS.SUPPLIERS.VIEW)],
      },
      {
        path: 'reports',
        loadComponent: () => import('./features/reports/reports').then((m) => m.Reports),
        canActivate: [
          permissionGuard([
            PERMISSIONS.REPORTS.VIEW_SALES,
            PERMISSIONS.REPORTS.VIEW_PURCHASES,
            PERMISSIONS.REPORTS.VIEW_INVENTORY,
            PERMISSIONS.REPORTS.VIEW_PROFIT,
          ]),
        ],
      },

      // ── User & Permission Management ─────────────────────────────
      {
        path: 'users',
        loadComponent: () => import('./features/users/users').then((m) => m.UsersComponent),
        canActivate: [permissionGuard(PERMISSIONS.USERS.VIEW)],
      },
      {
        path: 'users/add',
        loadComponent: () =>
          import('./features/users/add-user/add-user').then((m) => m.AddUserComponent),
        canActivate: [permissionGuard(PERMISSIONS.USERS.CREATE)],
      },
      {
        path: 'users/edit/:id',
        loadComponent: () =>
          import('./features/users/edit-user/edit-user').then((m) => m.EditUserComponent),
        canActivate: [permissionGuard(PERMISSIONS.USERS.EDIT)],
      },
      {
        path: 'permissions',
        loadComponent: () =>
          import('./features/permissions/permissions').then((m) => m.PermissionsComponent),
        canActivate: [permissionGuard(PERMISSIONS.USERS.MANAGE_PERMISSIONS)],
      },

      // ── Settings (personal preferences available to authenticated users) ──
      {
        path: 'settings',
        loadComponent: () => import('./features/settings/settings').then((m) => m.SettingsComponent),
        canActivate: [roleGuard(['Admin', 'Manager', 'Sales', 'User'])],
      },

      // ── Purchases ────────────────────────────────────────────────
      {
        path: 'purchases',
        loadComponent: () => import('./features/purchases/purchases').then((m) => m.Purchases),
        canActivate: [permissionGuard(PERMISSIONS.PURCHASES.VIEW)],
      },
      {
        path: 'purchases/new',
        loadComponent: () =>
          import('./features/purchases/purchase-form/purchase-form').then((m) => m.PurchaseFormComponent),
        canActivate: [permissionGuard(PERMISSIONS.PURCHASES.CREATE)],
      },
      {
        path: 'purchases/:id/edit',
        loadComponent: () =>
          import('./features/purchases/purchase-form/purchase-form').then((m) => m.PurchaseFormComponent),
        canActivate: [permissionGuard(PERMISSIONS.PURCHASES.EDIT)],
      },
      {
        path: 'purchases/:id',
        loadComponent: () =>
          import('./features/purchases/purchase-details/purchase-details').then(
            (m) => m.PurchaseDetailsComponent
          ),
        canActivate: [permissionGuard(PERMISSIONS.PURCHASES.VIEW)],
      },

      // ── Bottles ──────────────────────────────────────────────────
      {
        path: 'bottles',
        canActivate: [bottleManagementGuard],
        loadChildren: () => import('./features/bottles/bottles.routes').then((m) => m.BOTTLE_ROUTES),
      },

      // ── Independent Expense Tracking Module ──────────────────────
      {
        path: 'expenses',
        loadChildren: () => import('./features/expenses/expenses.routes').then((m) => m.EXPENSE_ROUTES),
      },

      // ── System Admin only ────────────────────────────────────────
      {
        path: 'system-admin/dashboard',
        loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard),
        canActivate: [roleGuard('SystemAdmin')],
      },
      {
        path: 'system-admin/companies',
        loadComponent: () => import('./features/system-admin/companies/companies').then((m) => m.Companies),
        canActivate: [roleGuard('SystemAdmin')],
      },
      {
        path: 'system-admin/companies/new',
        loadComponent: () => import('./features/system-admin/add-company/add-company').then((m) => m.AddCompanyComponent),
        canActivate: [roleGuard('SystemAdmin')],
      },
      {
        path: 'system-admin/companies/:id/users',
        loadComponent: () => import('./features/system-admin/company-users/company-users').then((m) => m.CompanyUsersComponent),
        canActivate: [roleGuard('SystemAdmin')],
      },
      {
        path: 'system-admin/companies/:id',
        loadComponent: () => import('./features/system-admin/company-details/company-details').then((m) => m.CompanyDetailsComponent),
        canActivate: [roleGuard('SystemAdmin')],
      },
      {
        path: 'system-admin/users',
        loadComponent: () => import('./features/system-admin/users/users').then((m) => m.SystemUsersComponent),
        canActivate: [roleGuard('SystemAdmin')],
      },
      {
        path: 'system-admin/activity',
        loadComponent: () => import('./features/system-admin/activity/activity').then((m) => m.SystemActivityComponent),
        canActivate: [roleGuard('SystemAdmin')],
      },
      {
        path: 'system-admin/settings',
        loadComponent: () => import('./features/system-admin/settings/settings').then((m) => m.SystemSettingsComponent),
        canActivate: [roleGuard('SystemAdmin')],
      },
    ],
  },

  // ── Fallback ─────────────────────────────────────────────────────
  { path: '**', redirectTo: 'dashboard' },
];
