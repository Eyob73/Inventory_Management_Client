import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ExpenseApiService } from '../../services/expense-api.service';
import { ExpenseStore } from '../../store/expense.store';
import { Expense, ExpenseStatus } from '../../models/expense.model';
import { ExpenseSubnavComponent } from '../../components/expense-subnav/expense-subnav';
import { TableSkeleton } from '../../../../ui/table-skeleton/table-skeleton';
import { ConfirmDialogService } from '../../../../ui/confirm-dialog/confirm-dialog.service';

@Component({
  selector: 'app-expense-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    CurrencyPipe,
    DatePipe,
    MatIconModule,
    MatPaginatorModule,
    ExpenseSubnavComponent,
    TableSkeleton,
  ],
  template: `
    <div class="exp-page">
      <header class="exp-header">
        <div>
          <h1 class="exp-header-title">All Expenses</h1>
          <p class="exp-header-subtitle">Search, filter, sort, audit, and manage recorded expenses.</p>
        </div>
        <div class="exp-header-actions">
          @if (store.canExportReports()) {
            <button type="button" class="btn btn--outline" (click)="exportCsv()">
              <mat-icon>download</mat-icon> Export CSV
            </button>
          }
          @if (store.canCreate()) {
            <a routerLink="/expenses/new" class="btn btn--primary">
              <mat-icon>add</mat-icon> Add Expense
            </a>
          }
        </div>
      </header>

      <app-expense-subnav />

      <section class="exp-card">
        <div class="exp-filters-bar">
          <input
            type="search"
            class="exp-input exp-filter-full exp-search-input"
            placeholder="Search title, vendor, recipient, reference..."
            [ngModel]="search()"
            (ngModelChange)="search.set($event)"
            (keyup.enter)="applyFilters()" />

          <select class="exp-input" [ngModel]="categoryId()" (ngModelChange)="categoryId.set($event); applyFilters()" aria-label="Filter by category">
            <option value="">All Categories</option>
            @for (cat of store.categories(); track cat.id) {
              <option [value]="cat.id">{{ cat.name }}</option>
            }
          </select>

          <select class="exp-input" [ngModel]="paymentMethodId()" (ngModelChange)="paymentMethodId.set($event); applyFilters()" aria-label="Filter by payment method">
            <option value="">All Payment Methods</option>
            @for (pm of store.paymentMethods(); track pm.id) {
              <option [value]="pm.id">{{ pm.name }}</option>
            }
          </select>

          <select class="exp-input" [ngModel]="status()" (ngModelChange)="status.set($event); applyFilters()" aria-label="Filter by status">
            <option value="">All Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Unpaid">Unpaid Due</option>
          </select>

          <select class="exp-input" [ngModel]="dateRange()" (ngModelChange)="dateRange.set($event); applyFilters()" aria-label="Date range">
            <option value="">All Dates</option>
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="this_week">This Week</option>
            <option value="last_week">Last Week</option>
            <option value="this_month">This Month</option>
            <option value="last_month">Last Month</option>
            <option value="this_year">This Year</option>
            <option value="custom">Custom</option>
          </select>

          @if (dateRange() === 'custom') {
            <input type="date" class="exp-input" [ngModel]="startDate()" (ngModelChange)="startDate.set($event)" />
            <input type="date" class="exp-input" [ngModel]="endDate()" (ngModelChange)="endDate.set($event)" />
          }

          <button type="button" class="btn btn--primary btn--sm" (click)="applyFilters()">Filter</button>
          <button type="button" class="btn btn--ghost btn--sm" (click)="resetFilters()">Reset</button>
        </div>

        <div class="exp-summary-strip">
          <span><strong>{{ totalCount() }}</strong> record(s)</span>
          <span class="exp-mono">Paid total in filter: <strong>{{ filteredPaidTotal() | currency:store.currencyCode():'symbol':'1.2-2' }}</strong></span>
        </div>
      </section>

      @if (error()) {
        <div class="exp-error-banner">
          <span>{{ error() }}</span>
          <button type="button" class="btn btn--sm btn--outline" (click)="load()">Retry</button>
        </div>
      }

      <section class="exp-card" style="padding:0; overflow:hidden;">
        @if (loading()) {
          <div style="padding:16px;"><app-table-skeleton [rows]="6" [columns]="6" /></div>
        } @else if (items().length === 0) {
          <div class="exp-empty">
            <mat-icon>receipt_long</mat-icon>
            <p>No expenses match your filters.</p>
            @if (store.canCreate()) {
              <a routerLink="/expenses/new" class="btn btn--primary btn--sm">Add Expense</a>
            }
          </div>
        } @else {
          <div class="exp-table-scroll exp-desktop-only">
            <table class="exp-table">
              <thead>
                <tr>
                  <th class="exp-sortable" (click)="sortBy('expenseDate')">Date {{ sortArrow('expenseDate') }}</th>
                  <th class="exp-sortable" (click)="sortBy('title')">Title {{ sortArrow('title') }}</th>
                  <th class="exp-sortable" (click)="sortBy('category')">Category {{ sortArrow('category') }}</th>
                  <th>Payment Method</th>
                  <th>Vendor / Paid To</th>
                  <th class="exp-sortable" (click)="sortBy('amount')">Amount {{ sortArrow('amount') }}</th>
                  <th class="exp-sortable" (click)="sortBy('status')">Status {{ sortArrow('status') }}</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (item of items(); track item.id) {
                  <tr>
                    <td>{{ item.expenseDate | date:'mediumDate' }}</td>
                    <td>
                      <a [routerLink]="['/expenses', item.id]" class="exp-title-link">{{ item.title }}</a>
                      @if (item.attachmentCount > 0) {
                        <mat-icon class="exp-mini-icon" title="Has receipt attachment">attach_file</mat-icon>
                      }
                      @if (item.recurringExpenseId) {
                        <mat-icon class="exp-mini-icon" title="Generated from recurring template">autorenew</mat-icon>
                      }
                    </td>
                    <td>
                      <span class="exp-cat-pill">
                        <mat-icon [style.color]="item.categoryColor || '#41674b'">{{ item.categoryIcon || 'category' }}</mat-icon>
                        {{ item.categoryName || 'Uncategorized' }}
                      </span>
                    </td>
                    <td>{{ item.paymentMethodName || '—' }}</td>
                    <td>{{ item.vendorName || item.paidTo || '—' }}</td>
                    <td class="exp-mono" style="font-weight:700;">{{ item.amount | currency:store.currencyCode():'symbol':'1.2-2' }}</td>
                    <td>
                      <span class="status-badge" [class.status--in]="item.status === 'Paid'" [class.status--low]="item.status === 'Unpaid'">
                        {{ item.status }}
                      </span>
                    </td>
                    <td>
                      <div class="actions-cell">
                        <a [routerLink]="['/expenses', item.id]" class="action-btn action-btn--view" title="View details">
                          <mat-icon>visibility</mat-icon>
                        </a>
                        @if (item.status === 'Unpaid' && store.canEdit()) {
                          <button type="button" class="action-btn action-btn--activate" title="Mark as paid" (click)="markPaid(item)">
                            <mat-icon>check_circle</mat-icon>
                          </button>
                        }
                        @if (store.canEdit()) {
                          <a [routerLink]="['/expenses', item.id, 'edit']" class="action-btn action-btn--edit" title="Edit">
                            <mat-icon>edit</mat-icon>
                          </a>
                        }
                        @if (store.canDelete()) {
                          <button type="button" class="action-btn action-btn--delete" title="Delete" (click)="confirmDelete(item)">
                            <mat-icon>delete</mat-icon>
                          </button>
                        }
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div class="exp-mobile-only exp-mobile-list">
            @for (item of items(); track item.id) {
              <article class="exp-mobile-item">
                <div class="exp-mobile-item-top">
                  <a [routerLink]="['/expenses', item.id]" class="exp-mobile-item-title">
                    {{ item.title }}
                    @if (item.attachmentCount > 0) {
                      <mat-icon class="exp-mini-icon">attach_file</mat-icon>
                    }
                    @if (item.recurringExpenseId) {
                      <mat-icon class="exp-mini-icon">autorenew</mat-icon>
                    }
                  </a>
                  <span class="exp-mobile-item-amount">{{ item.amount | currency:store.currencyCode():'symbol':'1.2-2' }}</span>
                </div>
                <div class="exp-mobile-item-meta">
                  <span class="exp-cat-pill">
                    <mat-icon [style.color]="item.categoryColor || '#41674b'">{{ item.categoryIcon || 'category' }}</mat-icon>
                    {{ item.categoryName || 'Uncategorized' }}
                  </span>
                  <span>{{ item.expenseDate | date:'mediumDate' }}</span>
                  @if (item.paymentMethodName) { <span>{{ item.paymentMethodName }}</span> }
                  @if (item.vendorName || item.paidTo) { <span>{{ item.vendorName || item.paidTo }}</span> }
                </div>
                <div class="exp-mobile-item-actions">
                  <span class="status-badge" [class.status--in]="item.status === 'Paid'" [class.status--low]="item.status === 'Unpaid'">
                    {{ item.status }}
                  </span>
                  <div class="actions-cell">
                    <a [routerLink]="['/expenses', item.id]" class="action-btn action-btn--view" title="View details">
                      <mat-icon>visibility</mat-icon>
                    </a>
                    @if (item.status === 'Unpaid' && store.canEdit()) {
                      <button type="button" class="action-btn action-btn--activate" title="Mark as paid" (click)="markPaid(item)">
                        <mat-icon>check_circle</mat-icon>
                      </button>
                    }
                    @if (store.canEdit()) {
                      <a [routerLink]="['/expenses', item.id, 'edit']" class="action-btn action-btn--edit" title="Edit">
                        <mat-icon>edit</mat-icon>
                      </a>
                    }
                    @if (store.canDelete()) {
                      <button type="button" class="action-btn action-btn--delete" title="Delete" (click)="confirmDelete(item)">
                        <mat-icon>delete</mat-icon>
                      </button>
                    }
                  </div>
                </div>
              </article>
            }
          </div>
          <mat-paginator
            [length]="totalCount()"
            [pageIndex]="page() - 1"
            [pageSize]="pageSize()"
            [pageSizeOptions]="[10, 20, 50, 100]"
            (page)="onPage($event)" />
        }
      </section>
    </div>
  `,
  styleUrl: '../../styles/expense-shared.scss',
  styles: [`
    .exp-input { padding: 8px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--paper); color: var(--ink); font-size: 0.85rem; min-width: 0; }
    .exp-search-input { min-width: 220px; flex: 1; }
    @media (max-width: 640px) {
      .exp-search-input { min-width: 0; width: 100%; }
    }
    .exp-summary-strip { display: flex; justify-content: space-between; align-items: center; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--border); font-size: 0.84rem; color: var(--slate); flex-wrap: wrap; gap: 8px; }
    .exp-sortable { cursor: pointer; user-select: none; }
    .exp-title-link { color: var(--ink); font-weight: 600; text-decoration: none; }
    .exp-title-link:hover { color: var(--moss); text-decoration: underline; }
    .exp-cat-pill { display: inline-flex; align-items: center; gap: 5px; }
    .exp-cat-pill mat-icon, .exp-mini-icon { font-size: 16px; width: 16px; height: 16px; vertical-align: middle; }
    .exp-mini-icon { color: var(--slate); margin-left: 4px; }
  `],
})
export class ExpenseListComponent implements OnInit {
  private api = inject(ExpenseApiService);
  private route = inject(ActivatedRoute);
  private snack = inject(MatSnackBar);
  private confirm = inject(ConfirmDialogService);
  protected store = inject(ExpenseStore);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly items = signal<Expense[]>([]);
  readonly totalCount = signal(0);
  readonly filteredPaidTotal = signal(0);

