import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { ExpenseApiService } from '../../services/expense-api.service';
import { ExpenseStore } from '../../store/expense.store';
import { ExpenseDashboard } from '../../models/expense.model';
import { ExpenseSubnavComponent } from '../../components/expense-subnav/expense-subnav';
import { ExpenseChartComponent, ExpenseChartPoint } from '../../components/expense-chart/expense-chart';
import { CardSkeleton } from '../../../../ui/card-skeleton/card-skeleton';

const DATE_PRESETS = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'this_week', label: 'This Week' },
  { key: 'last_week', label: 'Last Week' },
  { key: 'this_month', label: 'This Month' },
  { key: 'last_month', label: 'Last Month' },
  { key: 'this_year', label: 'This Year' },
  { key: 'custom', label: 'Custom Range' },
] as const;

@Component({
  selector: 'app-expense-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    CurrencyPipe,
    DatePipe,
    DecimalPipe,
    MatIconModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatDatepickerModule,
    MatNativeDateModule,
    ExpenseSubnavComponent,
    ExpenseChartComponent,
    CardSkeleton,
  ],
  template: `
    <div class="exp-page">
      <header class="exp-header">
        <div>
          <h1 class="exp-header-title">Expense Tracker Dashboard</h1>
          <p class="exp-header-subtitle">Real-time independent spending summaries, trends, and budget alerts.</p>
        </div>
        <div class="exp-header-actions">
          @if (store.canViewReports()) {
            <a routerLink="/expenses/reports" class="btn btn--outline">
              <mat-icon>bar_chart</mat-icon> Reports
            </a>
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
          <div class="exp-chip-row">
            @for (preset of presets; track preset.key) {
              <button
                type="button"
                class="exp-chip"
                [class.is-active]="dateRange() === preset.key"
                (click)="selectPreset(preset.key)">
                {{ preset.label }}
              </button>
            }
          </div>
          @if (dateRange() === 'custom') {
            <div class="exp-custom-dates exp-filter-full">
              <input type="date" class="exp-date-input" [ngModel]="customStart()" (ngModelChange)="customStart.set($event)" aria-label="Start date" />
              <span class="exp-muted exp-filter-sep">to</span>
              <input type="date" class="exp-date-input" [ngModel]="customEnd()" (ngModelChange)="customEnd.set($event)" aria-label="End date" />
              <button type="button" class="btn btn--primary btn--sm" (click)="load()">Apply</button>
            </div>
          }
        </div>
      </section>

      @if (error()) {
        <div class="exp-error-banner">
          <span>{{ error() }}</span>
          <button type="button" class="btn btn--sm btn--outline" (click)="load()">Retry</button>
        </div>
      }

      @if (loading()) {
        <div class="exp-stats-grid">
          <app-card-skeleton type="kpi" />
          <app-card-skeleton type="kpi" />
          <app-card-skeleton type="kpi" />
          <app-card-skeleton type="kpi" />
          <app-card-skeleton type="kpi" />
          <app-card-skeleton type="kpi" />
        </div>
        <div class="exp-grid-2">
          <app-card-skeleton type="chart" />
          <app-card-skeleton type="chart" />
        </div>
      } @else if (data(); as d) {
        <section class="exp-stats-grid">
          <div class="exp-stat-card">
            <div>
              <div class="exp-stat-label">Selected Range</div>
              <div class="exp-stat-value">{{ d.totalForSelectedRange | currency:d.currencyCode:'symbol':'1.2-2' }}</div>
              <div class="exp-stat-sub">
                {{ d.expenseCountForSelectedRange }} txn ·
                <span [class.exp-amount-neg]="d.periodChangePercent > 0" [class.exp-amount-pos]="d.periodChangePercent < 0">
                  {{ d.periodChangePercent > 0 ? '+' : '' }}{{ d.periodChangePercent | number:'1.1-1' }}% vs prior
                </span>
              </div>
            </div>
            <span class="exp-stat-icon"><mat-icon>date_range</mat-icon></span>
          </div>

          <div class="exp-stat-card">
            <div>
              <div class="exp-stat-label">Total All Time</div>
              <div class="exp-stat-value">{{ d.totalExpensesAllTime | currency:d.currencyCode:'symbol':'1.2-2' }}</div>
              <div class="exp-stat-sub">Paid recorded expenses</div>
            </div>
            <span class="exp-stat-icon is-cobalt"><mat-icon>account_balance_wallet</mat-icon></span>
          </div>

          <div class="exp-stat-card">
            <div>
              <div class="exp-stat-label">Today</div>
              <div class="exp-stat-value">{{ d.expensesToday | currency:d.currencyCode:'symbol':'1.2-2' }}</div>
              <div class="exp-stat-sub">This Week: {{ d.expensesThisWeek | currency:d.currencyCode:'symbol':'1.0-0' }}</div>
            </div>
            <span class="exp-stat-icon"><mat-icon>today</mat-icon></span>
          </div>

          <div class="exp-stat-card">
            <div>
              <div class="exp-stat-label">This Month</div>
              <div class="exp-stat-value">{{ d.expensesThisMonth | currency:d.currencyCode:'symbol':'1.2-2' }}</div>
              <div class="exp-stat-sub">This Year: {{ d.expensesThisYear | currency:d.currencyCode:'symbol':'1.0-0' }}</div>
            </div>
            <span class="exp-stat-icon is-cobalt"><mat-icon>calendar_month</mat-icon></span>
          </div>

          <div class="exp-stat-card">
            <div>
              <div class="exp-stat-label">Avg Daily Spend</div>
              <div class="exp-stat-value">{{ d.averageDailyExpense | currency:d.currencyCode:'symbol':'1.2-2' }}</div>
              <div class="exp-stat-sub">Top: {{ d.highestCategory?.categoryName || 'None yet' }}</div>
            </div>
            <span class="exp-stat-icon"><mat-icon>trending_up</mat-icon></span>
          </div>

          <div class="exp-stat-card">
            <div>
              <div class="exp-stat-label">Unpaid Due</div>
              <div class="exp-stat-value">{{ d.unpaidDueAmount | currency:d.currencyCode:'symbol':'1.2-2' }}</div>
              <div class="exp-stat-sub">{{ d.unpaidDueCount }} pending · {{ d.activeRecurringCount }} active recurring</div>
            </div>
            <span class="exp-stat-icon" [class.is-warn]="d.unpaidDueCount > 0"><mat-icon>pending_actions</mat-icon></span>
          </div>
        </section>

        @if (d.budgetAlerts.length > 0) {
          <section class="exp-card">
            <h2 class="exp-card-title"><mat-icon>warning_amber</mat-icon> Budget Alerts</h2>
            <div class="exp-alerts-list">
              @for (alert of d.budgetAlerts; track alert.id) {
                <div class="exp-alert-item" [class.is-critical]="alert.alertLevel === 'Critical'" [class.is-exceeded]="alert.alertLevel === 'Exceeded'">
                  <div style="flex: 1; min-width: 0;">
                    <div style="display:flex; justify-content:space-between; gap:8px; align-items:center; flex-wrap:wrap;">
                      <strong>{{ alert.name }} <span class="exp-muted">({{ alert.categoryName }})</span></strong>
                      <span class="status-badge" [class.status--danger]="alert.alertLevel === 'Exceeded' || alert.alertLevel === 'Critical'" [class.status--low]="alert.alertLevel === 'Warning'">
                        {{ alert.alertLevel }} · {{ alert.utilizationPercent | number:'1.0-1' }}%
                      </span>
                    </div>
                    <div class="exp-progress-track" style="margin-top:8px;">
                      <div class="exp-progress-fill"
                           [class.is-warning]="alert.alertLevel === 'Warning'"
                           [class.is-critical]="alert.alertLevel === 'Critical'"
                           [class.is-exceeded]="alert.alertLevel === 'Exceeded'"
                           [style.width.%]="Math.min(alert.utilizationPercent, 100)"></div>
                    </div>
                    <div class="exp-muted" style="margin-top:4px;">
                      Spent {{ alert.actualSpent | currency:d.currencyCode:'symbol':'1.2-2' }} of {{ alert.amount | currency:d.currencyCode:'symbol':'1.2-2' }}
                    </div>
                  </div>
                  <a routerLink="/expenses/budgets" class="btn btn--outline btn--sm">View</a>
                </div>
              }
            </div>
          </section>
        }

        <section class="exp-grid-2">
          <div class="exp-card">
            <h2 class="exp-card-title"><mat-icon>show_chart</mat-icon> Monthly Expense Trend (12 Months)</h2>
            <app-expense-chart type="line" [points]="trendPoints()" label="Expenses" [height]="270" />
          </div>
          <div class="exp-card">
            <h2 class="exp-card-title"><mat-icon>donut_large</mat-icon> Distribution by Category</h2>
            <app-expense-chart type="doughnut" [points]="categoryPoints()" label="Category Spend" [height]="270" />
          </div>
        </section>

        <section class="exp-grid-2">
          <div class="exp-card">
            <h2 class="exp-card-title"><mat-icon>payments</mat-icon> Payment Method Distribution</h2>
            <app-expense-chart type="bar" [points]="methodPoints()" label="Method Total" [height]="250" color="#0e8c7f" />
          </div>

          <div class="exp-card">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; gap:8px; flex-wrap:wrap;">
              <h2 class="exp-card-title" style="margin:0;"><mat-icon>history</mat-icon> Most Recent Expenses</h2>
              <a routerLink="/expenses/list" class="btn btn--ghost btn--sm">View all</a>
            </div>

            @if (d.recentExpenses.length === 0) {
              <div class="exp-empty">
                <mat-icon>receipt_long</mat-icon>
                <p>No expenses recorded yet.</p>
                @if (store.canCreate()) {
                  <a routerLink="/expenses/new" class="btn btn--primary btn--sm">Record First Expense</a>
                }
              </div>
            } @else {
              <div class="exp-recent-list">
                @for (item of d.recentExpenses; track item.id) {
                  <a [routerLink]="['/expenses', item.id]" class="exp-recent-row">
                    <span class="exp-icon-dot" [style.background]="item.categoryColor || '#41674b'">
                      <mat-icon>{{ item.categoryIcon || 'category' }}</mat-icon>
                    </span>
                    <div class="exp-recent-meta">
                      <div class="exp-recent-title">{{ item.title }}</div>
                      <div class="exp-muted">
                        {{ item.categoryName || 'Uncategorized' }} · {{ item.expenseDate | date:'mediumDate' }}
                        @if (item.paymentMethodName) { · {{ item.paymentMethodName }} }
                      </div>
                    </div>
                    <div class="exp-recent-right">
                      <div class="exp-mono" style="font-weight:700;">{{ item.amount | currency:d.currencyCode:'symbol':'1.2-2' }}</div>
                      <span class="status-badge" [class.status--in]="item.status === 'Paid'" [class.status--low]="item.status === 'Unpaid'">{{ item.status }}</span>
                    </div>
                  </a>
                }
              </div>
            }
          </div>
        </section>
      }
    </div>
  `,
  styleUrl: '../../styles/expense-shared.scss',
  styles: [`
    .exp-custom-dates { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; width: 100%; }
    .exp-date-input { padding: 7px 10px; border: 1px solid var(--border); border-radius: 10px; background: var(--paper); color: var(--ink); font-size: 0.85rem; min-width: 0; }
    .exp-alerts-list { display: flex; flex-direction: column; gap: 10px; }
    .exp-recent-list { display: flex; flex-direction: column; gap: 6px; }
    .exp-recent-row {
      display: flex; align-items: center; gap: 10px; padding: 10px; border-radius: 12px;
      text-decoration: none; color: inherit; border: 1px solid transparent; transition: all var(--transition-fast); min-width: 0;
    }
    .exp-recent-row:hover { background: var(--row-hover); border-color: var(--border); }
    .exp-recent-meta { flex: 1; min-width: 0; }
    .exp-recent-title { font-weight: 600; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .exp-recent-right { text-align: right; display: flex; flex-direction: column; align-items: flex-end; gap: 3px; flex-shrink: 0; }
    @media (max-width: 640px) {
      .exp-custom-dates { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .exp-custom-dates .exp-date-input { width: 100%; }
      .exp-custom-dates > .btn { grid-column: 1 / -1; width: 100%; }
      .exp-recent-row { padding: 8px; }
    }
  `],
})
export class ExpenseDashboardComponent implements OnInit {
  private api = inject(ExpenseApiService);
  protected store = inject(ExpenseStore);
  protected readonly Math = Math;

