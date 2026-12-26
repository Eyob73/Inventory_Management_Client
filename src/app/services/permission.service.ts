import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  MyPermissionsResponse,
  PagedPermissionResponse,
  PermissionAuditLog,
  PermissionCategoryGroup,
  RolePermissionsDto,
  UpdateRolePermissionsRequest,
  UpdateUserPermissionsRequest,
  UserPermissionDetail,
  UserPermissionSummary,
} from '../models/permission.model';

@Injectable({ providedIn: 'root' })
export class PermissionApiService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/permissions`;

  getMyPermissions(): Observable<MyPermissionsResponse> {
    return this.http.get<MyPermissionsResponse>(`${this.baseUrl}/me`, { withCredentials: true });
  }

  getCatalog(): Observable<PermissionCategoryGroup[]> {
    return this.http.get<PermissionCategoryGroup[]>(`${this.baseUrl}/catalog`, { withCredentials: true });
  }

  getRoles(tenantId?: string): Observable<RolePermissionsDto[]> {
    let params = new HttpParams();
    if (tenantId) params = params.set('tenantId', tenantId);
    return this.http.get<RolePermissionsDto[]>(`${this.baseUrl}/roles`, { params, withCredentials: true });
  }

  updateRolePermissions(
    roleId: string,
    payload: UpdateRolePermissionsRequest,
    tenantId?: string
  ): Observable<RolePermissionsDto> {
    let params = new HttpParams();
    if (tenantId) params = params.set('tenantId', tenantId);
    return this.http.put<RolePermissionsDto>(`${this.baseUrl}/roles/${roleId}`, payload, {
      params,
      withCredentials: true,
    });
  }

  getUsers(filters: {
    page?: number;
    pageSize?: number;
    search?: string;
    role?: string;
    permission?: string;
    tenantId?: string;
  }): Observable<PagedPermissionResponse<UserPermissionSummary>> {
    let params = new HttpParams()
      .set('page', filters.page ?? 1)
      .set('pageSize', filters.pageSize ?? 15);
    if (filters.search) params = params.set('search', filters.search);
    if (filters.role) params = params.set('role', filters.role);
    if (filters.permission) params = params.set('permission', filters.permission);
    if (filters.tenantId) params = params.set('tenantId', filters.tenantId);

    return this.http.get<PagedPermissionResponse<UserPermissionSummary>>(`${this.baseUrl}/users`, {
      params,
      withCredentials: true,
    });
  }

  getUserPermissions(userId: string): Observable<UserPermissionDetail> {
    return this.http.get<UserPermissionDetail>(`${this.baseUrl}/users/${userId}`, { withCredentials: true });
  }

  updateUserPermissions(
    userId: string,
    payload: UpdateUserPermissionsRequest
  ): Observable<UserPermissionDetail> {
    return this.http.put<UserPermissionDetail>(`${this.baseUrl}/users/${userId}`, payload, {
      withCredentials: true,
    });
  }

  assignUserRole(userId: string, role: string, reason?: string): Observable<UserPermissionDetail> {
    return this.http.post<UserPermissionDetail>(
      `${this.baseUrl}/users/${userId}/role`,
      { role, reason },
      { withCredentials: true }
    );
  }

  getAuditLogs(filters: {
    page?: number;
    pageSize?: number;
    targetUserId?: string;
    targetRoleId?: string;
    permissionCode?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
  }): Observable<PagedPermissionResponse<PermissionAuditLog>> {
    let params = new HttpParams()
      .set('page', filters.page ?? 1)
      .set('pageSize', filters.pageSize ?? 20);
    if (filters.targetUserId) params = params.set('targetUserId', filters.targetUserId);
    if (filters.targetRoleId) params = params.set('targetRoleId', filters.targetRoleId);
    if (filters.permissionCode) params = params.set('permissionCode', filters.permissionCode);
    if (filters.search) params = params.set('search', filters.search);
    if (filters.startDate) params = params.set('startDate', filters.startDate);
    if (filters.endDate) params = params.set('endDate', filters.endDate);

    return this.http.get<PagedPermissionResponse<PermissionAuditLog>>(`${this.baseUrl}/audit-logs`, {
      params,
      withCredentials: true,
    });
  }
}

