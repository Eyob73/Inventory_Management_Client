import { TranslocoModule } from '@jsverse/transloco';
import { Component, OnInit, OnDestroy, inject, effect, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { BottleInventory } from '../../../core/services/bottle-inventory';
import { AdjustInventoryDialogComponent } from './adjust-inventory-dialog/adjust-inventory-dialog';
import { OpeningBalanceDialogComponent } from './opening-balance-dialog/opening-balance-dialog';
import { AddFullBottlesDialogComponent } from './add-full-bottles-dialog/add-full-bottles-dialog';
import { DecreaseFullBottlesDialogComponent } from './decrease-full-bottles-dialog/decrease-full-bottles-dialog';
import { BottleInventoryStore } from '../../../store/bottle-inventory.store';
import { BottleDashboardStore } from '../../../store/bottle-dashboard.store';
import { BottleTransactionsStore } from '../../../store/bottle-transactions.store';
import { PermissionStore } from '../../../store/permission.store';
import { PERMISSIONS } from '../../../constants/permissions';
import { TableSkeleton } from '../../../ui/table-skeleton/table-skeleton';
import { DataViewComponent, DataViewCardField, DataViewAction } from '../../../shared/components/data-view/data-view.component';

@Component({
  selector: 'app-bottle-inventory',
  standalone: true,
  imports: [
    TranslocoModule, 
    CommonModule, 
    MatTableModule, 
    MatButtonModule, 
    MatIconModule, 
    MatDialogModule, 
    MatPaginatorModule,
    MatSnackBarModule,
    TableSkeleton, 
    FormsModule, 
    MatFormFieldModule, 
    MatInputModule,
    DataViewComponent
  ],
  templateUrl: './bottle-inventory.html',
  styleUrls: ['./bottle-inventory.scss']
})
export class BottleInventoryComponent implements OnInit, OnDestroy {
  store = inject(BottleInventoryStore);
  dashboardStore = inject(BottleDashboardStore);
  private transactionsStore = inject(BottleTransactionsStore);
  private permissionStore = inject(PermissionStore);
  private snackBar = inject(MatSnackBar);

  readonly canAddFull = computed(() => this.permissionStore.can(PERMISSIONS.BOTTLES.ADD_FULL));
  readonly canRemoveFull = computed(() => this.permissionStore.can(PERMISSIONS.BOTTLES.REMOVE_FULL));
  readonly canAdjust = computed(() => this.permissionStore.can(PERMISSIONS.BOTTLES.ADJUST));
  displayedColumns: string[] = [
    'bottleTypeName',
    'fullBottles',
    'emptyBottles',
    'totalBottles',
    'requiredFullBottles',
    'damagedBottles',
    'lostBottles',
    'lastUpdatedAt',
    'actions'
  ];

  dataSource = new MatTableDataSource<BottleInventory>([]);
  pageSizeOptions = [5, 10, 25, 50];
  searchTerm: string = '';
  private searchSubject = new Subject<string>();

  cardFields = computed<DataViewCardField[]>(() => [
    { key: 'bottleTypeName', label: 'Bottle Type', type: 'text' },
    { key: 'fullBottles', label: 'Full', type: 'text', valueFn: (i: any) => String(i.fullBottles ?? 0) },
    { key: 'emptyBottles', label: 'Empty', type: 'text', valueFn: (i: any) => String(i.emptyBottles ?? 0) },
    { key: 'totalBottles', label: 'Total (F+E)', type: 'text', valueFn: (i: any) => String(i.totalBottles ?? ((i.fullBottles ?? 0) + (i.emptyBottles ?? 0))) },
    { key: 'requiredFullBottles', label: 'Req. / Removable', type: 'text', valueFn: (i: any) => `${i.requiredFullBottles ?? 0} / ${this.getRemovable(i)}` },
    { key: 'damagedBottles', label: 'Damaged', type: 'text', valueFn: (i: any) => String(i.damagedBottles ?? 0) },
    { key: 'lostBottles', label: 'Lost', type: 'text', valueFn: (i: any) => String(i.lostBottles ?? 0) },
    { key: 'lastUpdatedAt', label: 'Last Updated', type: 'date' }
  ]);

  cardActions = computed<DataViewAction[]>(() => {
    const actions: DataViewAction[] = [];
    if (this.canAddFull()) {
      actions.push({ id: 'add-full', label: 'Add Full', icon: 'add_circle', color: 'primary' });
    }
    if (this.canRemoveFull()) {
      actions.push({ id: 'decrease-full', label: 'Decrease Full', icon: 'remove_circle_outline', color: 'warn' });
    }
    return actions;
  });

  onCardAction(event: { actionId: string; item: BottleInventory }): void {
    if (event.actionId === 'add-full') {
      this.addFullBottles(event.item.bottleTypeId);
    } else if (event.actionId === 'decrease-full') {
      this.decreaseFullBottles(event.item.bottleTypeId);
    }
  }

  constructor(
    private dialog: MatDialog
  ) {
    effect(() => {
      this.dataSource.data = this.store.inventory() || [];
    });

    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(term => {
      this.store.loadInventory({ search: term, pageIndex: 1 });
    });
  }

  getTotalFullAndEmpty(): number {
    const stats = this.dashboardStore.stats();
    if (!stats) return 0;
    return stats.totalBottles ?? ((stats.totalFullBottles ?? 0) + (stats.totalEmptyBottles ?? 0));
  }

  getRemovable(item: BottleInventory): number {
    if (item.removableFullBottles !== undefined) return item.removableFullBottles;
    return Math.max(0, (item.fullBottles ?? 0) - (item.requiredFullBottles ?? 0));
  }

  onSearch(event: any): void {
    this.searchSubject.next(event.target.value);
  }

  onPageChange(event: any): void { this.store.loadInventory({ pageIndex: event.pageIndex + 1, pageSize: event.pageSize }); }

  ngOnInit(): void {
    this.store.loadInventory();
    this.dashboardStore.loadDashboardStats();
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
  }

  addFullBottles(bottleTypeId?: string): void {
    const dialogRef = this.dialog.open(AddFullBottlesDialogComponent, {
      width: '440px',
      disableClose: true,
      data: bottleTypeId ? { bottleTypeId } : null
    });
    dialogRef.afterClosed().subscribe(saved => {
      if (saved) {
        this.refreshAll();
        this.snackBar.open('Full bottles added to inventory.', 'Close', { duration: 3000 });
      }
    });
  }

  decreaseFullBottles(bottleTypeId?: string): void {
    const dialogRef = this.dialog.open(DecreaseFullBottlesDialogComponent, {
      width: '460px',
      disableClose: true,
      data: bottleTypeId ? { bottleTypeId } : null
    });
    dialogRef.afterClosed().subscribe(saved => {
      if (saved) {
        this.refreshAll();
        this.snackBar.open('Full bottles decreased from inventory.', 'Close', { duration: 3000 });
      }
    });
  }

  setOpeningBalance(): void {
    const dialogRef = this.dialog.open(OpeningBalanceDialogComponent, {
      width: '420px',
      disableClose: true
    });
    dialogRef.afterClosed().subscribe(saved => {
      if (saved) {
        this.refreshAll();
        this.snackBar.open('Opening empty bottle balance updated.', 'Close', { duration: 3000 });
      }
    });
  }

  adjustInventory(): void {
    const dialogRef = this.dialog.open(AdjustInventoryDialogComponent, {
      width: '420px',
      disableClose: true
    });
    dialogRef.afterClosed().subscribe(saved => {
      if (saved) {
        this.refreshAll();
        this.snackBar.open('Bottle inventory adjusted.', 'Close', { duration: 3000 });
      }
    });
  }

  private refreshAll(): void {
    this.store.loadInventory();
    this.dashboardStore.loadDashboardStats();
    this.transactionsStore.loadTransactions();
  }
}
