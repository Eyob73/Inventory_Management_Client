import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ExpenseApiService } from '../../services/expense-api.service';
import { ExpenseStore } from '../../store/expense.store';
import { BudgetPeriodType, ExpenseBudget, ExpenseBudgetSummary } from '../../models/expense.model';
import { ExpenseSubnavComponent } from '../../components/expense-subnav/expense-subnav';
import { ConfirmDialogService } from '../../../../ui/confirm-dialog/confirm-dialog.service';

@Component({
  selector: 'app-expense-budgets',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, CurrencyPipe, DatePipe, DecimalPipe, MatIconModule, ExpenseSubnavComponent],
  template: `
    <div class="exp-page">
      <header class="exp-header">
        <div>
          <h1 class="exp-header-title">Expense Budgets</h1>
          <p class="exp-header-subtitle">Track actual paid spending against monthly, yearly, and custom limits. Unrecorded recurring templates are excluded.</p>
        </div>
        <button type="button" class="btn btn--primary" (click)="openCreate()">
          <mat-icon>add</mat-icon> New Budget
        </button>
      </header>

      <app-expense-subnav />

      @if (summary(); as s) {
        <section class="exp-stats-grid">
          <div class="exp-stat-card">
            <div>
              <div class="exp-stat-label">Active Budgets</div>
              <div class="exp-stat-value">{{ s.activeBudgets }}</div>
              <div class="exp-stat-sub">{{ s.warningCount }} warning · {{ s.criticalCount }} critical · {{ s.exceededCount }} exceeded</div>
            </div>
            <span class="exp-stat-icon"><mat-icon>savings</mat-icon></span>
          </div>
          <div class="exp-stat-card">
            <div>
              <div class="exp-stat-label">Total Budgeted</div>
              <div class="exp-stat-value">{{ s.totalBudgetedAmount | currency:store.currencyCode():'symbol':'1.2-2' }}</div>
            </div>
            <span class="exp-stat-icon is-cobalt"><mat-icon>account_balance</mat-icon></span>
          </div>
          <div class="exp-stat-card">
            <div>
              <div class="exp-stat-label">Actual Spent</div>
              <div class="exp-stat-value">{{ s.totalActualSpent | currency:store.currencyCode():'symbol':'1.2-2' }}</div>
              <div class="exp-stat-sub">{{ s.overallUtilizationPercent | number:'1.1-1' }}% utilized</div>
            </div>
            <span class="exp-stat-icon" [class.is-danger]="s.overallUtilizationPercent > 100" [class.is-warn]="s.overallUtilizationPercent >= 75 && s.overallUtilizationPercent <= 100">
              <mat-icon>pie_chart</mat-icon>
            </span>
          </div>
          <div class="exp-stat-card">
            <div>
              <div class="exp-stat-label">Remaining</div>
              <div class="exp-stat-value" [class.exp-amount-neg]="s.totalRemaining < 0">{{ s.totalRemaining | currency:store.currencyCode():'symbol':'1.2-2' }}</div>
            </div>
            <span class="exp-stat-icon"><mat-icon>trending_down</mat-icon></span>
          </div>
        </section>
      }

      @if (loading()) {
        <div class="exp-card"><p class="exp-muted">Loading budgets...</p></div>
      } @else if (budgets().length === 0) {
        <div class="exp-card exp-empty">
          <mat-icon>savings</mat-icon>
          <p>No budgets configured yet.</p>
          <button type="button" class="btn btn--primary btn--sm" (click)="openCreate()">Create First Budget</button>
        </div>
      } @else {
        <div class="exp-grid-3">
          @for (b of budgets(); track b.id) {
            <div class="exp-card">
              <div style="display:flex; justify-content:space-between; gap:10px; align-items:flex-start;">
                <div>
                  <div style="font-weight:700; color:var(--ink);">{{ b.name }}</div>
                  <div class="exp-muted">{{ b.categoryName }} · {{ b.periodType }}</div>
                </div>
                <span class="status-badge"
                      [class.status--in]="b.alertLevel === 'Normal'"
                      [class.status--low]="b.alertLevel === 'Warning'"
                      [class.status--danger]="b.alertLevel === 'Critical' || b.alertLevel === 'Exceeded'">
                  {{ b.alertLevel }}
                </span>
              </div>

              <div class="exp-progress-track" style="margin:14px 0 8px;">
                <div class="exp-progress-fill"
                     [class.is-warning]="b.alertLevel === 'Warning'"
                     [class.is-critical]="b.alertLevel === 'Critical'"
                     [class.is-exceeded]="b.alertLevel === 'Exceeded'"
                     [style.width.%]="Math.min(b.utilizationPercent, 100)"></div>
              </div>

              <div style="display:flex; justify-content:space-between; font-size:0.85rem; margin-bottom:6px;">
                <span class="exp-mono"><strong>{{ b.actualSpent | currency:store.currencyCode():'symbol':'1.2-2' }}</strong> spent</span>
                <span class="exp-mono">{{ b.utilizationPercent | number:'1.1-1' }}%</span>
              </div>
              <div class="exp-muted" style="display:flex; flex-direction:column; gap:3px; margin-bottom:12px;">
                <span>Limit: {{ b.amount | currency:store.currencyCode():'symbol':'1.2-2' }} · Remaining: <strong [class.exp-amount-neg]="b.remainingAmount < 0">{{ b.remainingAmount | currency:store.currencyCode():'symbol':'1.2-2' }}</strong></span>
                <span>{{ b.startDate | date:'mediumDate' }} – {{ b.endDate | date:'mediumDate' }}</span>
                <span>Thresholds: Warn {{ b.warningThresholdPercent }}% · Critical {{ b.criticalThresholdPercent }}%</span>
              </div>

              <div style="display:flex; gap:8px;">
                <button type="button" class="btn btn--outline btn--sm" (click)="openEdit(b)">Edit</button>
                <button type="button" class="btn btn--ghost btn--sm" style="color:var(--rose);" (click)="remove(b)">Delete</button>
              </div>
            </div>
          }
        </div>
      }

      @if (modalOpen()) {
        <div class="exp-modal-backdrop" (click)="modalOpen.set(false)">
          <div class="exp-modal" (click)="$event.stopPropagation()">
            <div class="exp-modal-header">
              <h2>{{ editingId() ? 'Edit Budget' : 'New Expense Budget' }}</h2>
              <button type="button" class="btn btn--ghost btn--sm" (click)="modalOpen.set(false)"><mat-icon>close</mat-icon></button>
            </div>
            <div class="exp-form-grid">
              <div class="exp-field exp-form-full">
                <label>Budget Name *</label>
                <input type="text" [(ngModel)]="form.name" placeholder="e.g., Monthly Operations Budget" />
              </div>
              <div class="exp-field">
                <label>Category (leave blank for all)</label>
                <select [(ngModel)]="form.categoryId">
                  <option value="">All Categories (Overall)</option>
                  @for (c of store.activeCategories(); track c.id) { <option [value]="c.id">{{ c.name }}</option> }
                </select>
              </div>
              <div class="exp-field">
                <label>Period Type</label>
                <select [(ngModel)]="form.periodType" (ngModelChange)="applyPeriodDefaults($event)">
                  <option value="Monthly">Monthly</option>
                  <option value="Yearly">Yearly</option>
                  <option value="Custom">Custom</option>
                </select>
              </div>
              <div class="exp-field">
                <label>Budget Limit *</label>
                <input type="number" step="0.01" min="0.01" [(ngModel)]="form.amount" />
              </div>
              <div class="exp-field">
                <label>Active</label>
                <select [(ngModel)]="form.isActive">
                  <option [ngValue]="true">Active</option>
                  <option [ngValue]="false">Inactive</option>
                </select>
              </div>
              <div class="exp-field">
                <label>Start Date *</label>
                <input type="date" [(ngModel)]="form.startDate" />
              </div>
              <div class="exp-field">
                <label>End Date *</label>
                <input type="date" [(ngModel)]="form.endDate" />
              </div>
              <div class="exp-field">
                <label>Warning Threshold (%)</label>
                <input type="number" min="1" max="99" [(ngModel)]="form.warningThresholdPercent" />
              </div>
              <div class="exp-field">
                <label>Critical Threshold (%)</label>
                <input type="number" min="2" max="100" [(ngModel)]="form.criticalThresholdPercent" />
              </div>
              <div class="exp-field exp-form-full">
                <label>Notes</label>
                <input type="text" [(ngModel)]="form.notes" />
              </div>
            </div>
            <div class="exp-modal-footer">
              <button type="button" class="btn btn--outline" (click)="modalOpen.set(false)">Cancel</button>
              <button type="button" class="btn btn--primary" (click)="save()">Save Budget</button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styleUrl: '../../styles/expense-shared.scss',
  styles: [`
    .exp-field { display: flex; flex-direction: column; gap: 6px; }
    .exp-field label { font-size: 0.82rem; font-weight: 600; color: var(--slate); }
    .exp-field input, .exp-field select { padding: 9px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--paper); color: var(--ink); }
  `],
})
export class ExpenseBudgetsComponent implements OnInit {
  private api = inject(ExpenseApiService);
  private snack = inject(MatSnackBar);
  private confirm = inject(ConfirmDialogService);
  protected store = inject(ExpenseStore);
  protected readonly Math = Math;

  readonly loading = signal(true);
  readonly budgets = signal<ExpenseBudget[]>([]);
  readonly summary = signal<ExpenseBudgetSummary | null>(null);
  readonly modalOpen = signal(false);
  readonly editingId = signal<string | null>(null);

  form = this.blankForm();

  private blankForm() {
    const now = new Date();
    const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const last = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0));
    return {
      name: '',
      categoryId: '',
      periodType: 'Monthly' as BudgetPeriodType,
      amount: 0,
      startDate: first.toISOString().slice(0, 10),
      endDate: last.toISOString().slice(0, 10),
      warningThresholdPercent: 75,
      criticalThresholdPercent: 90,
      isActive: true,
      notes: '',
    };
  }

  ngOnInit(): void {
    this.store.loadPermissions();
    this.store.loadSettings();
    this.store.loadCategories(false);
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getBudgets().subscribe({
      next: (list) => {
        this.budgets.set(list);
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.snack.open(err?.message || 'Failed to load budgets.', 'Close', { duration: 4000 });
        this.loading.set(false);
      },
    });
    this.api.getBudgetSummary().subscribe({ next: (s) => this.summary.set(s), error: () => {} });
  }

  applyPeriodDefaults(period: BudgetPeriodType): void {
    const now = new Date();
    if (period === 'Monthly') {
      this.form.startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
      this.form.endDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
    } else if (period === 'Yearly') {
      this.form.startDate = new Date(Date.UTC(now.getUTCFullYear(), 0, 1)).toISOString().slice(0, 10);
      this.form.endDate = new Date(Date.UTC(now.getUTCFullYear(), 11, 31)).toISOString().slice(0, 10);
    }
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form = this.blankForm();
    this.form.warningThresholdPercent = this.store.settings()?.defaultWarningThresholdPercent ?? 75;
    this.form.criticalThresholdPercent = this.store.settings()?.defaultCriticalThresholdPercent ?? 90;
    this.modalOpen.set(true);
  }

  openEdit(b: ExpenseBudget): void {
    this.editingId.set(b.id);
    this.form = {
      name: b.name,
      categoryId: b.categoryId || '',
      periodType: b.periodType,
      amount: b.amount,
      startDate: b.startDate.slice(0, 10),
      endDate: b.endDate.slice(0, 10),
      warningThresholdPercent: b.warningThresholdPercent,
      criticalThresholdPercent: b.criticalThresholdPercent,
      isActive: b.isActive,
      notes: b.notes || '',
    };
    this.modalOpen.set(true);
  }

  save(): void {
    if (!this.form.name.trim() || this.form.amount <= 0) {
      this.snack.open('Name and positive budget limit are required.', 'Close', { duration: 3000 });
      return;
    }
    const payload = {
      ...this.form,
      categoryId: this.form.categoryId || null,
      startDate: `${this.form.startDate}T00:00:00Z`,
      endDate: `${this.form.endDate}T23:59:59Z`,
    };
    const id = this.editingId();
    const obs$ = id ? this.api.updateBudget(id, payload) : this.api.createBudget(payload);
    obs$.subscribe({
      next: () => {
        this.modalOpen.set(false);
        this.snack.open(id ? 'Budget updated.' : 'Budget created.', 'Close', { duration: 3000, panelClass: ['snackbar-success'] });
        this.load();
      },
      error: (err: Error) => this.snack.open(err?.message || 'Save failed.', 'Close', { duration: 4000 }),
    });
  }

  remove(b: ExpenseBudget): void {
    this.confirm.confirmDelete('budget', b.name).subscribe((ok) => {
      if (!ok) return;
      this.api.deleteBudget(b.id).subscribe({ next: () => this.load(), error: (e: Error) => this.snack.open(e.message, 'Close', { duration: 4000 }) });
    });
  }
}

