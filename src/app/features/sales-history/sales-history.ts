import { TranslocoDirective } from '@jsverse/transloco';
import { Component, OnInit, signal, inject, ViewChild, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';

// Material Modules
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatSortModule, MatSort } from '@angular/material/sort';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';

// Components & UI
import { TableSkeleton, TableSkeletonColumn } from '../../ui/table-skeleton/table-skeleton';
import { SaleDetailsDialogComponent } from '../../component/sale-details-dialog/sale-details-dialog';
import { SaleReturnDialogComponent } from './sale-return-dialog';
import { TranslocoService } from '@jsverse/transloco';
import { ConfirmDialogService } from '../../ui/confirm-dialog/confirm-dialog.service';
import { DataViewComponent, DataViewCardField, DataViewAction } from '../../shared/components/data-view/data-view.component';

// Services & Models
import { SaleService } from '../../services/sale.service';
import { AuthService } from '../../services/auth';
import { PermissionStore } from '../../store/permission.store';
import { PERMISSIONS } from '../../constants/permissions';
import { TenantApiService } from '../../services/tenant';
import { BottleInventoryStore } from '../../store/bottle-inventory.store';
import { BottleDashboardStore } from '../../store/bottle-dashboard.store';
import { BottleTransactionsStore } from '../../store/bottle-transactions.store';
import { CustomerBottlesStore } from '../../store/customer-bottles.store';
import { Sale, SaleFilter } from '../../models/sale.model';
import {
  formatPaymentMethod,
  getPaymentMethodBadgeClass,
  getPaymentMethodIcon
} from '../../utils/payment-method.util';

@Component({
  selector: 'app-sales-history',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatTableModule,
    MatSortModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatSnackBarModule,
    MatDialogModule,
    MatTooltipModule,
    MatDatepickerModule,
    MatNativeDateModule,
    TableSkeleton, 
    TranslocoDirective,
    DataViewComponent
  ],
  templateUrl: './sales-history.html',
  styleUrl: './sales-history.scss'
})
export class SalesHistoryComponent implements OnInit {
  private saleService = inject(SaleService);
  private authService = inject(AuthService);
  private permissionStore = inject(PermissionStore);
  private tenantService = inject(TenantApiService);
  private bottleInventoryStore = inject(BottleInventoryStore);
  private bottleDashboardStore = inject(BottleDashboardStore);
  private bottleTransactionsStore = inject(BottleTransactionsStore);
  private customerBottlesStore = inject(CustomerBottlesStore);
  private snackBar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private confirmDialog = inject(ConfirmDialogService);
  private translocoService = inject(TranslocoService);

  sales = signal<Sale[]>([]);
  totalCount = signal<number>(0);
  isLoading = signal<boolean>(false);

  dataSource = new MatTableDataSource<Sale>([]);

  @ViewChild(MatSort) set sort(sort: MatSort | undefined) {
    if (sort) {
      this.dataSource.sort = sort;
    }
  }

  // Filters
  searchTerm = signal<string>('');
  selectedDateRange = signal<string>('');
  startDate = signal<string>('');
  endDate = signal<string>('');
  selectedPaymentMethod = signal<string>('');
  selectedStatus = signal<string>('');

  pageIndex = signal<number>(1);
  pageSize = signal<number>(10);

  displayedColumns: string[] = [
    'number',
    'saleNumber',
    'date',
    'cashier',
    'customer',
    'paymentMethod',
    'itemsCount',
    'totalAmount',
    'status',
    'actions'
  ];

  cardFields = computed<DataViewCardField[]>(() => [
    { key: 'saleNumber', label: 'Sale Number', type: 'code' },
    { key: 'customerName', label: 'Customer', type: 'text', valueFn: (s) => s.customerName || 'Walk-in Customer' },
    { key: 'cashierName', label: 'Cashier', type: 'text' },
    { key: 'saleDate', label: 'Date', type: 'date' },
    { key: 'paymentMethod', label: 'Payment', type: 'text', valueFn: (s) => this.formatPaymentMethod(s) },
    { key: 'totalAmount', label: 'Amount', type: 'currency' },
    { key: 'status', label: 'Status', type: 'badge', badgeClassFn: (s) => s.status === 'Completed' ? 'status--active' : (s.status === 'Cancelled' ? 'status--inactive' : 'status--draft'), valueFn: (s) => s.status }
  ]);

