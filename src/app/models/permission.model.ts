export type PermissionOverrideState = 'Inherit' | 'Grant' | 'Revoke';

export interface PermissionItem {
  id: string;
  code: string;
  name: string;
  description: string;
  category: string;
  categoryKey: string;
  categoryOrder: number;
  displayOrder: number;
}

export interface PermissionCategoryGroup {
  category: string;
  categoryKey: string;
  categoryOrder: number;
  permissions: PermissionItem[];
}

export interface MyPermissionsResponse {
  userId: string;
  roles: string[];
  isSuperAdmin: boolean;
  permissions: string[];
  version: number;
}

export interface RolePermissionItem {
  permissionCode: string;
  name: string;
  description: string;
  category: string;
  categoryKey: string;
  categoryOrder: number;
  displayOrder: number;
  isGranted: boolean;
  isGlobalDefault: boolean;
  isTenantOverridden: boolean;
  isProtected: boolean;
}

export interface RolePermissionsDto {
  roleId: string;
  roleName: string;
  userCount: number;
  isImmutable: boolean;
  isTenantScoped: boolean;
  permissions: RolePermissionItem[];
}

export interface RolePermissionChange {
  permissionCode: string;
  isGranted: boolean;
}

export interface UpdateRolePermissionsRequest {
  changes: RolePermissionChange[];
  reason?: string;
}

export interface UserPermissionEntry {
  permissionCode: string;
  name: string;
  description: string;
  category: string;
  categoryKey: string;
  categoryOrder: number;
  displayOrder: number;
  inheritedFromRole: boolean;
  overrideState: PermissionOverrideState;
  effectiveGranted: boolean;
  reason?: string | null;
  updatedAt?: string | null;
}

export interface UserPermissionSummary {
  id: string;
  email: string;
  userName: string;
  firstName: string;
  lastName: string;
  fullName: string;
  tenantId?: string | null;
  roles: string[];
  isLockedOut: boolean;
  isActive: boolean;
  isSuperAdmin: boolean;
  effectivePermissionCount: number;
  grantedOverridesCount: number;
  revokedOverridesCount: number;
  effectivePermissions: string[];
}

export interface UserPermissionDetail extends UserPermissionSummary {
  canEdit: boolean;
  canAssignRole: boolean;
  editDisabledReason?: string | null;
  permissions: UserPermissionEntry[];
}

export interface UserPermissionChange {
  permissionCode: string;
  state: PermissionOverrideState;
  reason?: string;
}

export interface UpdateUserPermissionsRequest {
  changes: UserPermissionChange[];
  reason?: string;
}

export interface PermissionAuditLog {
  id: string;
  tenantId?: string | null;
  actorUserId: string;
  actorName: string;
  actorEmail?: string | null;
  targetType: 'User' | 'Role' | string;
  targetUserId?: string | null;
  targetUserName?: string | null;
  targetRoleId?: string | null;
  targetRoleName?: string | null;
  permissionCode: string;
  action: string;
  previousState?: string | null;
  newState?: string | null;
  reason?: string | null;
  createdAt: string;
}

export interface PagedPermissionResponse<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
}

