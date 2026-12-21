import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ExpenseApiService } from '../../services/expense-api.service';
import { ExpenseStore } from '../../store/expense.store';
import { ExpensePaymentMethod } from '../../models/expense.model';
import { ExpenseSubnavComponent } from '../../components/expense-subnav/expense-subnav';
import { ConfirmDialogService } from '../../../../ui/confirm-dialog/confirm-dialog.service';

@Component({
  selector: 'app-expense-payment-methods',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, CurrencyPipe, MatIconModule, ExpenseSubnavComponent],
  template: `
    <div class="exp-page">
      <header class="exp-header">
        <div>
          <h1 class="exp-header-title">Expense Payment Methods</h1>
          <p class="exp-header-subtitle">Configure independent payment channels (Cash, Bank Transfer, Telebirr, CBE Birr, Card, Cheque, etc.).</p>
        </div>
        <button type="button" class="btn btn--primary" (click)="openCreate()">
          <mat-icon>add</mat-icon> New Method
        </button>
      </header>

      <app-expense-subnav />

      @if (loading()) {
        <div class="exp-card"><p class="exp-muted">Loading payment methods...</p></div>
      } @else {
        <div class="exp-grid-3">
          @for (pm of methods(); track pm.id) {
            <div class="exp-card" [style.opacity]="pm.isActive ? '1' : '0.65'">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
                <div style="display:flex; align-items:center; gap:10px;">
                  <span class="exp-stat-icon is-cobalt"><mat-icon>{{ pm.icon || 'payments' }}</mat-icon></span>
                  <div>
                    <div style="font-weight:700; color:var(--ink);">{{ pm.name }}</div>
                    <div class="exp-muted exp-mono">{{ pm.code }}</div>
                  </div>
                </div>
                <span class="exp-mono" style="font-weight:700;">{{ pm.totalAmount | currency:store.currencyCode():'symbol':'1.0-0' }}</span>
              </div>
              <p class="exp-muted" style="margin:10px 0;">{{ pm.description || 'No description' }}</p>
              <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:12px;">
                <span class="status-badge" [class.status--in]="pm.isActive" [class.status--inactive]="!pm.isActive">{{ pm.isActive ? 'Active' : 'Inactive' }}</span>
                @if (pm.isSystemDefault) {
                  <span class="status-badge status--active">Shared Default</span>
                }
                @if (pm.requiresReference) {
                  <span class="status-badge status--active">Ref recommended</span>
                }
                <span class="exp-muted" style="align-self:center;">{{ pm.expenseCount }} txn</span>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                @if (!pm.isSystemDefault) {
                  <button type="button" class="btn btn--outline btn--sm" (click)="openEdit(pm)">Edit</button>
                  <button type="button" class="btn btn--ghost btn--sm" (click)="toggle(pm)">{{ pm.isActive ? 'Deactivate' : 'Activate' }}</button>
                  <button type="button" class="btn btn--ghost btn--sm" style="color:var(--rose);" (click)="remove(pm)">Delete</button>
                } @else {
                  <span class="exp-muted">Read-only shared default</span>
                }
              </div>
            </div>
          }
        </div>
      }

      @if (modalOpen()) {
        <div class="exp-modal-backdrop" (click)="modalOpen.set(false)">
          <div class="exp-modal" (click)="$event.stopPropagation()">
            <div class="exp-modal-header">
              <h2>{{ editingId() ? 'Edit Payment Method' : 'New Payment Method' }}</h2>
              <button type="button" class="btn btn--ghost btn--sm" (click)="modalOpen.set(false)"><mat-icon>close</mat-icon></button>
            </div>
            <div class="exp-form-grid">
              <div class="exp-field">
                <label>Name *</label>
                <input type="text" [(ngModel)]="form.name" placeholder="e.g., M-Pesa" />
              </div>
              <div class="exp-field">
                <label>Code</label>
                <input type="text" [(ngModel)]="form.code" placeholder="e.g., mpesa" />
              </div>
              <div class="exp-field exp-form-full">
                <label>Description</label>
                <input type="text" [(ngModel)]="form.description" />
              </div>
              <div class="exp-field">
                <label>Material Icon</label>
                <input type="text" [(ngModel)]="form.icon" placeholder="payments, credit_card..." />
              </div>
              <div class="exp-field" style="justify-content:center;">
                <label style="display:flex; align-items:center; gap:8px; cursor:pointer; margin-top:18px;">
                  <input type="checkbox" [(ngModel)]="form.requiresReference" />
                  Recommend payment reference #
                </label>
              </div>
            </div>
            <div class="exp-modal-footer">
              <button type="button" class="btn btn--outline" (click)="modalOpen.set(false)">Cancel</button>
              <button type="button" class="btn btn--primary" (click)="save()">Save Method</button>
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
    .exp-field input[type="text"] { padding: 9px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--paper); color: var(--ink); }
  `],
})
export class ExpensePaymentMethodsComponent implements OnInit {
  private api = inject(ExpenseApiService);
  private snack = inject(MatSnackBar);
  private confirm = inject(ConfirmDialogService);
  protected store = inject(ExpenseStore);

