import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ExpenseApiService } from '../../services/expense-api.service';
import { ExpenseStore } from '../../store/expense.store';
import { RecurrenceFrequency, RecurringExpense } from '../../models/expense.model';
import { ExpenseSubnavComponent } from '../../components/expense-subnav/expense-subnav';
import { ConfirmDialogService } from '../../../../ui/confirm-dialog/confirm-dialog.service';

@Component({
  selector: 'app-recurring-expenses',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, CurrencyPipe, DatePipe, MatIconModule, ExpenseSubnavComponent],
  template: `
    <div class="exp-page">
      <header class="exp-header">
        <div>
          <h1 class="exp-header-title">Recurring Expenses</h1>
          <p class="exp-header-subtitle">Templates are kept separate from paid transactions. Generated bills remain Unpaid until marked Paid (unless auto-mark is enabled).</p>
        </div>
        <div class="exp-header-actions">
          <button type="button" class="btn btn--outline" (click)="processDue()">
            <mat-icon>sync</mat-icon> Process Due Now
          </button>
          <button type="button" class="btn btn--primary" (click)="openCreate()">
            <mat-icon>add</mat-icon> New Recurring Rule
          </button>
        </div>
      </header>

      <app-expense-subnav />

      @if (loading()) {
        <div class="exp-card"><p class="exp-muted">Loading recurring templates...</p></div>
      } @else if (items().length === 0) {
        <div class="exp-card exp-empty">
          <mat-icon>autorenew</mat-icon>
          <p>No recurring expense templates configured yet.</p>
          <button type="button" class="btn btn--primary btn--sm" (click)="openCreate()">Create First Template</button>
        </div>
      } @else {
        <div class="exp-grid-3">
          @for (r of items(); track r.id) {
            <div class="exp-card">
              <div style="display:flex; justify-content:space-between; gap:10px; align-items:flex-start;">
                <div>
                  <div style="font-weight:700; color:var(--ink);">{{ r.title }}</div>
                  <div class="exp-muted">{{ r.categoryName || 'Uncategorized' }} · {{ r.frequency }} (every {{ r.intervalCount }})</div>
                </div>
                <div class="exp-mono" style="font-weight:700;">{{ r.expectedAmount | currency:store.currencyCode():'symbol':'1.2-2' }}</div>
              </div>

              <div style="display:flex; gap:6px; flex-wrap:wrap; margin:10px 0;">
                <span class="status-badge"
                      [class.status--in]="r.status === 'Active'"
                      [class.status--low]="r.status === 'Paused'"
                      [class.status--out]="r.status === 'Terminated'">
                  {{ r.status }}
                </span>
                @if (r.missedPeriodsCount > 0) {
                  <span class="status-badge status--danger">{{ r.missedPeriodsCount }} missed</span>
                }
                <span class="exp-muted" style="align-self:center;">{{ r.generatedExpenseCount }} generated</span>
              </div>

              <div class="exp-muted" style="display:flex; flex-direction:column; gap:4px; margin-bottom:12px;">
                <span>Next due: <strong>{{ r.nextDueDate | date:'mediumDate' }}</strong></span>
                @if (r.endDate) { <span>Ends: {{ r.endDate | date:'mediumDate' }}</span> }
                <span>Mode: {{ r.autoMarkPaid ? 'Auto mark Paid' : 'Create as Unpaid Due' }} · {{ r.catchUpMissedPeriods ? 'Catch up missed' : 'Skip stale missed' }}</span>
              </div>

              <div style="display:flex; gap:6px; flex-wrap:wrap;">
                @if (r.status === 'Active') {
                  <button type="button" class="btn btn--primary btn--sm" (click)="generateNow(r)">Generate</button>
                  <button type="button" class="btn btn--outline btn--sm" (click)="pause(r)">Pause</button>
                }
                @if (r.status === 'Paused') {
                  <button type="button" class="btn btn--primary btn--sm" (click)="resume(r)">Resume</button>
                }
                @if (r.status !== 'Terminated' && r.status !== 'Completed') {
                  <button type="button" class="btn btn--ghost btn--sm" (click)="openEdit(r)">Edit</button>
                  <button type="button" class="btn btn--ghost btn--sm" style="color:var(--rose);" (click)="terminate(r)">Terminate</button>
                }
                <button type="button" class="btn btn--ghost btn--sm" style="color:var(--rose);" (click)="remove(r)">Delete</button>
              </div>
            </div>
          }
        </div>
      }

      @if (modalOpen()) {
        <div class="exp-modal-backdrop" (click)="modalOpen.set(false)">
          <div class="exp-modal" (click)="$event.stopPropagation()">
            <div class="exp-modal-header">
              <h2>{{ editingId() ? 'Edit Recurring Expense' : 'New Recurring Expense' }}</h2>
              <button type="button" class="btn btn--ghost btn--sm" (click)="modalOpen.set(false)"><mat-icon>close</mat-icon></button>
            </div>
            <div class="exp-form-grid">
              <div class="exp-field exp-form-full">
                <label>Title *</label>
                <input type="text" [(ngModel)]="form.title" placeholder="e.g., Monthly Shop Rent" />
              </div>
              <div class="exp-field">
                <label>Expected Amount *</label>
                <input type="number" step="0.01" min="0.01" [(ngModel)]="form.expectedAmount" />
              </div>
              <div class="exp-field">
                <label>Frequency</label>
                <select [(ngModel)]="form.frequency">
                  @for (f of frequencies; track f) { <option [value]="f">{{ f }}</option> }
                </select>
              </div>
              <div class="exp-field">
                <label>Interval Count</label>
                <input type="number" min="1" [(ngModel)]="form.intervalCount" />
              </div>
              @if (form.frequency === 'Custom') {
                <div class="exp-field">
                  <label>Custom Interval (Days) *</label>
                  <input type="number" min="1" [(ngModel)]="form.customIntervalDays" />
                </div>
              }
              <div class="exp-field">
                <label>Category</label>
                <select [(ngModel)]="form.categoryId">
                  <option value="">Uncategorized</option>
                  @for (c of store.activeCategories(); track c.id) { <option [value]="c.id">{{ c.name }}</option> }
                </select>
              </div>
              <div class="exp-field">
                <label>Payment Method</label>
                <select [(ngModel)]="form.paymentMethodId">
                  <option value="">Unspecified</option>
                  @for (p of store.activePaymentMethods(); track p.id) { <option [value]="p.id">{{ p.name }}</option> }
                </select>
              </div>
              <div class="exp-field">
                <label>Start Date *</label>
                <input type="date" [(ngModel)]="form.startDate" />
              </div>
              <div class="exp-field">
                <label>End Date (optional)</label>
                <input type="date" [(ngModel)]="form.endDate" />
              </div>
              <div class="exp-field">
                <label>Vendor</label>
                <input type="text" [(ngModel)]="form.vendorName" />
              </div>
              <div class="exp-field">
                <label>Paid To</label>
                <input type="text" [(ngModel)]="form.paidTo" />
              </div>
              <div class="exp-field exp-form-full" style="gap:8px;">
                <label class="exp-check"><input type="checkbox" [(ngModel)]="form.autoGenerate" /> Auto-generate expense on due date</label>
                <label class="exp-check"><input type="checkbox" [(ngModel)]="form.autoMarkPaid" /> Automatically mark generated expense as Paid (leave off to require manual payment confirmation)</label>
                <label class="exp-check"><input type="checkbox" [(ngModel)]="form.catchUpMissedPeriods" /> Catch up missed past periods (max 12 per run)</label>
              </div>
            </div>
            <div class="exp-modal-footer">
              <button type="button" class="btn btn--outline" (click)="modalOpen.set(false)">Cancel</button>
              <button type="button" class="btn btn--primary" (click)="save()">Save Template</button>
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
    .exp-field input:not([type="checkbox"]), .exp-field select { padding: 9px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--paper); color: var(--ink); }
    .exp-check { display: flex; align-items: center; gap: 8px; cursor: pointer; font-weight: 500 !important; color: var(--ink) !important; }
  `],
})
export class RecurringExpensesComponent implements OnInit {
  private api = inject(ExpenseApiService);
  private snack = inject(MatSnackBar);
  private confirm = inject(ConfirmDialogService);
  protected store = inject(ExpenseStore);

