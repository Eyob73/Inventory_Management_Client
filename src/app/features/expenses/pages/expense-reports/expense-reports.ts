import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ExpenseApiService } from '../../services/expense-api.service';
import { ExpenseStore } from '../../store/expense.store';
import { ExpenseReport, ExpenseReportQuery } from '../../models/expense.model';
import { ExpenseSubnavComponent } from '../../components/expense-subnav/expense-subnav';
import { ExpenseChartComponent, ExpenseChartPoint } from '../../components/expense-chart/expense-chart';

const REPORT_TABS: { key: ExpenseReportQuery['reportType']; label: string }[] = [
  { key: 'daily', label: 'Daily' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'yearly', label: 'Yearly' },
  { key: 'category', label: 'By Category' },
  { key: 'payment_method', label: 'By Payment Method' },
  { key: 'custom', label: 'Custom Range' },
  { key: 'budget', label: 'Budget Performance' },
  { key: 'history', label: 'Audit History' },
];

@Component({
  selector: 'app-expense-reports',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, CurrencyPipe, DatePipe, DecimalPipe, MatIconModule, ExpenseSubnavComponent, ExpenseChartComponent],
  template: `
    <div class="exp-page">
      <header class="exp-header">
        <div>
          <h1 class="exp-header-title">Expense Reports &amp; Analytics</h1>
          <p class="exp-header-subtitle">Comprehensive spending insights, category comparisons, period-over-period trends, and exports.</p>
        </div>
        <div class="exp-header-actions">
          @if (store.canExportReports()) {
            <button type="button" class="btn btn--outline" (click)="export('csv')"><mat-icon>table_chart</mat-icon> CSV</button>
            <button type="button" class="btn btn--outline" (click)="export('xlsx')"><mat-icon>grid_on</mat-icon> Excel</button>
            <button type="button" class="btn btn--primary" (click)="export('pdf')"><mat-icon>picture_as_pdf</mat-icon> PDF</button>
          }
        </div>
      </header>

      <app-expense-subnav />

      <section class="exp-card">
        <div class="exp-chip-row" style="margin-bottom:12px;">
          @for (tab of tabs; track tab.key) {
            <button type="button" class="exp-chip" [class.is-active]="reportType() === tab.key" (click)="selectTab(tab.key)">
              {{ tab.label }}
            </button>
          }
        </div>
        <div class="exp-filters-bar">
          <input type="date" class="exp-input" [ngModel]="startDate()" (ngModelChange)="startDate.set($event)" aria-label="Start date" />
          <span class="exp-muted exp-filter-sep">to</span>
          <input type="date" class="exp-input" [ngModel]="endDate()" (ngModelChange)="endDate.set($event)" aria-label="End date" />
          <select class="exp-input" [ngModel]="categoryId()" (ngModelChange)="categoryId.set($event)">
            <option value="">All Categories</option>
            @for (c of store.categories(); track c.id) { <option [value]="c.id">{{ c.name }}</option> }
          </select>
          <select class="exp-input" [ngModel]="paymentMethodId()" (ngModelChange)="paymentMethodId.set($event)">
            <option value="">All Payment Methods</option>
            @for (p of store.paymentMethods(); track p.id) { <option [value]="p.id">{{ p.name }}</option> }
          </select>
          <button type="button" class="btn btn--primary btn--sm exp-filter-full" (click)="load()">Generate</button>
        </div>
      </section>

      @if (loading()) {
        <div class="exp-card"><p class="exp-muted">Generating report...</p></div>
      } @else if (report(); as r) {
        <section class="exp-stats-grid">
          <div class="exp-stat-card">
            <div>
              <div class="exp-stat-label">Total Spent</div>
              <div class="exp-stat-value">{{ r.totalAmount | currency:r.currencyCode:'symbol':'1.2-2' }}</div>
              <div class="exp-stat-sub">{{ r.totalCount }} transactions</div>
            </div>
            <span class="exp-stat-icon"><mat-icon>payments</mat-icon></span>
          </div>
          <div class="exp-stat-card">
            <div>
              <div class="exp-stat-label">Previous Period</div>
              <div class="exp-stat-value">{{ r.previousPeriodTotal | currency:r.currencyCode:'symbol':'1.2-2' }}</div>
              <div class="exp-stat-sub">
                <span [class.exp-amount-neg]="r.periodChangePercent > 0" [class.exp-amount-pos]="r.periodChangePercent < 0">
                  {{ r.periodChangePercent > 0 ? '+' : '' }}{{ r.periodChangePercent | number:'1.1-1' }}% change
                </span>
              </div>
            </div>
            <span class="exp-stat-icon is-cobalt"><mat-icon>compare_arrows</mat-icon></span>
          </div>
          <div class="exp-stat-card">
            <div>
              <div class="exp-stat-label">Average / Day</div>
              <div class="exp-stat-value">{{ r.averagePerDay | currency:r.currencyCode:'symbol':'1.2-2' }}</div>
              <div class="exp-stat-sub">Avg/txn: {{ r.averagePerTransaction | currency:r.currencyCode:'symbol':'1.0-0' }}</div>
            </div>
            <span class="exp-stat-icon"><mat-icon>analytics</mat-icon></span>
          </div>
          <div class="exp-stat-card">
            <div>
              <div class="exp-stat-label">Highest Transaction</div>
              <div class="exp-stat-value">{{ r.highestTransactionAmount | currency:r.currencyCode:'symbol':'1.2-2' }}</div>
            </div>
            <span class="exp-stat-icon is-warn"><mat-icon>arrow_upward</mat-icon></span>
          </div>
        </section>

        @if (reportType() !== 'history' && reportType() !== 'budget') {
          <section class="exp-grid-2">
            <div class="exp-card">
              <h2 class="exp-card-title">Expense Trend</h2>
              <app-expense-chart type="line" [points]="trendPoints()" label="Amount" [height]="260" />
            </div>
            <div class="exp-card">
              <h2 class="exp-card-title">{{ reportType() === 'payment_method' ? 'Payment Method Breakdown' : 'Category Breakdown' }}</h2>
              <app-expense-chart
                [type]="reportType() === 'payment_method' ? 'bar' : 'doughnut'"
                [points]="reportType() === 'payment_method' ? methodPoints() : categoryPoints()"
                label="Share"
                [height]="260" />
            </div>
          </section>
        }

        @if (reportType() === 'budget') {
          <section class="exp-card" style="padding:0; overflow:hidden;">
            <div class="exp-table-scroll exp-desktop-only">
              <table class="exp-table">
                <thead><tr><th>Budget</th><th>Category</th><th>Limit</th><th>Actual Spent</th><th>Remaining</th><th>Utilization</th><th>Status</th></tr></thead>
                <tbody>
                  @for (b of r.budgets; track b.id) {
                    <tr>
                      <td><strong>{{ b.name }}</strong></td>
                      <td>{{ b.categoryName }}</td>
                      <td class="exp-mono">{{ b.amount | currency:r.currencyCode:'symbol':'1.2-2' }}</td>
                      <td class="exp-mono">{{ b.actualSpent | currency:r.currencyCode:'symbol':'1.2-2' }}</td>
                      <td class="exp-mono" [class.exp-amount-neg]="b.remainingAmount < 0">{{ b.remainingAmount | currency:r.currencyCode:'symbol':'1.2-2' }}</td>
                      <td class="exp-mono">{{ b.utilizationPercent | number:'1.1-1' }}%</td>
                      <td><span class="status-badge" [class.status--in]="b.alertLevel === 'Normal'" [class.status--low]="b.alertLevel === 'Warning'" [class.status--danger]="b.alertLevel === 'Critical' || b.alertLevel === 'Exceeded'">{{ b.alertLevel }}</span></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <div class="exp-mobile-only exp-mobile-list">
              @for (b of r.budgets; track b.id) {
                <article class="exp-mobile-item">
                  <div class="exp-mobile-item-top">
                    <span class="exp-mobile-item-title">{{ b.name }}</span>
                    <span class="status-badge" [class.status--in]="b.alertLevel === 'Normal'" [class.status--low]="b.alertLevel === 'Warning'" [class.status--danger]="b.alertLevel === 'Critical' || b.alertLevel === 'Exceeded'">{{ b.alertLevel }}</span>
                  </div>
                  <div class="exp-mobile-item-meta">
                    <span>{{ b.categoryName }}</span>
                    <span class="exp-mono">{{ b.utilizationPercent | number:'1.1-1' }}%</span>
                  </div>
                  <div class="exp-mobile-item-meta exp-mono">
                    <span>Spent: <strong>{{ b.actualSpent | currency:r.currencyCode:'symbol':'1.2-2' }}</strong></span>
                    <span>Limit: {{ b.amount | currency:r.currencyCode:'symbol':'1.2-2' }}</span>
                    <span [class.exp-amount-neg]="b.remainingAmount < 0">Left: {{ b.remainingAmount | currency:r.currencyCode:'symbol':'1.2-2' }}</span>
                  </div>
                </article>
              }
            </div>
          </section>
        } @else if (reportType() === 'history') {
          <section class="exp-card" style="padding:0; overflow:hidden;">
            <div class="exp-table-scroll exp-desktop-only">
              <table class="exp-table">
                <thead><tr><th>Timestamp</th><th>Entity</th><th>Action</th><th>Summary</th><th>By</th></tr></thead>
                <tbody>
                  @for (h of r.history; track h.id) {
                    <tr>
                      <td>{{ h.timestampUtc | date:'medium' }}</td>
                      <td>{{ h.entityType }}</td>
                      <td><span class="status-badge status--active">{{ h.action }}</span></td>
                      <td>{{ h.summary }}</td>
                      <td>{{ h.performedByName }} ({{ h.performedByRole }})</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <div class="exp-mobile-only exp-mobile-list">
              @for (h of r.history; track h.id) {
                <article class="exp-mobile-item">
                  <div class="exp-mobile-item-top">
                    <span class="exp-mobile-item-title">{{ h.summary }}</span>
                    <span class="status-badge status--active">{{ h.action }}</span>
                  </div>
                  <div class="exp-mobile-item-meta">
                    <span>{{ h.entityType }}</span>
                    <span>{{ h.performedByName }} ({{ h.performedByRole }})</span>
                    <span>{{ h.timestampUtc | date:'short' }}</span>
                  </div>
                </article>
              }
            </div>
          </section>
        } @else {
          <section class="exp-card" style="padding:0; overflow:hidden;">
            <div class="exp-table-scroll exp-desktop-only">
              <table class="exp-table">
                <thead><tr><th>Date</th><th>Title</th><th>Category</th><th>Payment Method</th><th>Vendor</th><th>Amount</th></tr></thead>
                <tbody>
                  @for (e of r.transactions; track e.id) {
                    <tr>
                      <td>{{ e.expenseDate | date:'mediumDate' }}</td>
                      <td><strong>{{ e.title }}</strong></td>
                      <td>{{ e.categoryName || 'Uncategorized' }}</td>
                      <td>{{ e.paymentMethodName || 'Unspecified' }}</td>
                      <td>{{ e.vendorName || e.paidTo || '—' }}</td>
                      <td class="exp-mono">{{ e.amount | currency:r.currencyCode:'symbol':'1.2-2' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <div class="exp-mobile-only exp-mobile-list">
              @for (e of r.transactions; track e.id) {
                <article class="exp-mobile-item">
                  <div class="exp-mobile-item-top">
                    <span class="exp-mobile-item-title">{{ e.title }}</span>
                    <span class="exp-mobile-item-amount">{{ e.amount | currency:r.currencyCode:'symbol':'1.2-2' }}</span>
                  </div>
                  <div class="exp-mobile-item-meta">
                    <span>{{ e.expenseDate | date:'mediumDate' }}</span>
                    <span>{{ e.categoryName || 'Uncategorized' }}</span>
                    <span>{{ e.paymentMethodName || 'Unspecified' }}</span>
                    @if (e.vendorName || e.paidTo) { <span>{{ e.vendorName || e.paidTo }}</span> }
                  </div>
                </article>
              }
            </div>
          </section>
        }
      }
    </div>
  `,
  styleUrl: '../../styles/expense-shared.scss',
  styles: [`.exp-input { padding: 8px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--paper); color: var(--ink); font-size: 0.85rem; min-width: 0; }`],
})
export class ExpenseReportsComponent implements OnInit {
  private api = inject(ExpenseApiService);
  private snack = inject(MatSnackBar);
  protected store = inject(ExpenseStore);

