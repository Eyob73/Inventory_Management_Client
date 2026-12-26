import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { PermissionStore } from './permission.store';
import { PERMISSIONS } from '../constants/permissions';
import { environment } from '../../environments/environment';

describe('PermissionStore', () => {
  let store: InstanceType<typeof PermissionStore>;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    store = TestBed.inject(PermissionStore);
    httpMock = TestBed.inject(HttpTestingController);
    store.clear();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads effective permissions from /api/permissions/me and evaluates checks reactively', () => {
    store.loadMyPermissions();

    const req = httpMock.expectOne(`${environment.apiUrl}/permissions/me`);
    expect(req.request.method).toBe('GET');
    req.flush({
      userId: 'u-1',
      roles: ['Sales'],
      isSuperAdmin: false,
      permissions: [PERMISSIONS.PRODUCTS.VIEW, PERMISSIONS.PRODUCTS.CREATE],
      version: 3,
    });

    expect(store.isLoaded()).toBe(true);
    expect(store.can(PERMISSIONS.PRODUCTS.VIEW)).toBe(true);
    expect(store.can(PERMISSIONS.PRODUCTS.CREATE)).toBe(true);
    expect(store.can(PERMISSIONS.PRODUCTS.DELETE)).toBe(false);
    expect(store.canAny([PERMISSIONS.PURCHASES.CREATE, PERMISSIONS.PRODUCTS.CREATE])).toBe(true);
    expect(store.canAll([PERMISSIONS.PRODUCTS.VIEW, PERMISSIONS.PRODUCTS.DELETE])).toBe(false);
  });

  it('updates permissions immediately on refreshSilently without logout', () => {
    store.setPermissions([PERMISSIONS.PRODUCTS.VIEW, PERMISSIONS.PRODUCTS.CREATE], false, ['Sales']);
    expect(store.can(PERMISSIONS.PRODUCTS.CREATE)).toBe(true);

    store.refreshSilently();
    const req = httpMock.expectOne(`${environment.apiUrl}/permissions/me`);
    req.flush({
      userId: 'u-1',
      roles: ['Sales'],
      isSuperAdmin: false,
      permissions: [PERMISSIONS.PRODUCTS.VIEW],
      version: 4,
    });

    expect(store.can(PERMISSIONS.PRODUCTS.CREATE)).toBe(false);
    expect(store.can(PERMISSIONS.PRODUCTS.VIEW)).toBe(true);
  });

  it('grants SuperAdmin non-expense permissions while preserving tenantless expense restriction', () => {
    store.setPermissions([PERMISSIONS.USERS.MANAGE_PERMISSIONS], true, ['SystemAdmin']);
    expect(store.can(PERMISSIONS.PRODUCTS.DELETE)).toBe(true);
    expect(store.can(PERMISSIONS.EXPENSES.VIEW)).toBe(false);
  });
});