  cardActions = computed<DataViewAction[]>(() => {
    const actions: DataViewAction[] = [
      { id: 'view', icon: 'receipt_long', label: 'View Receipt' }
    ];
    if (this.canReturnSale) {
      actions.push({ id: 'return', icon: 'assignment_return', label: 'Return Items', visibleFn: (s) => s.status === 'Completed' });
    }
    if (this.canCancelSale) {
      actions.push({ id: 'cancel', icon: 'cancel', label: 'Cancel Sale', color: 'warn', visibleFn: (s) => s.status !== 'Cancelled' });
    }
    return actions;
  });

  onCardAction(event: { actionId: string, item: any }) {
    if (event.actionId === 'view') this.viewDetails(event.item);
    else if (event.actionId === 'return') this.returnItems(event.item);
    else if (event.actionId === 'cancel') this.cancelSale(event.item);
  }

  readonly skeletonColumns: TableSkeletonColumn[] = [
    { width: '4%' },
    { width: '12%' },
    { width: '15%' },
    { width: '12%' },
    { width: '13%' },
    { width: '12%' },
    { width: '6%', align: 'center' },
    { width: '11%', align: 'right' },
    { width: '8%', align: 'center' },
    { width: '7%', align: 'center' }
  ];

  get isSalesRole(): boolean {
    if (this.permissionStore.isLoaded()) {
      return !this.permissionStore.can(PERMISSIONS.SALES.VIEW_ALL);
    }
    return this.authService.hasRole('Sales') && !this.authService.hasRole('Admin') && !this.authService.hasRole('Manager');
  }

  get canReturnSale(): boolean {
    return this.permissionStore.can(PERMISSIONS.SALES.RETURN);
  }

  get canCancelSale(): boolean {
    return this.permissionStore.can(PERMISSIONS.SALES.CANCEL);
  }

  formatPaymentMethod(sale: Sale): string {
    return formatPaymentMethod(sale, (k) => this.translocoService.translate(k));
  }

  getPaymentMethodBadgeClass(sale: Sale): string {
    return getPaymentMethodBadgeClass(sale);
  }

  getPaymentMethodIcon(sale: Sale): string {
    return getPaymentMethodIcon(sale);
  }

  private route = inject(ActivatedRoute);

  ngOnInit(): void {
    this.dataSource.sortingDataAccessor = (item: Sale, property: string) => {
      switch (property) {
        case 'saleNumber': return item.saleNumber || '';
        case 'date': return item.saleDate ? new Date(item.saleDate).getTime() : 0;
        case 'cashier': return item.cashierName || '';
        case 'customer': return item.customerName || '';
        case 'paymentMethod': return item.paymentMethod || '';
        case 'itemsCount': return item.items ? item.items.length : 0;
        case 'totalAmount': return item.totalAmount || 0;
        case 'status': return item.status || '';
        default: return (item as any)[property];
      }
    };
    this.loadSales();
    this.checkRouteForSaleId();
  }

