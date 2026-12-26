import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ExpenseApiService } from '../../services/expense-api.service';
import { ExpenseStore } from '../../store/expense.store';
import { ExpenseSubnavComponent } from '../../components/expense-subnav/expense-subnav';
import { ExpenseStatus } from '../../models/expense.model';

@Component({
  selector: 'app-expense-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, MatIconModule, ExpenseSubnavComponent],
  template: `
    <div class="exp-page">
      <header class="exp-header">
        <div>
          <h1 class="exp-header-title">{{ isEditMode() ? 'Edit Expense' : 'Record New Expense' }}</h1>
          <p class="exp-header-subtitle">Independent expense entry — does not alter sales, stock, or purchases.</p>
        </div>
        <a routerLink="/expenses/list" class="btn btn--outline">
          <mat-icon>arrow_back</mat-icon> Back to List
        </a>
      </header>

      <app-expense-subnav />

      @if (error()) {
        <div class="exp-error-banner"><span>{{ error() }}</span></div>
      }

      <form class="exp-card" [formGroup]="form" (ngSubmit)="submit()">
        <div class="exp-form-grid">
          <div class="exp-field exp-form-full">
            <label for="exp-title">Expense Title *</label>
            <input id="exp-title" type="text" formControlName="title" placeholder="e.g., December Office Rent, Electric Bill" />
            @if (form.controls.title.touched && form.controls.title.invalid) {
              <span class="exp-field-err">Title is required (max 200 characters).</span>
            }
          </div>

          <div class="exp-field">
            <label for="exp-amount">Amount ({{ store.currencyCode() }}) *</label>
            <input id="exp-amount" type="number" step="0.01" min="0.01" formControlName="amount" placeholder="0.00" />
            @if (form.controls.amount.touched && form.controls.amount.invalid) {
              <span class="exp-field-err">Enter a valid amount greater than 0.</span>
            }
          </div>

          <div class="exp-field">
            <label for="exp-date">Expense Date *</label>
            <input id="exp-date" type="date" formControlName="expenseDate" />
          </div>

          <div class="exp-field">
            <label for="exp-cat">Category {{ store.settings()?.requireCategory ? '*' : '(optional)' }}</label>
            <select id="exp-cat" formControlName="categoryId">
              <option value="">Uncategorized</option>
              @for (cat of store.activeCategories(); track cat.id) {
                <option [value]="cat.id">{{ cat.name }}</option>
              }
            </select>
          </div>

          <div class="exp-field">
            <label for="exp-method">Payment Method {{ store.settings()?.requirePaymentMethod ? '*' : '(optional)' }}</label>
            <select id="exp-method" formControlName="paymentMethodId">
              <option value="">Unspecified</option>
              @for (pm of store.activePaymentMethods(); track pm.id) {
                <option [value]="pm.id">{{ pm.name }}</option>
              }
            </select>
          </div>

          <div class="exp-field">
            <label for="exp-ref">Payment Reference (optional)</label>
            <input id="exp-ref" type="text" formControlName="paymentReference" placeholder="Receipt / transaction ref #" />
          </div>

          <div class="exp-field">
            <label for="exp-status">Payment Status</label>
            <select id="exp-status" formControlName="status">
              <option value="Paid">Paid (recorded)</option>
              <option value="Unpaid">Unpaid / Scheduled Due</option>
            </select>
          </div>

          <div class="exp-field">
            <label for="exp-paidto">Paid To / Recipient (optional)</label>
            <input id="exp-paidto" type="text" formControlName="paidTo" placeholder="Person or entity paid" />
          </div>

          <div class="exp-field">
            <label for="exp-vendor">Vendor / Service Provider (optional)</label>
            <input id="exp-vendor" type="text" formControlName="vendorName" placeholder="e.g., Ethio Telecom, EEPCO" />
          </div>

          <div class="exp-field exp-form-full">
            <label for="exp-desc">Description (optional)</label>
            <textarea id="exp-desc" rows="2" formControlName="description" placeholder="Short summary of the expense"></textarea>
          </div>

          <div class="exp-field exp-form-full">
            <label for="exp-notes">Additional Notes (optional)</label>
            <textarea id="exp-notes" rows="2" formControlName="notes" placeholder="Any internal notes or follow-up details"></textarea>
          </div>

          <div class="exp-field exp-form-full">
            <label for="exp-file">Receipt / Invoice Attachment (optional — JPG, PNG, WEBP, PDF)</label>
            <input id="exp-file" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" (change)="onFileSelected($event)" />
            @if (selectedFile(); as f) {
              <div class="exp-file-chip">
                <mat-icon>attach_file</mat-icon>
                <span>{{ f.name }} ({{ (f.size / 1024) | number:'1.0-0' }} KB)</span>
                <button type="button" class="btn btn--ghost btn--sm" (click)="selectedFile.set(null)">Remove</button>
              </div>
            }
          </div>
        </div>

        <div class="exp-form-actions">
          <a routerLink="/expenses/list" class="btn btn--outline">Cancel</a>
          <button type="submit" class="btn btn--primary" [disabled]="saving()">
            <mat-icon>save</mat-icon> {{ saving() ? 'Saving...' : (isEditMode() ? 'Update Expense' : 'Save Expense') }}
          </button>
        </div>
      </form>
    </div>
  `,
  styleUrl: '../../styles/expense-shared.scss',
  styles: [`
    .exp-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    .exp-field label { font-size: 0.82rem; font-weight: 600; color: var(--slate); }
    .exp-field input, .exp-field select, .exp-field textarea {
      padding: 10px 12px; border: 1px solid var(--border); border-radius: 10px;
      background: var(--paper); color: var(--ink); font-size: 0.9rem; font-family: inherit;
      width: 100%; max-width: 100%; box-sizing: border-box;
    }
    .exp-field-err { color: var(--rose); font-size: 0.76rem; }
    .exp-file-chip { display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 6px 10px; background: var(--moss-soft); border-radius: 10px; font-size: 0.84rem; max-width: 100%; word-break: break-word; }
    .exp-form-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--border); flex-wrap: wrap; }
    @media (max-width: 640px) {
      .exp-form-actions { flex-direction: column-reverse; }
      .exp-form-actions > .btn { width: 100%; }
    }
  `],
})
export class ExpenseFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private api = inject(ExpenseApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private snack = inject(MatSnackBar);
  protected store = inject(ExpenseStore);

  readonly expenseId = signal<string | null>(null);
  readonly isEditMode = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly selectedFile = signal<File | null>(null);

  private readonly idempotencyKey = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `exp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
    expenseDate: [new Date().toISOString().slice(0, 10), [Validators.required]],
    categoryId: [''],
    paymentMethodId: [''],
    paymentReference: [''],
    paidTo: [''],
    vendorName: [''],
    description: [''],
    notes: [''],
    status: ['Paid' as ExpenseStatus],
  });

  ngOnInit(): void {
    this.store.loadPermissions();
    this.store.loadSettings();
    this.store.loadCategories(false);
    this.store.loadPaymentMethods(false);

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.expenseId.set(id);
      this.isEditMode.set(true);
      this.api.getExpenseById(id).subscribe({
        next: (e) => {
          this.form.patchValue({
            title: e.title,
            amount: e.amount,
            expenseDate: e.expenseDate.slice(0, 10),
            categoryId: e.categoryId || '',
            paymentMethodId: e.paymentMethodId || '',
            paymentReference: e.paymentReference || '',
            paidTo: e.paidTo || '',
            vendorName: e.vendorName || '',
            description: e.description || '',
            notes: e.notes || '',
            status: e.status,
          });
        },
        error: (err: Error) => this.error.set(err?.message || 'Failed to load expense.'),
      });
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    if (!file) return;
    const maxMb = this.store.settings()?.maxAttachmentSizeMb ?? 10;
    if (file.size > maxMb * 1024 * 1024) {
      this.snack.open(`File exceeds maximum size of ${maxMb} MB.`, 'Close', { duration: 4000 });
      input.value = '';
      return;
    }
    this.selectedFile.set(file);
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    if (!v.amount || v.amount <= 0) {
      this.error.set('Amount must be greater than zero.');
      return;
    }

    const payload = {
      title: v.title.trim(),
      amount: Number(v.amount),
      expenseDate: `${v.expenseDate}T00:00:00Z`,
      categoryId: v.categoryId || null,
      paymentMethodId: v.paymentMethodId || null,
      paymentReference: v.paymentReference.trim() || null,
      paidTo: v.paidTo.trim() || null,
      vendorName: v.vendorName.trim() || null,
      description: v.description.trim() || null,
      notes: v.notes.trim() || null,
      status: v.status,
      idempotencyKey: this.isEditMode() ? undefined : this.idempotencyKey,
    };

    this.saving.set(true);
    this.error.set(null);

    const request$ = this.isEditMode() && this.expenseId()
      ? this.api.updateExpense(this.expenseId()!, payload)
      : this.api.createExpense(payload, this.idempotencyKey);

    request$.subscribe({
      next: (saved) => {
        const file = this.selectedFile();
        if (file) {
          this.api.uploadAttachment(saved.id, file).subscribe({
            next: () => {
              this.saving.set(false);
              this.snack.open('Expense and receipt saved.', 'Close', { duration: 3000, panelClass: ['snackbar-success'] });
              this.router.navigate(['/expenses', saved.id]);
            },
            error: (err: Error) => {
              this.saving.set(false);
              this.snack.open(`Expense saved, but receipt upload failed: ${err?.message}`, 'Close', { duration: 5000 });
              this.router.navigate(['/expenses', saved.id]);
            },
          });
        } else {
          this.saving.set(false);
          this.snack.open(this.isEditMode() ? 'Expense updated.' : 'Expense recorded.', 'Close', { duration: 3000, panelClass: ['snackbar-success'] });
          this.router.navigate(['/expenses', saved.id]);
        }
      },
      error: (err: Error) => {
        this.error.set(err?.message || 'Failed to save expense.');
        this.saving.set(false);
      },
    });
  }
}

