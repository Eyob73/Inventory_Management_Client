import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ExpenseApiService } from '../../services/expense-api.service';
import { ExpenseStore } from '../../store/expense.store';
import { Expense, ExpenseAttachment, ExpenseAuditLog } from '../../models/expense.model';
import { ExpenseSubnavComponent } from '../../components/expense-subnav/expense-subnav';
import { ConfirmDialogService } from '../../../../ui/confirm-dialog/confirm-dialog.service';

@Component({
  selector: 'app-expense-details',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterLink, CurrencyPipe, DatePipe, MatIconModule, ExpenseSubnavComponent],
  template: `
    <div class="exp-page">
      <header class="exp-header">
        <div>
          <h1 class="exp-header-title">{{ expense()?.title || 'Expense Details' }}</h1>
          <p class="exp-header-subtitle">Full transaction record, receipt attachments, and immutable audit history.</p>
        </div>
        <div class="exp-header-actions">
          <a routerLink="/expenses/list" class="btn btn--outline"><mat-icon>arrow_back</mat-icon> Back</a>
          @if (expense(); as e) {
            @if (e.status === 'Unpaid' && store.canEdit()) {
              <button type="button" class="btn btn--primary" (click)="markPaid(e)">
                <mat-icon>check_circle</mat-icon> Mark Paid
              </button>
            }
            @if (store.canEdit()) {
              <a [routerLink]="['/expenses', e.id, 'edit']" class="btn btn--outline"><mat-icon>edit</mat-icon> Edit</a>
            }
            @if (store.canDelete()) {
              <button type="button" class="btn btn--danger" (click)="deleteExpense(e)"><mat-icon>delete</mat-icon> Delete</button>
            }
          }
        </div>
      </header>

      <app-expense-subnav />

      @if (error()) {
        <div class="exp-error-banner"><span>{{ error() }}</span></div>
      }

      @if (loading()) {
        <div class="exp-card"><p class="exp-muted">Loading expense details...</p></div>
      } @else if (expense(); as e) {
        <section class="exp-grid-2">
          <div class="exp-card">
            <div class="exp-card-head">
              <div>
                <div class="exp-stat-label">Amount</div>
                <div class="exp-stat-value exp-hero-amount">{{ e.amount | currency:store.currencyCode():'symbol':'1.2-2' }}</div>
              </div>
              <span class="status-badge" [class.status--in]="e.status === 'Paid'" [class.status--low]="e.status === 'Unpaid'">
                {{ e.status }}
              </span>
            </div>

            <dl class="exp-dl">
              <dt>Date</dt><dd>{{ e.expenseDate | date:'fullDate' }}</dd>
              <dt>Category</dt><dd>{{ e.categoryName || 'Uncategorized' }}</dd>
              <dt>Payment Method</dt><dd>{{ e.paymentMethodName || 'Unspecified' }}</dd>
              <dt>Reference #</dt><dd class="exp-mono">{{ e.paymentReference || '—' }}</dd>
              <dt>Paid To / Recipient</dt><dd>{{ e.paidTo || '—' }}</dd>
              <dt>Vendor / Provider</dt><dd>{{ e.vendorName || '—' }}</dd>
              <dt>Created By</dt><dd>{{ e.createdByName || '—' }} · {{ e.createdAt | date:'medium' }}</dd>
              @if (e.recurringExpenseId) {
                <dt>Recurring Source</dt><dd>{{ e.recurringExpenseTitle || 'Template' }} ({{ e.recurringPeriodKey }})</dd>
              }
              @if (e.description) { <dt>Description</dt><dd>{{ e.description }}</dd> }
              @if (e.notes) { <dt>Notes</dt><dd>{{ e.notes }}</dd> }
            </dl>
          </div>

          <div class="exp-card">
            <div class="exp-card-head" style="align-items:center; margin-bottom:12px;">
              <h2 class="exp-card-title" style="margin:0;"><mat-icon>attach_file</mat-icon> Receipt Attachments</h2>
              @if (store.canCreate() || store.canEdit()) {
                <label class="btn btn--outline btn--sm" style="cursor:pointer;">
                  <mat-icon>upload_file</mat-icon> Upload
                  <input type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" hidden (change)="upload($event, e.id)" />
                </label>
              }
            </div>
            @if (e.attachments.length === 0) {
              <div class="exp-empty"><mat-icon>insert_drive_file</mat-icon><p>No receipts attached.</p></div>
            } @else {
              <div class="exp-att-list">
                @for (att of e.attachments; track att.id) {
                  <div class="exp-att-row">
                    <mat-icon>{{ att.contentType.includes('pdf') ? 'picture_as_pdf' : 'image' }}</mat-icon>
                    <div style="flex:1; min-width:0;">
                      <div style="font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">{{ att.originalFileName }}</div>
                      <div class="exp-muted">{{ (att.fileSizeBytes / 1024) | number:'1.0-0' }} KB · {{ att.uploadedAt | date:'short' }}</div>
                    </div>
                    <button type="button" class="btn btn--ghost btn--sm" (click)="download(e.id, att)">
                      <mat-icon>download</mat-icon>
                    </button>
                    @if (store.canEdit()) {
                      <button type="button" class="action-btn action-btn--delete" (click)="removeAttachment(e.id, att)">
                        <mat-icon>delete</mat-icon>
                      </button>
                    }
                  </div>
                }
              </div>
            }
          </div>
        </section>

        <section class="exp-card">
          <h2 class="exp-card-title"><mat-icon>history</mat-icon> Audit History</h2>
          @if (history().length === 0) {
            <p class="exp-muted">No audit events recorded yet.</p>
          } @else {
            <div class="exp-history-list">
              @for (log of history(); track log.id) {
                <div class="exp-history-row">
                  <span class="status-badge status--active">{{ log.action }}</span>
                  <div style="flex:1;">
                    <div style="font-weight:500;">{{ log.summary }}</div>
                    <div class="exp-muted">{{ log.performedByName }} ({{ log.performedByRole }}) · {{ log.timestampUtc | date:'medium' }}</div>
                  </div>
                </div>
              }
            </div>
          }
        </section>
      }
    </div>
  `,
  styleUrl: '../../styles/expense-shared.scss',
  styles: [`
    .exp-hero-amount { font-size: 2rem; }
    .exp-dl { display: grid; grid-template-columns: 160px minmax(0, 1fr); gap: 10px 16px; margin-top: 18px; }
    .exp-dl dt { font-size: 0.8rem; font-weight: 600; color: var(--slate); }
    .exp-dl dd { margin: 0; color: var(--ink); font-size: 0.9rem; word-break: break-word; }
    .exp-att-list, .exp-history-list { display: flex; flex-direction: column; gap: 8px; }
    .exp-att-row, .exp-history-row { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border: 1px solid var(--border); border-radius: 12px; background: var(--paper); flex-wrap: wrap; }
    @media (max-width: 640px) {
      .exp-hero-amount { font-size: 1.5rem; }
      .exp-dl { grid-template-columns: minmax(0, 1fr); gap: 2px; margin-top: 14px; }
      .exp-dl dt { margin-top: 10px; }
      .exp-history-row { flex-direction: column; align-items: flex-start; gap: 6px; }
    }
  `],
})
export class ExpenseDetailsComponent implements OnInit {
  private api = inject(ExpenseApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private snack = inject(MatSnackBar);
  private confirm = inject(ConfirmDialogService);
  protected store = inject(ExpenseStore);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly expense = signal<Expense | null>(null);
  readonly history = signal<ExpenseAuditLog[]>([]);

  ngOnInit(): void {
    this.store.loadPermissions();
    this.store.loadSettings();
    const id = this.route.snapshot.paramMap.get('id');
    if (id) this.load(id);
  }

  load(id: string): void {
    this.loading.set(true);
    this.api.getExpenseById(id).subscribe({
      next: (e) => {
        this.expense.set(e);
        this.loading.set(false);
        this.api.getExpenseHistory(id).subscribe({
          next: (h) => this.history.set(h.items),
          error: () => {},
        });
      },
      error: (err: Error & { status?: number }) => {
        const msg = err?.status === 403
          ? 'Access denied: this expense belongs to another user.'
          : err?.status === 404
            ? 'Expense not found or you do not have permission to view it.'
            : (err?.message || 'Failed to load expense.');
        this.error.set(msg);
        this.loading.set(false);
      },
    });
  }

  markPaid(e: Expense): void {
    this.api.markPaid(e.id).subscribe({
      next: () => {
        this.snack.open('Expense marked as Paid.', 'Close', { duration: 3000, panelClass: ['snackbar-success'] });
        this.load(e.id);
      },
      error: (err: Error) => this.snack.open(err?.message || 'Operation failed.', 'Close', { duration: 4000 }),
    });
  }

  deleteExpense(e: Expense): void {
    this.confirm.confirmDelete('expense', e.title).subscribe((ok) => {
      if (!ok) return;
      this.api.deleteExpense(e.id).subscribe({
        next: () => {
          this.snack.open('Expense deleted.', 'Close', { duration: 3000, panelClass: ['snackbar-success'] });
          this.router.navigate(['/expenses/list']);
        },
        error: (err: Error) => this.snack.open(err?.message || 'Delete failed.', 'Close', { duration: 4000 }),
      });
    });
  }

  upload(event: Event, expenseId: string): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.api.uploadAttachment(expenseId, file).subscribe({
      next: () => {
        this.snack.open('Receipt uploaded.', 'Close', { duration: 3000, panelClass: ['snackbar-success'] });
        this.load(expenseId);
      },
      error: (err: Error) => this.snack.open(err?.message || 'Upload failed.', 'Close', { duration: 4000 }),
    });
    input.value = '';
  }

  download(expenseId: string, att: ExpenseAttachment): void {
    this.api.downloadAttachment(expenseId, att.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = att.originalFileName;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: (err: Error) => this.snack.open(err?.message || 'Download failed.', 'Close', { duration: 4000 }),
    });
  }

  removeAttachment(expenseId: string, att: ExpenseAttachment): void {
    this.confirm.confirmDelete('receipt attachment', att.originalFileName).subscribe((ok) => {
      if (!ok) return;
      this.api.deleteAttachment(expenseId, att.id).subscribe({
        next: () => {
          this.snack.open('Attachment removed.', 'Close', { duration: 3000, panelClass: ['snackbar-success'] });
          this.load(expenseId);
        },
        error: (err: Error) => this.snack.open(err?.message || 'Delete failed.', 'Close', { duration: 4000 }),
      });
    });
  }
}