  readonly search = signal('');
  readonly categoryId = signal('');
  readonly paymentMethodId = signal('');
  readonly status = signal<ExpenseStatus | ''>('');
  readonly dateRange = signal('');
  readonly startDate = signal('');
  readonly endDate = signal('');
  readonly sortField = signal('expenseDate');
  readonly descending = signal(true);
  readonly page = signal(1);
  readonly pageSize = signal(20);

  ngOnInit(): void {
    this.store.loadPermissions();
    this.store.loadSettings();
    this.store.loadCategories(true);
    this.store.loadPaymentMethods(true);
    const catParam = this.route.snapshot.queryParamMap.get('categoryId');
    if (catParam) this.categoryId.set(catParam);
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.getExpenses({
      search: this.search() || undefined,
      categoryId: this.categoryId() || undefined,
      paymentMethodId: this.paymentMethodId() || undefined,
      status: this.status() || undefined,
      dateRange: this.dateRange() || undefined,
      startDate: this.dateRange() === 'custom' && this.startDate() ? this.startDate() : undefined,
      endDate: this.dateRange() === 'custom' && this.endDate() ? this.endDate() : undefined,
      sortBy: this.sortField(),
      descending: this.descending(),
      page: this.page(),
      pageSize: this.pageSize(),
    }).subscribe({
      next: (res) => {
        this.items.set(res.items);
        this.totalCount.set(res.totalCount);
        this.filteredPaidTotal.set(res.totalAmount);
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.error.set(err?.message || 'Failed to load expenses.');
        this.loading.set(false);
      },
    });
  }

