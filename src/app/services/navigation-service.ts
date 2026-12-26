import { Injectable, inject } from '@angular/core';
import { TenantApiService } from './tenant';
import { PermissionStore } from '../store/permission.store';
import { PERMISSIONS } from '../constants/permissions';

export interface NavItem {
  label: string;
  path: string;
  icon: string;
  roles?: string[]; // undefined = all roles (used for SystemAdmin separation)
  permissions?: string[]; // any-of dynamic RBAC permission check
  description?: string;
  keywords?: string[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
  roles?: string[];
}

const ALL_NAV_GROUPS: NavGroup[] = [
  {
    label: 'Main',
    items: [
      { label: 'Dashboard', path: '/dashboard', icon: 'dashboard', permissions: [PERMISSIONS.REPORTS.VIEW_DASHBOARD], description: 'Main overview and analytics', keywords: ['home', 'start', 'overview'] },
      { label: 'Products', path: '/products', icon: 'inventory_2', permissions: [PERMISSIONS.PRODUCTS.VIEW], description: 'Manage inventory products', keywords: ['items', 'stock', 'goods'] },
      { label: 'Categories', path: '/categories', icon: 'category', permissions: [PERMISSIONS.CATEGORIES.VIEW], description: 'Product categories and classification', keywords: ['types', 'groups', 'classification'] },
      {
        label: 'Inventory',
        path: '/inventory',
        icon: 'tune',
        permissions: [
          PERMISSIONS.INVENTORY.VIEW,
          PERMISSIONS.INVENTORY.VIEW_MOVEMENTS,
          PERMISSIONS.INVENTORY.ADJUST,
          PERMISSIONS.INVENTORY.ADD_STOCK,
          PERMISSIONS.INVENTORY.REMOVE_STOCK,
        ],
        description: 'Stock levels and inventory adjustments',
        keywords: ['stock', 'levels', 'adjust'],
      },
    ],
  },
  {
    label: 'Bottle Management',
    roles: ['Admin', 'Manager', 'Sales', 'User'],
    items: [
      { label: 'Bottle Dashboard', path: '/bottles/dashboard', icon: 'speed', permissions: [PERMISSIONS.BOTTLES.VIEW_REPORTS], description: 'Bottle returns and overview', keywords: ['empty', 'returns', 'overview'] },
      { label: 'Bottle Types', path: '/bottles/types', icon: 'local_drink', permissions: [PERMISSIONS.BOTTLES.MANAGE_DEPOSITS], description: 'Manage bottle sizes and types', keywords: ['sizes', 'crates', 'glass'] },
      {
        label: 'Bottle Inventory',
        path: '/bottles/inventory',
        icon: 'inventory',
        permissions: [
          PERMISSIONS.BOTTLES.ADJUST,
          PERMISSIONS.BOTTLES.ADD_FULL,
          PERMISSIONS.BOTTLES.REMOVE_FULL,
        ],
        description: 'Bottle stock and tracking',
        keywords: ['stock', 'count'],
      },
      { label: 'Customer Bottles', path: '/bottles/customers', icon: 'people', permissions: [PERMISSIONS.BOTTLES.MANAGE_EMPTY, PERMISSIONS.BOTTLES.VIEW], description: 'Bottles currently with customers', keywords: ['held', 'pending', 'returns'] },
      { label: 'Bottle Transactions', path: '/bottles/transactions', icon: 'sync_alt', permissions: [PERMISSIONS.BOTTLES.VIEW], description: 'History of bottle movements', keywords: ['history', 'movements', 'logs'] },
      { label: 'Bottle Reports', path: '/bottles/reports', icon: 'bar_chart', permissions: [PERMISSIONS.BOTTLES.VIEW_REPORTS], description: 'Analytics for bottle returns', keywords: ['charts', 'analytics'] },
      { label: 'Bottle Settings', path: '/bottles/settings', icon: 'settings', permissions: [PERMISSIONS.BOTTLES.MANAGE_DEPOSITS], description: 'Bottle configuration, pricing, and rules', keywords: ['config', 'configuration', 'setup', 'deposit', 'policy'] },
    ],
  },
  {
    label: 'Transactions',
    items: [
      { label: 'POS Terminal', path: '/pos', icon: 'storefront', permissions: [PERMISSIONS.SALES.CREATE], description: 'Point of Sale terminal for making sales', keywords: ['sell', 'cash register', 'checkout', 'till'] },
      { label: 'Sales History', path: '/sales-history', icon: 'receipt_long', permissions: [PERMISSIONS.SALES.VIEW], description: 'Past sales and receipts', keywords: ['receipts', 'past', 'history'] },
      { label: 'Payment Verification', path: '/payments/verification', icon: 'verified_user', permissions: [PERMISSIONS.PAYMENTS.VERIFY, PERMISSIONS.PAYMENTS.MANAGE], description: 'Verify customer payments and manage receiving destinations', keywords: ['payment', 'verification', 'verify', 'telebirr', 'bank', 'transfer'] },
      { label: 'Customers', path: '/customers', icon: 'people', permissions: [PERMISSIONS.CUSTOMERS.VIEW], description: 'Manage customer accounts', keywords: ['clients', 'buyers', 'accounts'] },
      { label: 'Suppliers', path: '/suppliers', icon: 'local_shipping', permissions: [PERMISSIONS.SUPPLIERS.VIEW], description: 'Manage vendors and suppliers', keywords: ['vendors', 'distributors'] },
      { label: 'Purchases', path: '/purchases', icon: 'local_mall', permissions: [PERMISSIONS.PURCHASES.VIEW], description: 'Incoming stock and purchase orders', keywords: ['buy', 'restock', 'orders', 'stock in'] },
    ],
  },
  {
    label: 'Expense Tracker',
    roles: ['Admin', 'Manager', 'Sales', 'User'],
    items: [
      { label: 'Expense Dashboard', path: '/expenses/dashboard', icon: 'insights', permissions: [PERMISSIONS.EXPENSES.VIEW], description: 'Your personal expense summaries and trends', keywords: ['expense', 'spending', 'cost', 'dashboard'] },
      { label: 'All Expenses', path: '/expenses/list', icon: 'receipt_long', permissions: [PERMISSIONS.EXPENSES.VIEW], description: 'View, search, and manage your expenses', keywords: ['expense', 'bills', 'payments', 'receipts'] },
      { label: 'Add Expense', path: '/expenses/new', icon: 'add_circle_outline', permissions: [PERMISSIONS.EXPENSES.CREATE], description: 'Record a new personal expense', keywords: ['new expense', 'record', 'bill'] },
      { label: 'Expense Categories', path: '/expenses/categories', icon: 'category', permissions: [PERMISSIONS.EXPENSES.MANAGE_CATEGORIES], description: 'Manage your custom expense categories', keywords: ['expense', 'category'] },
      { label: 'Payment Methods', path: '/expenses/payment-methods', icon: 'account_balance_wallet', permissions: [PERMISSIONS.EXPENSES.MANAGE_PAYMENT_METHODS], description: 'Configure your payment methods', keywords: ['cash', 'telebirr', 'cbe', 'bank', 'card'] },
      { label: 'Recurring Expenses', path: '/expenses/recurring', icon: 'autorenew', permissions: [PERMISSIONS.EXPENSES.MANAGE_RECURRING], description: 'Your automated recurring expense rules', keywords: ['rent', 'subscription', 'recurring', 'salaries'] },
      { label: 'Expense Budgets', path: '/expenses/budgets', icon: 'savings', permissions: [PERMISSIONS.EXPENSES.MANAGE_BUDGETS], description: 'Track your spending against budgets', keywords: ['budget', 'limit', 'alert'] },
      { label: 'Expense Reports', path: '/expenses/reports', icon: 'analytics', permissions: [PERMISSIONS.EXPENSES.VIEW_REPORTS], description: 'Your expense analytics and exports', keywords: ['expense report', 'export', 'pdf', 'csv'] },
      { label: 'Expense Settings', path: '/expenses/settings', icon: 'tune', permissions: [PERMISSIONS.EXPENSES.MANAGE_SETTINGS], description: 'Your personal expense preferences', keywords: ['expense settings', 'threshold'] },
    ],
  },
  {
    label: 'Analytics',
    items: [
      {
        label: 'Reports',
        path: '/reports',
        icon: 'bar_chart',
        permissions: [
          PERMISSIONS.REPORTS.VIEW_PURCHASES,
          PERMISSIONS.REPORTS.VIEW_INVENTORY,
          PERMISSIONS.REPORTS.VIEW_PROFIT,
        ],
        description: 'Sales and inventory reports',
        keywords: ['analytics', 'charts', 'graphs', 'statistics'],
      },
    ],
  },
  {
    label: 'Administration',
    roles: ['Admin', 'Manager', 'Sales', 'User'],
    items: [
      { label: 'Users', path: '/users', icon: 'manage_accounts', permissions: [PERMISSIONS.USERS.VIEW], description: 'Manage system users and access', keywords: ['employees', 'staff', 'access', 'roles'] },
      { label: 'Permissions', path: '/permissions', icon: 'security', permissions: [PERMISSIONS.USERS.MANAGE_PERMISSIONS], description: 'Dynamic role and user permissions', keywords: ['rbac', 'permissions', 'roles', 'access', 'overrides', 'audit'] },
      { label: 'Settings', path: '/settings', icon: 'settings', roles: ['Admin', 'Manager', 'Sales', 'User'], description: 'System configurations, company details, preferences', keywords: ['config', 'configuration', 'setup', 'preferences', 'company', 'system'] },
    ],
  },
  {
    label: 'System Admin',
    roles: ['SystemAdmin'],
    items: [
      { label: 'Dashboard', path: '/system-admin/dashboard', icon: 'dashboard', roles: ['SystemAdmin'], description: 'Global system overview', keywords: ['overview', 'stats'] },
      { label: 'Companies', path: '/system-admin/companies', icon: 'business', roles: ['SystemAdmin'], description: 'Manage tenants and companies', keywords: ['tenants', 'organizations'] },
      { label: 'Users', path: '/system-admin/users', icon: 'manage_accounts', roles: ['SystemAdmin'], description: 'Global user management', keywords: ['global', 'accounts'] },
      { label: 'Permissions', path: '/permissions', icon: 'security', roles: ['SystemAdmin'], description: 'Global role & user permissions', keywords: ['rbac', 'permissions', 'roles', 'audit'] },
      { label: 'Activity', path: '/system-admin/activity', icon: 'local_activity', roles: ['SystemAdmin'], description: 'Global system logs', keywords: ['logs', 'audit', 'history'] },
      { label: 'Settings', path: '/system-admin/settings', icon: 'settings', roles: ['SystemAdmin'], description: 'Global system configurations', keywords: ['config', 'configuration', 'setup', 'global'] },
    ],
  },
];

const EXTRA_SEARCH_ITEMS: NavItem[] = [
  { label: 'My Profile', path: '/profile', icon: 'person', description: 'Manage your personal account and preferences', keywords: ['account', 'password', 'avatar', 'personal', 'settings'] },
  { label: 'Add Product', path: '/add-products', icon: 'add_circle', permissions: [PERMISSIONS.PRODUCTS.CREATE], description: 'Create a new inventory product', keywords: ['new', 'create', 'inventory', 'item'] },
  { label: 'New Purchase', path: '/purchases/new', icon: 'add_shopping_cart', permissions: [PERMISSIONS.PURCHASES.CREATE], description: 'Record a new supplier purchase', keywords: ['buy', 'restock', 'stock in', 'supplier'] },
  { label: 'Add Company', path: '/system-admin/companies/new', icon: 'business', roles: ['SystemAdmin'], description: 'Create a new tenant company', keywords: ['new', 'create', 'tenant'] },
];

const routeTitleMap: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/bottles/dashboard': 'Bottle Dashboard',
  '/bottles/types': 'Bottle Types',
  '/bottles/inventory': 'Bottle Inventory',
  '/bottles/customers': 'Customer Bottles',
  '/bottles/transactions': 'Bottle Transactions',
  '/bottles/reports': 'Bottle Reports',
  '/bottles/settings': 'Bottle Settings',
  '/products': 'Products',
  '/add-products': 'Add Product',
  '/categories': 'Categories',
  '/inventory': 'Inventory',
  '/pos': 'POS Terminal',
  '/sales-history': 'Sales History',
  '/payments/verification': 'Payment Verification',
  '/sales': 'POS Terminal',
  '/purchases': 'Purchases',
  '/customers': 'Customers',
  '/suppliers': 'Suppliers',
  '/reports': 'Reports',
  '/settings': 'Settings',
  '/users': 'User Management',
  '/permissions': 'Permission Management',
  '/profile': 'My Profile',
  '/unauthorized': 'Access Denied',
  '/system-admin/dashboard': 'System Dashboard',
  '/system-admin/companies': 'Companies',
  '/system-admin/companies/new': 'Add Company',
  '/system-admin/users': 'System Users',
  '/system-admin/activity': 'System Activity',
  '/system-admin/settings': 'System Settings',
  '/expenses/dashboard': 'Expense Dashboard',
  '/expenses/list': 'All Expenses',
  '/expenses/new': 'Add Expense',
  '/expenses/categories': 'Expense Categories',
  '/expenses/payment-methods': 'Expense Payment Methods',
  '/expenses/recurring': 'Recurring Expenses',
  '/expenses/budgets': 'Expense Budgets',
  '/expenses/reports': 'Expense Reports',
  '/expenses/settings': 'Expense Settings',
};