  private checkRouteForSaleId(): void {
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.saleService.getSaleById(id).subscribe({
          next: (sale) => {
            this.viewDetails(sale);
          },
          error: (err) => {
            this.snackBar.open('Sale details not found.', 'Close', { duration: 3000 });
          }
        });
      }
    });
  }

  loadSales(): void {
    this.isLoading.set(true);

    const filter: SaleFilter = {
      searchTerm: this.searchTerm().trim() || undefined,
      dateRange: this.selectedDateRange() || undefined,
      startDate: this.startDate() || undefined,
      endDate: this.endDate() || undefined,
      paymentMethod: this.selectedPaymentMethod() || undefined,
      status: this.selectedStatus() || undefined,
      pageIndex: this.pageIndex(),
      pageSize: this.pageSize()
    };

    this.saleService.getPagedSales(filter).subscribe({
      next: (res) => {
        const data = res.items || [];
        this.sales.set(data);
        this.dataSource.data = data;
        this.totalCount.set(res.totalCount || 0);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.snackBar.open('Failed to load sales history.', 'Close', { duration: 3000 });
        this.isLoading.set(false);
      }
    });
  }

  onSearch(): void {
    this.pageIndex.set(1);
    this.loadSales();
  }

  onDateRangeChange(preset: string): void {
    this.selectedDateRange.set(preset);
    if (preset === 'custom') {
      this.pageIndex.set(1);
      this.loadSales();
      return;
    }

    if (!preset) {
      this.startDate.set('');
      this.endDate.set('');
    } else {
      this.setPresetDates(preset);
    }

    this.pageIndex.set(1);
    this.loadSales();
  }

  setPresetDates(preset: string): void {
    const now = new Date();
    let start: Date;
    let end: Date;

    switch (preset) {
      case 'today':
        start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;

      case 'yesterday': {
        const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
        start = y;
        end = y;
        break;
      }

      case 'this_week': {
        const day = now.getDay();
        const diff = day === 0 ? -6 : 1 - day;
        start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
        end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
        break;
      }

      case 'this_month':
        start = new Date(now.getFullYear(), now.getMonth(), 1);
        end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        break;

      case 'this_year':
        start = new Date(now.getFullYear(), 0, 1);
        end = new Date(now.getFullYear(), 11, 31);
        break;

      default:
        this.startDate.set('');
        this.endDate.set('');
        return;
    }

    this.startDate.set(this.formatDate(start));
    this.endDate.set(this.formatDate(end));
  }

  formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  onStartDateChange(date: Date | string | null): void {
    if (date) {
      if (date instanceof Date) {
        this.startDate.set(this.formatDate(date));
      } else if (typeof date === 'string') {
        this.startDate.set(date);
      }
      this.selectedDateRange.set('custom');
    } else {
      this.startDate.set('');
      if (!this.endDate()) {
        this.selectedDateRange.set('');
      } else {
        this.selectedDateRange.set('custom');
      }
    }
    this.onSearch();
  }

  onEndDateChange(date: Date | string | null): void {
    if (date) {
      if (date instanceof Date) {
        this.endDate.set(this.formatDate(date));
      } else if (typeof date === 'string') {
        this.endDate.set(date);
      }
      this.selectedDateRange.set('custom');
    } else {
      this.endDate.set('');
      if (!this.startDate()) {
        this.selectedDateRange.set('');
      } else {
        this.selectedDateRange.set('custom');
      }
    }
    this.onSearch();
  }

  resetFilters(): void {
    this.searchTerm.set('');
    this.selectedDateRange.set('');
    this.startDate.set('');
    this.endDate.set('');
    this.selectedPaymentMethod.set('');
    this.selectedStatus.set('');
    this.pageIndex.set(1);
    this.loadSales();
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex + 1);
    this.pageSize.set(event.pageSize);
    this.loadSales();
  }

  viewDetails(sale: Sale): void {
    this.dialog.open(SaleDetailsDialogComponent, {
      data: { sale },
      width: '680px',
      panelClass: 'pos-receipt-modal'
    });
  }

  returnItems(sale: Sale): void {
    if (!this.canReturnSale || sale.status !== 'Completed') return;
    this.dialog
      .open(SaleReturnDialogComponent, {
        width: '680px',
        data: { sale },
      })
      .afterClosed()
      .subscribe((updated: Sale | null) => {
        if (!updated) return;
        this.snackBar.open('Sale return processed and cost batches restored.', 'Close', { duration: 3500 });
        this.refreshBottleStores();
        this.loadSales();
      });
  }

  cancelSale(sale: Sale): void {
    if (!this.canCancelSale) {
      this.snackBar.open(this.translocoService.translate('salesHistoryDialog.cancelError'), 'Close', { duration: 3000 });
      return;
    }

    this.confirmDialog.confirm({
      title: this.translocoService.translate('salesHistoryDialog.title'),
        message: this.translocoService.translate('salesHistoryDialog.message', { saleNumber: sale.saleNumber }),
        type: 'danger',
        confirmText: this.translocoService.translate('salesHistoryDialog.cancelSale'),
        cancelText: this.translocoService.translate('salesHistoryDialog.keepSale'),
      icon: 'cancel'
    }).subscribe((confirmed) => {
      if (!confirmed) return;

      this.saleService.cancelSale(sale.id).subscribe({
        next: () => {
          this.snackBar.open(this.translocoService.translate('salesHistoryDialog.cancelSuccess', { saleNumber: sale.saleNumber }), 'Success', {
            duration: 3500
          });
          this.refreshBottleStores();
          this.loadSales();
        },
        error: (err) => {
          const msg = err?.error?.detail || 'Failed to cancel sale.';
          this.snackBar.open(msg, 'Close', { duration: 4000 });
        }
      });
    });
  }

  private refreshBottleStores(): void {
    if (!this.tenantService.isBottleManagementEnabled()) return;
    this.bottleInventoryStore.loadInventory();
    this.bottleDashboardStore.loadDashboardStats();
    this.bottleTransactionsStore.loadTransactions();
    this.customerBottlesStore.loadBalances();
  }
}
