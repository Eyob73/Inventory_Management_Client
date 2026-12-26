import { Component, inject, signal, OnInit, ViewChild, effect, computed } from '@angular/core';
import {  CommonModule } from '@angular/common';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatSortModule, MatSort } from '@angular/material/sort';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { Router } from '@angular/router';
import { TableSkeleton, TableSkeletonColumn } from '../../ui/table-skeleton/table-skeleton';
import { UserService, SystemUser } from '../../services/user.service';
import { UserStore } from '../../store/users.store';
import { PermissionStore } from '../../store/permission.store';
import { PERMISSIONS } from '../../constants/permissions';
import { ConfirmDialogService } from '../../ui/confirm-dialog/confirm-dialog.service';
import { DataViewComponent, DataViewCardField, DataViewAction } from '../../shared/components/data-view/data-view.component';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatIconModule,
    MatButtonModule,
    MatTooltipModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatTableModule,
    MatSortModule,
    MatPaginatorModule,
    TableSkeleton, 
    TranslocoDirective,
    DataViewComponent
  ],
  templateUrl: './users.html',
  styleUrl: './users.scss',
})
export class UsersComponent implements OnInit {
  private translocoService = inject(TranslocoService);
  readonly store = inject(UserStore);
  private permissionStore = inject(PermissionStore);
  private userService = inject(UserService);

  readonly canCreateUser = computed(() => this.permissionStore.can(PERMISSIONS.USERS.CREATE));
  readonly canEditUser = computed(() => this.permissionStore.can(PERMISSIONS.USERS.EDIT));
  readonly canDeactivateUser = computed(() => this.permissionStore.can(PERMISSIONS.USERS.DEACTIVATE));
  readonly canDeleteUser = computed(() => this.permissionStore.can(PERMISSIONS.USERS.DELETE));
  readonly canManagePermissions = computed(() => this.permissionStore.can(PERMISSIONS.USERS.MANAGE_PERMISSIONS));
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private confirmDialog = inject(ConfirmDialogService);

  showCreateForm = signal(false);
  savingId = signal<string | null>(null);
  hidePassword = signal(true);
  error = signal<string | null>(null);

  dataSource = new MatTableDataSource<SystemUser>([]);
  pageSizeOptions = [5, 10, 15, 25, 50];

  readonly displayedColumns = ['no', 'user', 'email', 'role', 'status', 'actions'];
  readonly ROLES = ['Admin', 'Manager', 'Sales', 'User'];

  cardFields = computed<DataViewCardField[]>(() => [
    { key: 'name', type: 'text', valueFn: (u) => this.getUserName(u) },
    { key: 'email', label: 'Email', type: 'text' },
    { key: 'role', label: 'Role', type: 'text', valueFn: (u) => this.getPrimaryRole(u) },
    { key: 'status', label: 'Status', type: 'badge', badgeClassFn: (u) => u.isActive ? 'status--active' : 'status--inactive', valueFn: (u) => u.isActive ? 'Active' : 'Inactive' }
  ]);

  cardActions = computed<DataViewAction[]>(() => {
    const actions: DataViewAction[] = [];
    if (this.canManagePermissions()) {
      actions.push({ id: 'permissions', icon: 'security', label: 'Manage Permissions' });
    }
    if (this.canDeactivateUser()) {
      actions.push({ id: 'toggle', icon: 'power_settings_new', label: 'Toggle Status' });
    }
    if (this.canEditUser()) {
      actions.push({ id: 'edit', icon: 'edit', label: 'Edit User' });
    }
    if (this.canDeleteUser()) {
      actions.push({ id: 'delete', icon: 'delete_outline', label: 'Delete User', color: 'warn' });
    }
    return actions;
  });

  onCardAction(event: { actionId: string, item: any }) {
    if (event.actionId === 'permissions') this.managePermissions(event.item);
    else if (event.actionId === 'toggle') this.toggleStatus(event.item);
    else if (event.actionId === 'edit') this.editUser(event.item);
    else if (event.actionId === 'delete') this.deleteUser(event.item);
  }

