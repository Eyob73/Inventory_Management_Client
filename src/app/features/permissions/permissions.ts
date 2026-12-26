import {
  Component,
  OnInit,
  inject,
  signal,
  computed,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';

// Angular Material
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatChipsModule } from '@angular/material/chips';
import { MatTabsModule } from '@angular/material/tabs';

import { PermissionApiService } from '../../services/permission.service';
import { PermissionStore } from '../../store/permission.store';
import { AuthStore } from '../../store/auth.store';
import { PERMISSIONS } from '../../constants/permissions';
import {
  PermissionAuditLog,
  PermissionCategoryGroup,
  PermissionOverrideState,
  RolePermissionItem,
  RolePermissionsDto,
  UserPermissionDetail,
  UserPermissionEntry,
  UserPermissionSummary,
} from '../../models/permission.model';
import { TableSkeleton, TableSkeletonColumn } from '../../ui/table-skeleton/table-skeleton';

interface GroupedUserPermissions {
  category: string;
  categoryKey: string;
  categoryOrder: number;
  items: UserPermissionEntry[];
  effectiveCount: number;
  overrideCount: number;
}

interface GroupedRolePermissions {
  category: string;
  categoryKey: string;
  categoryOrder: number;
  items: RolePermissionItem[];
  grantedCount: number;
}

@Component({
  selector: 'app-permissions',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    DatePipe,
    MatIconModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatTooltipModule,
    MatPaginatorModule,
    MatSlideToggleModule,
    MatSnackBarModule,
    MatProgressSpinnerModule,
    MatChipsModule,
    MatTabsModule,
    TableSkeleton,
  ],
  templateUrl: './permissions.html',
  styleUrl: './permissions.scss',
})
export class PermissionsComponent implements OnInit {
  private api = inject(PermissionApiService);
  private permissionStore = inject(PermissionStore);
  private authStore = inject(AuthStore);
  private snackBar = inject(MatSnackBar);
  private route = inject(ActivatedRoute);

  activeTabIndex = signal(0);
  error = signal<string | null>(null);

  // Catalog (used for permission filter dropdown)
  catalog = signal<PermissionCategoryGroup[]>([]);
  flatPermissions = computed(() =>
    this.catalog().flatMap((g) => g.permissions)
  );
  totalCatalogCount = computed(() => this.flatPermissions().length);

  // ── Tab 1: Users & Individual Overrides ──────────────────────────
  users = signal<UserPermissionSummary[]>([]);
  usersTotal = signal(0);
  usersPage = signal(1);
  usersPageSize = signal(10);
  usersLoading = signal(false);

  userSearch = signal('');
  roleFilter = signal('');
  permissionFilter = signal('');

  selectedUserId = signal<string | null>(null);
  selectedUser = signal<UserPermissionDetail | null>(null);
  userDetailLoading = signal(false);
  userSaving = signal(false);
  userPermSearch = signal('');
  userPermMode = signal<'all' | 'overrides' | 'effective'>('all');
  userChangeReason = signal('');
  showEffectiveSummary = signal(false);
  pendingUserChanges = signal<Record<string, PermissionOverrideState>>({});
  pendingRoleSelection = signal<string>('');
  roleAssignSaving = signal(false);

  collapsedUserCategories = signal<Record<string, boolean>>({});
  collapsedRoleCategories = signal<Record<string, boolean>>({});

  readonly userPendingCount = computed(
    () => Object.keys(this.pendingUserChanges()).length
  );

  readonly canAssignRoles = computed(
    () =>
      this.permissionStore.can(PERMISSIONS.USERS.ASSIGN_ROLES) &&
      (this.selectedUser()?.canAssignRole ?? false)
  );

  readonly availableAssignableRoles = computed(() => {
    const names = this.roles()
      .filter((r) => !r.isImmutable)
      .map((r) => r.roleName);
    return names.length > 0 ? names : ['Admin', 'Manager', 'Sales', 'User'];
  });

  readonly userRoleNamesForFilter = computed(() => {
    const names = this.roles().map((r) => r.roleName);
    return names.length > 0 ? names : ['Admin', 'Manager', 'Sales', 'User'];
  });

