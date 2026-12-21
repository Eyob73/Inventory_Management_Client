import { Routes } from '@angular/router';
import { roleGuard } from '../../guards/role.guard';

const TENANT_USER_ROLES = ['Admin', 'Manager', 'Sales', 'User'];

export const EXPENSE_ROUTES: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  {
    path: 'dashboard',
    canActivate: [roleGuard(TENANT_USER_ROLES)],
    loadComponent: () => import('./pages/expense-dashboard/expense-dashboard').then((m) => m.ExpenseDashboardComponent),
  },
  {
    path: 'list',
    canActivate: [roleGuard(TENANT_USER_ROLES)],
    loadComponent: () => import('./pages/expense-list/expense-list').then((m) => m.ExpenseListComponent),
  },
  {
    path: 'new',
    canActivate: [roleGuard(TENANT_USER_ROLES)],
    loadComponent: () => import('./pages/expense-form/expense-form').then((m) => m.ExpenseFormComponent),
  },
  {
    path: 'categories',
    canActivate: [roleGuard(TENANT_USER_ROLES)],
    loadComponent: () => import('./pages/expense-categories/expense-categories').then((m) => m.ExpenseCategoriesComponent),
  },
  {
    path: 'payment-methods',
    canActivate: [roleGuard(TENANT_USER_ROLES)],
    loadComponent: () => import('./pages/expense-payment-methods/expense-payment-methods').then((m) => m.ExpensePaymentMethodsComponent),
  },
  {
    path: 'recurring',
    canActivate: [roleGuard(TENANT_USER_ROLES)],
    loadComponent: () => import('./pages/recurring-expenses/recurring-expenses').then((m) => m.RecurringExpensesComponent),
  },
  {
    path: 'budgets',
    canActivate: [roleGuard(TENANT_USER_ROLES)],
    loadComponent: () => import('./pages/expense-budgets/expense-budgets').then((m) => m.ExpenseBudgetsComponent),
  },
  {
    path: 'reports',
    canActivate: [roleGuard(TENANT_USER_ROLES)],
    loadComponent: () => import('./pages/expense-reports/expense-reports').then((m) => m.ExpenseReportsComponent),
  },
  {
    path: 'settings',
    canActivate: [roleGuard(TENANT_USER_ROLES)],
    loadComponent: () => import('./pages/expense-settings/expense-settings').then((m) => m.ExpenseSettingsComponent),
  },
  {
    path: ':id/edit',
    canActivate: [roleGuard(TENANT_USER_ROLES)],
    loadComponent: () => import('./pages/expense-form/expense-form').then((m) => m.ExpenseFormComponent),
  },
  {
    path: ':id',
    canActivate: [roleGuard(TENANT_USER_ROLES)],
    loadComponent: () => import('./pages/expense-details/expense-details').then((m) => m.ExpenseDetailsComponent),
  },
];