  managePermissions(user: SystemUser) {
    this.router.navigate(['/permissions'], { queryParams: { userId: user.id } });
  }

  openPermissionManagement() {
    this.router.navigate(['/permissions']);
  }

  readonly skeletonColumns: TableSkeletonColumn[] = [
    { width: '6%' },
    { width: '25%', dual: true },
    { width: '25%' },
    { width: '18%' },
    { width: '13%' },
    { width: '13%' },
  ];

  @ViewChild(MatSort) set sort(sort: MatSort | undefined) {
    if (sort) this.dataSource.sort = sort;
  }

  constructor() {
    // Keep dataSource in sync with store
    effect(() => {
      this.dataSource.data = this.store.users();
    });
  }

  ngOnInit() {
    this.store.loadUsers({ page: 1, pageSize: 10 });
  }

  onPageChange(event: PageEvent): void {
    this.store.loadUsers({
      page: event.pageIndex + 1,
      pageSize: event.pageSize,
      search: this.store.search() || undefined,
    });
  }

  applyFilter(event: Event) {
    const search = (event.target as HTMLInputElement).value.trim();
    this.store.loadUsers({ page: 1, pageSize: this.store.pageSize(), search });
  }

  clearSearch(input: HTMLInputElement): void {
    input.value = '';
    this.store.loadUsers({ page: 1, pageSize: this.store.pageSize(), search: '' });
  }

  readonly stats = this.store.stats;

  // ... removed createForm logic ...

  navigateToAddUser() {
    this.router.navigate(['/users/add']);
  }

  toggleStatus(user: SystemUser) {
    this.savingId.set(user.id);
    this.userService.toggleActive(user.id).subscribe({
      next: () => {
        this.savingId.set(null);
        this.store.loadUsers({ page: this.store.page(), pageSize: this.store.pageSize() });
      },
      error: (err) => {
        this.error.set(err?.error?.detail || this.translocoService.translate('users.userStatusUpdateFailed'));
        this.savingId.set(null);
      },
    });
  }

  editUser(user: SystemUser) {
    this.router.navigate(['/users/edit', user.id]);
  }

  deleteUser(user: SystemUser) {
    this.confirmDialog
      .confirmDelete('User Account', this.getUserName(user))
      .subscribe((confirmed) => {
        if (!confirmed) return;
        this.savingId.set(user.id);
        this.userService.deleteUser(user.id).subscribe({
          next: () => {
            this.savingId.set(null);
            // If last item on page, go back one
            const newPage = this.store.users().length === 1 && this.store.page() > 1
              ? this.store.page() - 1
              : this.store.page();
            this.store.loadUsers({ page: newPage, pageSize: this.store.pageSize() });
          },
          error: (err) => {
            this.error.set(err?.error?.detail || this.translocoService.translate('users.userDeleteFailed'));
            this.savingId.set(null);
          },
        });
      });
  }

  getUserName(user: SystemUser): string {
    const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ');
    if (fullName) return fullName;
    if (user.userName && user.userName !== user.email) return user.userName;
    return user.email;
  }

  getUserInitials(user: SystemUser): string {
    if (user.firstName || user.lastName) {
      const f = (user.firstName || '').charAt(0);
      const l = (user.lastName || '').charAt(0);
      return (f + l).toUpperCase() || 'U';
    }
    if (user.userName && user.userName !== user.email) {
      return user.userName.slice(0, 2).toUpperCase();
    }
    return user.email.slice(0, 2).toUpperCase();
  }

  shouldShowUsernameHandle(user: SystemUser): boolean {
    if (!user.userName) return false;
    if (user.userName === user.email) return false;
    if (user.userName === this.getUserName(user)) return false;
    return true;
  }

  getPrimaryRole(user: SystemUser): string {
    return user.roles?.[0] ?? 'User';
  }

  dismissError() {
    this.error.set(null);
  }
}