  readonly groupedUserPermissions = computed<GroupedUserPermissions[]>(() => {
    const detail = this.selectedUser();
    if (!detail) return [];

    const draft = this.pendingUserChanges();
    const search = this.userPermSearch().trim().toLowerCase();
    const mode = this.userPermMode();

    const groups = new Map<string, GroupedUserPermissions>();

    for (const entry of detail.permissions) {
      const effectiveState = draft[entry.permissionCode] ?? entry.overrideState;
      const effectiveGranted =
        effectiveState === 'Grant'
          ? true
          : effectiveState === 'Revoke'
            ? false
            : entry.inheritedFromRole;

      if (mode === 'overrides' && effectiveState === 'Inherit') continue;
      if (mode === 'effective' && !effectiveGranted) continue;

      if (
        search &&
        !entry.name.toLowerCase().includes(search) &&
        !entry.permissionCode.toLowerCase().includes(search) &&
        !entry.description.toLowerCase().includes(search) &&
        !entry.category.toLowerCase().includes(search)
      ) {
        continue;
      }

      if (!groups.has(entry.categoryKey)) {
        groups.set(entry.categoryKey, {
          category: entry.category,
          categoryKey: entry.categoryKey,
          categoryOrder: entry.categoryOrder,
          items: [],
          effectiveCount: 0,
          overrideCount: 0,
        });
      }

      const grp = groups.get(entry.categoryKey)!;
      grp.items.push(entry);
      if (effectiveGranted) grp.effectiveCount++;
      if (effectiveState !== 'Inherit') grp.overrideCount++;
    }

    return Array.from(groups.values()).sort(
      (a, b) => a.categoryOrder - b.categoryOrder
    );
  });

  readonly effectiveUserPermissionNames = computed(() => {
    const detail = this.selectedUser();
    if (!detail) return [];
    const draft = this.pendingUserChanges();
    return detail.permissions
      .filter((e) => {
        const state = draft[e.permissionCode] ?? e.overrideState;
        return state === 'Grant'
          ? true
          : state === 'Revoke'
            ? false
            : e.inheritedFromRole;
      })
      .map((e) => e);
  });

  // ── Tab 2: Role Default Permissions ──────────────────────────────
  roles = signal<RolePermissionsDto[]>([]);
  rolesLoading = signal(false);
  selectedRoleId = signal<string | null>(null);
  rolePermSearch = signal('');
  roleChangeReason = signal('');
  roleSaving = signal(false);
  pendingRoleChanges = signal<Record<string, boolean>>({});

  readonly selectedRole = computed<RolePermissionsDto | null>(() => {
    const id = this.selectedRoleId();
    return this.roles().find((r) => r.roleId === id) ?? null;
  });

  readonly rolePendingCount = computed(
    () => Object.keys(this.pendingRoleChanges()).length
  );

  readonly groupedRolePermissions = computed<GroupedRolePermissions[]>(() => {
    const role = this.selectedRole();
    if (!role) return [];

    const draft = this.pendingRoleChanges();
    const search = this.rolePermSearch().trim().toLowerCase();
    const groups = new Map<string, GroupedRolePermissions>();

    for (const item of role.permissions) {
      if (
        search &&
        !item.name.toLowerCase().includes(search) &&
        !item.permissionCode.toLowerCase().includes(search) &&
        !item.description.toLowerCase().includes(search) &&
        !item.category.toLowerCase().includes(search)
      ) {
        continue;
      }

      if (!groups.has(item.categoryKey)) {
        groups.set(item.categoryKey, {
          category: item.category,
          categoryKey: item.categoryKey,
          categoryOrder: item.categoryOrder,
          items: [],
          grantedCount: 0,
        });
      }

      const grp = groups.get(item.categoryKey)!;
      grp.items.push(item);
      const granted = draft[item.permissionCode] ?? item.isGranted;
      if (granted) grp.grantedCount++;
    }

    return Array.from(groups.values()).sort(
      (a, b) => a.categoryOrder - b.categoryOrder
    );
  });

