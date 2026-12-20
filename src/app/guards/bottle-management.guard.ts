import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { TenantApiService } from '../services/tenant';

export const bottleManagementGuard: CanActivateFn = () => {
  const tenantService = inject(TenantApiService);
  const router = inject(Router);
  if (tenantService.isBottleManagementEnabled()) {
    return true;
  }
  return router.createUrlTree(['/dashboard']);
};