  applyFilters(): void {
    this.page.set(1);
    this.load();
  }

  resetFilters(): void {
    this.search.set('');
    this.categoryId.set('');
    this.paymentMethodId.set('');
    this.status.set('');
    this.dateRange.set('');
    this.startDate.set('');
    this.endDate.set('');
    this.page.set(1);
    this.load();
  }

  sortBy(field: string): void {
    if (this.sortField() === field) {
      this.descending.set(!this.descending());
    } else {
      this.sortField.set(field);
      this.descending.set(field === 'expenseDate' || field === 'amount');
    }
    this.load();
  }

  sortArrow(field: string): string {
    if (this.sortField() !== field) return '';
    return this.descending() ? '↓' : '↑';
  }

  onPage(event: PageEvent): void {
    this.page.set(event.pageIndex + 1);
    this.pageSize.set(event.pageSize);
    this.load();
  }

  markPaid(item: Expense): void {
    this.api.markPaid(item.id).subscribe({
      next: () => {
        this.snack.open(`Marked "${item.title}" as Paid.`, 'Close', { duration: 3000, panelClass: ['snackbar-success'] });
        this.load();
      },
      error: (err: Error) => this.snack.open(err?.message || 'Failed to update expense.', 'Close', { duration: 4000 }),
    });
  }

  confirmDelete(item: Expense): void {
    this.confirm.confirmDelete('expense', item.title).subscribe((confirmed) => {
      if (!confirmed) return;
      this.api.deleteExpense(item.id).subscribe({
        next: () => {
          this.snack.open('Expense deleted.', 'Close', { duration: 3000, panelClass: ['snackbar-success'] });
          this.load();
        },
        error: (err: Error) => this.snack.open(err?.message || 'Failed to delete expense.', 'Close', { duration: 4000 }),
      });
    });
  }

  exportCsv(): void {
    this.api.exportReport({
      reportType: 'custom',
      dateRange: this.dateRange() || 'this_year',
      startDate: this.startDate() || undefined,
      endDate: this.endDate() || undefined,
      categoryId: this.categoryId() || undefined,
      paymentMethodId: this.paymentMethodId() || undefined,
      search: this.search() || undefined,
    }, 'csv').subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `expenses-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: (err: Error) => this.snack.open(err?.message || 'Export failed.', 'Close', { duration: 4000 }),
    });
  }
}