  // ── Tab 3: Audit Logs ────────────────────────────────────────────
  auditLogs = signal<PermissionAuditLog[]>([]);
  auditTotal = signal(0);
  auditPage = signal(1);
  auditPageSize = signal(15);
  auditLoading = signal(false);
  auditSearch = signal('');
  auditPermFilter = signal('');
  auditLoadedOnce = false;

  readonly auditSkeletonColumns: TableSkeletonColumn[] = [
    { width: '16%' },
    { width: '16%' },
    { width: '12%' },
    { width: '16%' },
    { width: '18%' },
    { width: '22%' },
  ];

  // Top summary stats
  readonly usersWithOverridesCount = computed(
    () =>
      this.users().filter(
        (u) => u.grantedOverridesCount > 0 || u.revokedOverridesCount > 0
      ).length
  );

  ngOnInit(): void {
    this.loadCatalog();
    this.loadRoles();
    this.loadUsers();

    const preselectId = this.route.snapshot.queryParamMap.get('userId');
    if (preselectId) {
      this.selectUser(preselectId);
    }
  }

  onTabChange(index: number): void {
    this.activeTabIndex.set(index);
    if (index === 2 && !this.auditLoadedOnce) {
      this.loadAuditLogs();
    }
  }

  // ── Data Loaders ─────────────────────────────────────────────────
  loadCatalog(): void {
    this.api.getCatalog().subscribe({
      next: (groups) => this.catalog.set(groups),
      error: (err) => this.showError(err?.message || 'Failed to load permission catalog.'),
    });
  }

  loadRoles(): void {
    this.rolesLoading.set(true);
    this.api.getRoles().subscribe({
      next: (roles) => {
        this.roles.set(roles);
        this.rolesLoading.set(false);
        if (!this.selectedRoleId() && roles.length > 0) {
          const salesRole = roles.find((r) => r.roleName.toLowerCase() === 'sales');
          this.selectedRoleId.set((salesRole ?? roles[0]).roleId);
        }
      },
      error: (err) => {
        this.rolesLoading.set(false);
        this.showError(err?.message || 'Failed to load role permissions.');
      },
    });
  }