@Injectable({ providedIn: 'root' })
export class NavigationService {
  private tenantService = inject(TenantApiService);
  private permissionStore = inject(PermissionStore);

  /**
   * Returns nav groups filtered by role (for SystemAdmin separation) and
   * live effective permissions from PermissionStore.
   * Falls back to legacy role visibility only while permissions are not yet loaded.
   */
  getNavGroups(role?: string): NavGroup[] {
    const normalizedRole = role?.toLowerCase() ?? '';
    const isBottleEnabled = this.tenantService.isBottleManagementEnabled();
    const permsLoaded = this.permissionStore.isLoaded();

    return ALL_NAV_GROUPS
      .filter((group) => {
        if (group.label === 'Bottle Management' && !isBottleEnabled) {
          return false;
        }
        if (!group.roles) {
          return normalizedRole !== 'systemadmin';
        }
        return group.roles.some((r) => r.toLowerCase() === normalizedRole);
      })
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => this.isItemVisible(item, normalizedRole, permsLoaded)),
      }))
      .filter((group) => group.items.length > 0);
  }

  private isItemVisible(item: NavItem, normalizedRole: string, permsLoaded: boolean): boolean {
    if (normalizedRole === 'systemadmin') {
      return !!item.roles?.some((r) => r.toLowerCase() === 'systemadmin');
    }

    if (item.roles && !item.roles.some((r) => r.toLowerCase() === normalizedRole)) {
      return false;
    }

    if (item.permissions && item.permissions.length > 0 && permsLoaded) {
      return this.permissionStore.canAny(item.permissions);
    }

    // Fallback before permissions finish loading so existing shell tests and initial paint behave cleanly
    if (item.path === '/permissions' || item.path === '/users') {
      return normalizedRole === 'admin';
    }
    if (
      item.path === '/inventory' ||
      item.path === '/purchases' ||
      item.path === '/reports' ||
      item.path === '/bottles/dashboard' ||
      item.path === '/bottles/types' ||
      item.path === '/bottles/inventory' ||
      item.path === '/bottles/reports' ||
      item.path === '/bottles/settings'
    ) {
      return normalizedRole === 'admin' || normalizedRole === 'manager';
    }
    return true;
  }

  /**
   * Returns searchable features filtered by user role and live effective permissions.
   */
  getSearchableItems(role?: string): NavItem[] {
    const navGroups = this.getNavGroups(role);
    const navItems = navGroups.flatMap((g) => g.items);

    const normalizedRole = role?.toLowerCase() ?? '';
    const permsLoaded = this.permissionStore.isLoaded();
    const extraItems = EXTRA_SEARCH_ITEMS.filter((item) =>
      this.isItemVisible(item, normalizedRole, permsLoaded)
    );

    return [...navItems, ...extraItems];
  }

  getTitleForUrl(url: string): string {
    const path = url.split('?')[0];
    if (routeTitleMap[path]) return routeTitleMap[path];
    if (/^\/products\/[^/]+\/edit$/.test(path)) return 'Edit Product';
    if (/^\/products\/[^/]+$/.test(path)) return 'Product Details';
    if (path === '/purchases/new') return 'New Purchase';
    if (/^\/purchases\/[^/]+\/edit$/.test(path)) return 'Edit Purchase';
    if (/^\/purchases\/[^/]+$/.test(path)) return 'Purchase Details';
    if (/^\/expenses\/[^/]+\/edit$/.test(path)) return 'Edit Expense';
    if (/^\/expenses\/[^/]+$/.test(path)) return 'Expense Details';
    if (/^\/system-admin\/companies\/new$/.test(path)) return 'Add Company';
    if (/^\/system-admin\/companies\/[^/]+\/users$/.test(path)) return 'Company Users';
    if (/^\/system-admin\/companies\/[^/]+$/.test(path)) return 'Company Details';
    return this.formatTitle(url);
  }

  private formatTitle(url: string): string {
    const segment = url.split('/').filter(Boolean).pop() || 'Dashboard';
    return segment.charAt(0).toUpperCase() + segment.slice(1).replace(/-/g, ' ');
  }
}