  readonly frequencies: RecurrenceFrequency[] = ['Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly', 'Custom'];
  readonly loading = signal(true);
  readonly items = signal<RecurringExpense[]>([]);
  readonly modalOpen = signal(false);
  readonly editingId = signal<string | null>(null);

  form = this.blankForm();

  private blankForm() {
    return {
      title: '',
      expectedAmount: 0,
      frequency: 'Monthly' as RecurrenceFrequency,
      intervalCount: 1,
      customIntervalDays: null as number | null,
      categoryId: '',
      paymentMethodId: '',
      vendorName: '',
      paidTo: '',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: '',
      autoGenerate: true,
      autoMarkPaid: false,
      catchUpMissedPeriods: false,
    };
  }

  ngOnInit(): void {
    this.store.loadPermissions();
    this.store.loadSettings();
    this.store.loadCategories(false);
    this.store.loadPaymentMethods(false);
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getRecurringExpenses({ pageSize: 100 }).subscribe({
      next: (res) => {
        this.items.set(res.items);
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.snack.open(err?.message || 'Failed to load recurring templates.', 'Close', { duration: 4000 });
        this.loading.set(false);
      },
    });
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form = this.blankForm();
    this.modalOpen.set(true);
  }

  openEdit(r: RecurringExpense): void {
    this.editingId.set(r.id);
    this.form = {
      title: r.title,
      expectedAmount: r.expectedAmount,
      frequency: r.frequency,
      intervalCount: r.intervalCount,
      customIntervalDays: r.customIntervalDays ?? null,
      categoryId: r.categoryId || '',
      paymentMethodId: r.paymentMethodId || '',
      vendorName: r.vendorName || '',
      paidTo: r.paidTo || '',
      startDate: r.startDate.slice(0, 10),
      endDate: r.endDate ? r.endDate.slice(0, 10) : '',
      autoGenerate: r.autoGenerate,
      autoMarkPaid: r.autoMarkPaid,
      catchUpMissedPeriods: r.catchUpMissedPeriods,
    };
    this.modalOpen.set(true);
  }