  readonly tabs = REPORT_TABS;
  readonly reportType = signal<ExpenseReportQuery['reportType']>('monthly');
  readonly startDate = signal('');
  readonly endDate = signal('');
  readonly categoryId = signal('');
  readonly paymentMethodId = signal('');
  readonly loading = signal(true);
  readonly report = signal<ExpenseReport | null>(null);

  readonly trendPoints = computed<ExpenseChartPoint[]>(() =>
    (this.report()?.trend ?? []).map((p) => ({ label: p.label, value: p.amount }))
  );
  readonly categoryPoints = computed<ExpenseChartPoint[]>(() =>
    (this.report()?.categories ?? []).map((c) => ({ label: c.categoryName, value: c.amount, color: c.color || undefined }))
  );
  readonly methodPoints = computed<ExpenseChartPoint[]>(() =>
    (this.report()?.paymentMethods ?? []).map((m) => ({ label: m.paymentMethodName, value: m.amount }))
  );

  ngOnInit(): void {
    this.store.loadPermissions();
    this.store.loadSettings();
    this.store.loadCategories(true);
    this.store.loadPaymentMethods(true);
    this.load();
  }

  selectTab(type: ExpenseReportQuery['reportType']): void {
    this.reportType.set(type);
    this.load();
  }

  private buildQuery(): ExpenseReportQuery {
    return {
      reportType: this.reportType(),
      dateRange: this.startDate() || this.endDate() ? 'custom' : undefined,
      startDate: this.startDate() || undefined,
      endDate: this.endDate() || undefined,
      categoryId: this.categoryId() || undefined,
      paymentMethodId: this.paymentMethodId() || undefined,
      page: 1,
      pageSize: 100,
    };
  }

  load(): void {
    this.loading.set(true);
    this.api.getReport(this.buildQuery()).subscribe({
      next: (r) => {
        this.report.set(r);
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.snack.open(err?.message || 'Failed to generate report.', 'Close', { duration: 4000 });
        this.loading.set(false);
      },
    });
  }

  export(format: 'csv' | 'xlsx' | 'pdf'): void {
    this.api.exportReport(this.buildQuery(), format).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `expense-report-${this.reportType()}.${format === 'xlsx' ? 'xls' : format}`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: (err: Error) => this.snack.open(err?.message || 'Export failed.', 'Close', { duration: 4000 }),
    });
  }
}