  readonly loading = signal(true);
  readonly methods = signal<ExpensePaymentMethod[]>([]);
  readonly modalOpen = signal(false);
  readonly editingId = signal<string | null>(null);

  form = { name: '', code: '', description: '', icon: 'payments', requiresReference: false, isActive: true };

  ngOnInit(): void {
    this.store.loadPermissions();
    this.store.loadSettings();
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getPaymentMethods(true).subscribe({
      next: (list) => {
        this.methods.set(list);
        this.store.setPaymentMethods(list);
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.snack.open(err?.message || 'Failed to load payment methods.', 'Close', { duration: 4000 });
        this.loading.set(false);
      },
    });
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form = { name: '', code: '', description: '', icon: 'payments', requiresReference: false, isActive: true };
    this.modalOpen.set(true);
  }

  openEdit(pm: ExpensePaymentMethod): void {
    this.editingId.set(pm.id);
    this.form = {
      name: pm.name,
      code: pm.code,
      description: pm.description || '',
      icon: pm.icon || 'payments',
      requiresReference: pm.requiresReference,
      isActive: pm.isActive,
    };
    this.modalOpen.set(true);
  }

  save(): void {
    if (!this.form.name.trim()) {
      this.snack.open('Name is required.', 'Close', { duration: 3000 });
      return;
    }
    const id = this.editingId();
    const obs$ = id ? this.api.updatePaymentMethod(id, this.form) : this.api.createPaymentMethod(this.form);
    obs$.subscribe({
      next: () => {
        this.modalOpen.set(false);
        this.snack.open(id ? 'Payment method updated.' : 'Payment method created.', 'Close', { duration: 3000, panelClass: ['snackbar-success'] });
        this.load();
      },
      error: (err: Error) => this.snack.open(err?.message || 'Save failed.', 'Close', { duration: 4000 }),
    });
  }

  toggle(pm: ExpensePaymentMethod): void {
    this.api.togglePaymentMethodActive(pm.id).subscribe({
      next: () => this.load(),
      error: (err: Error) => this.snack.open(err?.message || 'Action failed.', 'Close', { duration: 4000 }),
    });
  }

  remove(pm: ExpensePaymentMethod): void {
    this.confirm.confirmDelete('payment method', pm.name).subscribe((ok) => {
      if (!ok) return;
      this.api.deletePaymentMethod(pm.id).subscribe({
        next: () => {
          this.snack.open('Payment method archived.', 'Close', { duration: 3000, panelClass: ['snackbar-success'] });
          this.load();
        },
        error: (err: Error) => this.snack.open(err?.message || 'Cannot delete referenced method.', 'Close', { duration: 5000 }),
      });
    });
  }
}

