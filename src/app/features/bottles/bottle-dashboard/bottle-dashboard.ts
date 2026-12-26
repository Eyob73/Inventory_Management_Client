import { TranslocoModule } from '@jsverse/transloco';
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { BottleDashboardStore } from '../../../store/bottle-dashboard.store';
import { BottleTransactionsStore } from '../../../store/bottle-transactions.store';
import { BottleInventoryStore } from '../../../store/bottle-inventory.store';
import { BottleTypesStore } from '../../../store/bottle-types.store';
import { AuthStore } from '../../../store/auth.store';
import { PermissionStore } from '../../../store/permission.store';
import { PERMISSIONS } from '../../../constants/permissions';
import { CardSkeleton } from '../../../ui/card-skeleton/card-skeleton';
import { RouterModule } from '@angular/router';
import { getBottleTxTranslationKey, normalizeBottleTransactionType } from '../../../core/utils/bottle-transaction-type.util';

@Component({
  selector: 'app-bottle-dashboard',
  standalone: true,
  imports: [TranslocoModule, CommonModule, MatCardModule, MatIconModule, CardSkeleton, RouterModule],
  templateUrl: './bottle-dashboard.html',
  styleUrls: ['./bottle-dashboard.scss']
})
export class BottleDashboardComponent implements OnInit {
  store = inject(BottleDashboardStore);
  transactionsStore = inject(BottleTransactionsStore);
  inventoryStore = inject(BottleInventoryStore);
  typesStore = inject(BottleTypesStore);
  authStore = inject(AuthStore);
  private permissionStore = inject(PermissionStore);

  ngOnInit(): void {
    this.store.loadDashboardStats();
    this.transactionsStore.loadTransactions({ pageIndex: 1, pageSize: 5 });
    this.inventoryStore.loadInventory({ pageIndex: 1, pageSize: 100 });
    this.typesStore.loadBottleTypes({ pageIndex: 1, pageSize: 100 });
  }

  getBottleTypeDetails(bottleTypeId: string) {
    return this.typesStore.bottleTypes().find(t => t.id === bottleTypeId);
  }

  getBottleTypeDetailsByName(bottleTypeName: string) {
    return this.typesStore.bottleTypes().find(t => t.name === bottleTypeName);
  }

  canEditTypes(): boolean {
    if (this.permissionStore.isLoaded()) {
      return this.permissionStore.can(PERMISSIONS.BOTTLES.MANAGE_DEPOSITS);
    }
    return ['Admin', 'Manager'].includes(this.authStore.userRole() || '');
  }

  getTotalFullAndEmpty(): number {
    const stats = this.store.stats();
    if (!stats) return 0;
    return stats.totalBottles ?? ((stats.totalFullBottles ?? 0) + (stats.totalEmptyBottles ?? 0));
  }

  getTxColorClass(type: string | number): string {
    const typeStr = normalizeBottleTransactionType(type);
    if (typeStr.includes('issued')) return 'tx-issued';
    if (typeStr.includes('returned')) return 'tx-returned';
    if (typeStr.includes('exchange')) return 'tx-exchange';
    if (typeStr.includes('received') || typeStr.includes('add')) return 'tx-added';
    if (typeStr.includes('adjustment') || typeStr.includes('lost') || typeStr.includes('damaged')) return 'tx-adjustment';
    return 'tx-default';
  }

  getTxIcon(type: string | number): string {
    const typeStr = normalizeBottleTransactionType(type);
    if (typeStr.includes('issued')) return 'arrow_outward';
    if (typeStr.includes('returned')) return 'arrow_downward';
    if (typeStr.includes('exchange')) return 'sync_alt';
    if (typeStr.includes('received') || typeStr.includes('add')) return 'add_circle';
    if (typeStr.includes('adjustment') || typeStr.includes('lost') || typeStr.includes('damaged')) return 'remove_circle';
    return 'swap_horiz';
  }

  getTxLabel(type: string | number): string {
    return getBottleTxTranslationKey(type);
  }

  getInventoryStatus(inv: any): string {
    const minStock = 50; 
    if (inv.emptyBottles <= minStock / 2) return 'inventoryStatus.critical';
    if (inv.emptyBottles <= minStock) return 'inventoryStatus.lowStock';
    return 'inventoryStatus.good';
  }

  getInventoryStatusClass(inv: any): string {
    const minStock = 50;
    if (inv.emptyBottles <= minStock / 2) return 'status--critical';
    if (inv.emptyBottles <= minStock) return 'status--low-stock';
    return 'status--active';
  }
}