  save(): void {
    if (!this.form.title.trim() || this.form.expectedAmount <= 0) {
      this.snack.open('Title and positive expected amount are required.', 'Close', { duration: 3000 });
      return;
    }
    const payload = {
      ...this.form,
      categoryId: this.form.categoryId || null,
      paymentMethodId: this.form.paymentMethodId || null,
      startDate: `${this.form.startDate}T00:00:00Z`,
      endDate: this.form.endDate ? `${this.form.endDate}T00:00:00Z` : null,
      customIntervalDays: this.form.frequency === 'Custom' ? this.form.customIntervalDays : null,
    };
    const id = this.editingId();
    const obs$ = id ? this.api.updateRecurring(id, payload) : this.api.createRecurring(payload);
    obs$.subscribe({
      next: () => {
        this.modalOpen.set(false);
        this.snack.open(id ? 'Template updated.' : 'Template created.', 'Close', { duration: 3000, panelClass: ['snackbar-success'] });
        this.load();
      },
      error: (err: Error) => this.snack.open(err?.message || 'Save failed.', 'Close', { duration: 4000 }),
    });
  }

  pause(r: RecurringExpense): void {
    this.api.pauseRecurring(r.id).subscribe({ next: () => this.load(), error: (e: Error) => this.snack.open(e.message, 'Close', { duration: 4000 }) });
  }

  resume(r: RecurringExpense): void {
    this.api.resumeRecurring(r.id).subscribe({ next: () => this.load(), error: (e: Error) => this.snack.open(e.message, 'Close', { duration: 4000 }) });
  }

  terminate(r: RecurringExpense): void {
    this.confirm.confirmWarning('Terminate Recurring Rule', `Stop "${r.title}" permanently? Existing generated expenses remain intact.`, 'Terminate').subscribe((ok) => {
      if (!ok) return;
      this.api.terminateRecurring(r.id).subscribe({ next: () => this.load(), error: (e: Error) => this.snack.open(e.message, 'Close', { duration: 4000 }) });
    });
  }

  generateNow(r: RecurringExpense): void {
    this.api.generateRecurringNow(r.id).subscribe({
      next: (res) => {
        this.snack.open(`Generated ${res.generatedExpensesCount} expense(s), skipped ${res.skippedDuplicatesCount} duplicate(s).`, 'Close', { duration: 4000, panelClass: ['snackbar-success'] });
        this.load();
      },
      error: (e: Error) => this.snack.open(e.message, 'Close', { duration: 4000 }),
    });
  }

  processDue(): void {
    this.api.processDueRecurring().subscribe({
      next: (res) => {
        this.snack.open(`Processed ${res.processedTemplates} template(s): generated ${res.generatedExpensesCount}, skipped ${res.skippedDuplicatesCount} duplicate(s).`, 'Close', { duration: 4500, panelClass: ['snackbar-success'] });
        this.load();
      },
      error: (e: Error) => this.snack.open(e.message, 'Close', { duration: 4000 }),
    });
  }

  remove(r: RecurringExpense): void {
    this.confirm.confirmDelete('recurring expense template', r.title).subscribe((ok) => {
      if (!ok) return;
      this.api.deleteRecurring(r.id).subscribe({ next: () => this.load(), error: (e: Error) => this.snack.open(e.message, 'Close', { duration: 4000 }) });
    });
  }
}