  readonly presets = DATE_PRESETS;
  readonly dateRange = signal<string>('this_month');
  readonly customStart = signal<string>('');
  readonly customEnd = signal<string>('');
  readonly loading = signal<boolean>(true);
  readonly error = signal<string | null>(null);
  readonly data = signal<ExpenseDashboard | null>(null);

  readonly trendPoints = computed<ExpenseChartPoint[]>(() =>
    (this.data()?.monthlyTrends ?? []).map((p) => ({ label: p.label, value: p.amount }))
  );

  readonly categoryPoints = computed<ExpenseChartPoint[]>(() =>
    (this.data()?.categoryDistribution ?? []).slice(0, 8).map((c) => ({
      label: c.categoryName,
      value: c.amount,
      color: c.color || undefined,
    }))
  );

  readonly methodPoints = computed<ExpenseChartPoint[]>(() =>
    (this.data()?.paymentMethodDistribution ?? []).map((m) => ({
      label: m.paymentMethodName,
      value: m.amount,
    }))
  );

  ngOnInit(): void {
    this.store.loadPermissions();
    this.store.loadSettings();
    this.load();
  }

  selectPreset(key: string): void {
    this.dateRange.set(key);
    if (key !== 'custom') {
      this.load();
    }
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    const range = this.dateRange();
    const start = range === 'custom' && this.customStart() ? this.customStart() : null;
    const end = range === 'custom' && this.customEnd() ? this.customEnd() : null;

    this.api.getDashboard(range, start, end).subscribe({
      next: (res) => {
        this.data.set(res);
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.error.set(err?.message || 'Unable to load expense dashboard.');
        this.loading.set(false);
      },
    });
  }
}
