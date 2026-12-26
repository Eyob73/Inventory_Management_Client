import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ExpenseApiService } from '../../services/expense-api.service';
import { ExpenseStore } from '../../store/expense.store';
import { ExpenseSettings } from '../../models/expense.model';
import { ExpenseSubnavComponent } from '../../components/expense-subnav/expense-subnav';

@Component({
  selector: 'app-expense-settings',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, MatIconModule, ExpenseSubnavComponent],
  template: `
    <div class="exp-page">
      <header class="exp-header">
        <div>
          <h1 class="exp-header-title">Expense Settings</h1>
          <p class="exp-header-subtitle">Configure independent defaults for budgets, recurring expenses, attachments, and required fields.</p>
        </div>
      </header>

      <app-expense-subnav />

      @if (loading()) {
        <div class="exp-card"><p class="exp-muted">Loading settings...</p></div>
      } @else {
        <div class="exp-card">
          <div class="exp-form-grid">
            <div class="exp-field">
              <label>Currency Code</label>
              <input type="text" [(ngModel)]="form.currencyCode" maxlength="10" />
            </div>
            <div class="exp-field">
              <label>Fiscal Year Start Month (1–12)</label>
              <input type="number" min="1" max="12" [(ngModel)]="form.fiscalYearStartMonth" />
            </div>
            <div class="exp-field">
              <label>Default Budget Warning Threshold (%)</label>
              <input type="number" min="1" max="99" [(ngModel)]="form.defaultWarningThresholdPercent" />
            </div>
            <div class="exp-field">
              <label>Default Budget Critical Threshold (%)</label>
              <input type="number" min="2" max="100" [(ngModel)]="form.defaultCriticalThresholdPercent" />
            </div>
            <div class="exp-field">
              <label>Max Attachment Size (MB)</label>
              <input type="number" min="1" max="50" [(ngModel)]="form.maxAttachmentSizeMb" />
            </div>
            <div class="exp-field">
              <label>Require Receipt Above Amount (optional)</label>
              <input type="number" min="0" step="0.01" [(ngModel)]="form.requireReceiptAboveAmount" placeholder="Leave blank for optional" />
            </div>
            <div class="exp-field exp-form-full" style="gap:10px; margin-top:6px;">
              <label class="exp-check"><input type="checkbox" [(ngModel)]="form.autoGenerateRecurringEnabled" /> Enable automatic background recurring expense generation</label>
              <label class="exp-check"><input type="checkbox" [(ngModel)]="form.defaultRecurringCatchUpMissed" /> Default recurring templates to catch up missed periods</label>
              <label class="exp-check"><input type="checkbox" [(ngModel)]="form.requireCategory" /> Require category when recording expenses</label>
              <label class="exp-check"><input type="checkbox" [(ngModel)]="form.requirePaymentMethod" /> Require payment method when recording expenses</label>
            </div>
          </div>
          <div class="exp-settings-actions">
            <button type="button" class="btn btn--primary" [disabled]="saving()" (click)="save()">
              <mat-icon>save</mat-icon> {{ saving() ? 'Saving...' : 'Save Settings' }}
            </button>
          </div>
        </div>
      }
    </div>
  `,
  styleUrl: '../../styles/expense-shared.scss',
  styles: [`
    .exp-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    .exp-field label { font-size: 0.82rem; font-weight: 600; color: var(--slate); }
    .exp-field input:not([type="checkbox"]) { padding: 9px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--paper); color: var(--ink); width: 100%; box-sizing: border-box; }
    .exp-check { display: flex; align-items: flex-start; gap: 8px; cursor: pointer; font-weight: 500 !important; color: var(--ink) !important; line-height: 1.4; }
    .exp-settings-actions { display: flex; justify-content: flex-end; margin-top: 20px; padding-top: 14px; border-top: 1px solid var(--border); }
    @media (max-width: 640px) {
      .exp-settings-actions > .btn { width: 100%; }
    }
  `],
})
export class ExpenseSettingsComponent implements OnInit {
  private api = inject(ExpenseApiService);
  private snack = inject(MatSnackBar);
  protected store = inject(ExpenseStore);

  readonly loading = signal(true);
  readonly saving = signal(false);

  form: Partial<ExpenseSettings> = {
    currencyCode: 'ETB',
    defaultWarningThresholdPercent: 75,
    defaultCriticalThresholdPercent: 90,
    autoGenerateRecurringEnabled: true,
    defaultRecurringCatchUpMissed: false,
    requireCategory: false,
    requirePaymentMethod: false,
    requireReceiptAboveAmount: null,
    maxAttachmentSizeMb: 10,
    fiscalYearStartMonth: 1,
  };

  ngOnInit(): void {
    this.store.loadPermissions();
    this.api.getSettings().subscribe({
      next: (s) => {
        this.form = { ...s };
        this.store.setSettings(s);
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.snack.open(err?.message || 'Failed to load settings.', 'Close', { duration: 4000 });
        this.loading.set(false);
      },
    });
  }

  save(): void {
    this.saving.set(true);
    this.api.updateSettings(this.form).subscribe({
      next: (s) => {
        this.form = { ...s };
        this.store.setSettings(s);
        this.saving.set(false);
        this.snack.open('Expense settings saved.', 'Close', { duration: 3000, panelClass: ['snackbar-success'] });
      },
      error: (err: Error) => {
        this.saving.set(false);
        this.snack.open(err?.message || 'Failed to save settings.', 'Close', { duration: 4000 });
      },
    });
  }
}