  loadUsers(page = this.usersPage()): void {
    this.usersPage.set(page);
    this.usersLoading.set(true);
    this.api
      .getUsers({
        page,
        pageSize: this.usersPageSize(),
        search: this.userSearch().trim() || undefined,
        role: this.roleFilter() || undefined,
        permission: this.permissionFilter() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.users.set(res.items ?? []);
          this.usersTotal.set(res.totalCount ?? 0);
          this.usersLoading.set(false);

          if (!this.selectedUserId() && res.items?.length > 0) {
            this.selectUser(res.items[0].id);
          }
        },
        error: (err) => {
          this.usersLoading.set(false);
          this.showError(err?.message || 'Failed to load users.');
        },
      });
  }

  onUsersPageChange(event: PageEvent): void {
    this.usersPageSize.set(event.pageSize);
    this.loadUsers(event.pageIndex + 1);
  }

  clearUserFilters(): void {
    this.userSearch.set('');
    this.roleFilter.set('');
    this.permissionFilter.set('');
    this.loadUsers(1);
  }

  selectUser(userId: string): void {
    this.selectedUserId.set(userId);
    this.pendingUserChanges.set({});
    this.userChangeReason.set('');
    this.userDetailLoading.set(true);
    this.error.set(null);

    this.api.getUserPermissions(userId).subscribe({
      next: (detail) => {
        this.selectedUser.set(detail);
        this.pendingRoleSelection.set(detail.roles?.[0] ?? 'User');
        this.userDetailLoading.set(false);
      },
      error: (err) => {
        this.userDetailLoading.set(false);
        this.showError(err?.message || 'Failed to load user permissions.');
      },
    });
  }

  // ── User Permission Editing ──────────────────────────────────────
  getEffectiveOverrideState(entry: UserPermissionEntry): PermissionOverrideState {
    return this.pendingUserChanges()[entry.permissionCode] ?? entry.overrideState;
  }

  getEffectiveGranted(entry: UserPermissionEntry): boolean {
    const state = this.getEffectiveOverrideState(entry);
    if (state === 'Grant') return true;
    if (state === 'Revoke') return false;
    return entry.inheritedFromRole;
  }

  isUserPermissionDirty(code: string): boolean {
    return Object.prototype.hasOwnProperty.call(this.pendingUserChanges(), code);
  }

  setUserPermissionState(entry: UserPermissionEntry, state: PermissionOverrideState): void {
    const user = this.selectedUser();
    if (!user || !user.canEdit) return;

    this.pendingUserChanges.update((current) => {
      const next = { ...current };
      if (state === entry.overrideState) {
        delete next[entry.permissionCode];
      } else {
        next[entry.permissionCode] = state;
      }
      return next;
    });
  }

  discardUserChanges(): void {
    this.pendingUserChanges.set({});
    this.userChangeReason.set('');
  }

  saveUserChanges(): void {
    const user = this.selectedUser();
    const draft = this.pendingUserChanges();
    const codes = Object.keys(draft);
    if (!user || codes.length === 0 || this.userSaving()) return;

    this.userSaving.set(true);
    const changes = codes.map((code) => ({
      permissionCode: code,
      state: draft[code],
    }));

    this.api
      .updateUserPermissions(user.id, {
        changes,
        reason: this.userChangeReason().trim() || undefined,
      })
      .subscribe({
        next: (updated) => {
          this.selectedUser.set(updated);
          this.pendingUserChanges.set({});
          this.userChangeReason.set('');
          this.userSaving.set(false);
          this.snackBar.open(
            `Saved ${changes.length} permission change(s) for ${updated.fullName}.`,
            'Close',
            { duration: 3500 }
          );
          this.loadUsers(this.usersPage());
          this.auditLoadedOnce = false;
          if (updated.id === this.authStore.user()?.id) {
            this.permissionStore.refreshSilently();
          }
        },
        error: (err) => {
          this.userSaving.set(false);
          this.showError(err?.message || 'Failed to save user permissions.');
        },
      });
  }

  assignRole(): void {
    const user = this.selectedUser();
    const role = this.pendingRoleSelection();
    if (!user || !role || role === user.roles?.[0] || this.roleAssignSaving()) return;

    this.roleAssignSaving.set(true);
    this.api
      .assignUserRole(user.id, role, this.userChangeReason().trim() || undefined)
      .subscribe({
        next: (updated) => {
          this.selectedUser.set(updated);
          this.pendingRoleSelection.set(updated.roles?.[0] ?? role);
          this.pendingUserChanges.set({});
          this.roleAssignSaving.set(false);
          this.snackBar.open(
            `Assigned role "${role}" to ${updated.fullName}.`,
            'Close',
            { duration: 3500 }
          );
          this.loadUsers(this.usersPage());
          this.loadRoles();
          this.auditLoadedOnce = false;
        },
        error: (err) => {
          this.roleAssignSaving.set(false);
          this.showError(err?.message || 'Failed to assign role.');
        },
      });
  }

  toggleUserCategory(key: string): void {
    this.collapsedUserCategories.update((map) => ({
      ...map,
      [key]: !map[key],
    }));
  }

  isUserCategoryCollapsed(key: string): boolean {
    return !!this.collapsedUserCategories()[key];
  }

  // ── Role Permission Editing ──────────────────────────────────────
  selectRole(roleId: string): void {
    this.selectedRoleId.set(roleId);
    this.pendingRoleChanges.set({});
    this.roleChangeReason.set('');
  }

  getEffectiveRoleGranted(item: RolePermissionItem): boolean {
    const draft = this.pendingRoleChanges();
    return Object.prototype.hasOwnProperty.call(draft, item.permissionCode)
      ? draft[item.permissionCode]
      : item.isGranted;
  }

  isRolePermissionDirty(code: string): boolean {
    return Object.prototype.hasOwnProperty.call(this.pendingRoleChanges(), code);
  }

  toggleRolePermission(item: RolePermissionItem, nextGranted: boolean): void {
    const role = this.selectedRole();
    if (!role || role.isImmutable || (item.isProtected && !nextGranted)) return;

    this.pendingRoleChanges.update((current) => {
      const next = { ...current };
      if (nextGranted === item.isGranted) {
        delete next[item.permissionCode];
      } else {
        next[item.permissionCode] = nextGranted;
      }
      return next;
    });
  }

  discardRoleChanges(): void {
    this.pendingRoleChanges.set({});
    this.roleChangeReason.set('');
  }

  saveRoleChanges(): void {
    const role = this.selectedRole();
    const draft = this.pendingRoleChanges();
    const codes = Object.keys(draft);
    if (!role || role.isImmutable || codes.length === 0 || this.roleSaving()) return;

    this.roleSaving.set(true);
    const changes = codes.map((code) => ({
      permissionCode: code,
      isGranted: draft[code],
    }));

    this.api
      .updateRolePermissions(role.roleId, {
        changes,
        reason: this.roleChangeReason().trim() || undefined,
      })
      .subscribe({
        next: (updatedRole) => {
          this.roles.update((list) =>
            list.map((r) => (r.roleId === updatedRole.roleId ? updatedRole : r))
          );
          this.pendingRoleChanges.set({});
          this.roleChangeReason.set('');
          this.roleSaving.set(false);
          this.snackBar.open(
            `Updated ${changes.length} default permission(s) for role "${updatedRole.roleName}".`,
            'Close',
            { duration: 3500 }
          );
          this.permissionStore.refreshSilently();
          if (this.selectedUserId()) {
            this.selectUser(this.selectedUserId()!);
          }
          this.loadUsers(this.usersPage());
          this.auditLoadedOnce = false;
        },
        error: (err) => {
          this.roleSaving.set(false);
          this.showError(err?.message || 'Failed to save role permissions.');
        },
      });
  }

  toggleRoleCategory(key: string): void {
    this.collapsedRoleCategories.update((map) => ({
      ...map,
      [key]: !map[key],
    }));
  }

  isRoleCategoryCollapsed(key: string): boolean {
    return !!this.collapsedRoleCategories()[key];
  }

  // ── Audit Logs ───────────────────────────────────────────────────
  loadAuditLogs(page = this.auditPage()): void {
    this.auditPage.set(page);
    this.auditLoading.set(true);
    this.auditLoadedOnce = true;

    this.api
      .getAuditLogs({
        page,
        pageSize: this.auditPageSize(),
        search: this.auditSearch().trim() || undefined,
        permissionCode: this.auditPermFilter() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.auditLogs.set(res.items ?? []);
          this.auditTotal.set(res.totalCount ?? 0);
          this.auditLoading.set(false);
        },
        error: (err) => {
          this.auditLoading.set(false);
          this.showError(err?.message || 'Failed to load audit logs.');
        },
      });
  }

  onAuditPageChange(event: PageEvent): void {
    this.auditPageSize.set(event.pageSize);
    this.loadAuditLogs(event.pageIndex + 1);
  }

  clearAuditFilters(): void {
    this.auditSearch.set('');
    this.auditPermFilter.set('');
    this.loadAuditLogs(1);
  }

  // ── Helpers ──────────────────────────────────────────────────────
  getUserInitials(user: { firstName?: string; lastName?: string; fullName?: string; email?: string }): string {
    if (user.firstName || user.lastName) {
      return `${(user.firstName || '').charAt(0)}${(user.lastName || '').charAt(0)}`.toUpperCase() || 'U';
    }
    const label = user.fullName || user.email || 'U';
    return label.slice(0, 2).toUpperCase();
  }

  getActionBadgeClass(action: string): string {
    const a = (action || '').toLowerCase();
    if (a.includes('grant')) return 'audit-badge--grant';
    if (a.includes('revoke')) return 'audit-badge--revoke';
    if (a.includes('roleassigned')) return 'audit-badge--role';
    return 'audit-badge--inherit';
  }

  dismissError(): void {
    this.error.set(null);
  }

  private showError(msg: string): void {
    this.error.set(msg);
    this.snackBar.open(msg, 'Close', { duration: 4500 });
  }
}

