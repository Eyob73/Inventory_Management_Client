import { Component, Inject, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Purchase, PurchaseLine } from '../../../models/purchase.model';
import { PurchaseService } from '../../../services/purchase';

interface ReturnRow {
  line: PurchaseLine;
  maxReturnable: number;
  qty: number;
}

@Component({
  selector: 'app-purchase-return-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  template: `
    <div style="padding: 20px; max-width: 680px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 12px;">
        <h2 style="margin:0; font-size: 1.2rem; display:flex; align-items:center; gap:8px;">
          <mat-icon>assignment_return</mat-icon>
          Return Purchase Items — {{ data.purchase.purchaseNumber }}
        </h2>
        <button mat-icon-button type="button" (click)="close()"><mat-icon>close</mat-icon></button>
      </div>

      <p style="margin:0 0 12px; font-size: 13px; color: var(--slate);">
        Returns deduct directly from each line's stock cost batch at its original unit cost.
      </p>

      @if (error()) {
        <div class="error-banner" style="margin-bottom:12px;">
          <mat-icon>error_outline</mat-icon>
          <span>{{ error() }}</span>
        </div>
      }

      <div style="overflow-x:auto; margin-bottom:14px;">
        <table class="app-table" style="width:100%;">
          <thead>
            <tr>
              <th>Product</th>
              <th>Batch</th>
              <th class="text-right">Unit Cost</th>
              <th class="text-center">Returnable</th>
              <th class="text-center" style="width:120px;">Return Qty</th>
            </tr>
          </thead>
          <tbody>
            @for (row of rows; track row.line.id) {
              <tr>
                <td>
                  <div>{{ row.line.productName }}</div>
                  @if (row.line.variantName) {
                    <div class="text-secondary" style="font-size:12px;">{{ row.line.variantName }}</div>
                  }
                </td>
                <td class="font-mono" style="font-size:12px;">{{ row.line.batchNumber || '—' }}</td>
                <td class="text-right">{{ row.line.unitCost | number:'1.2-2' }} ETB</td>
                <td class="text-center">{{ row.maxReturnable }}</td>
                <td class="text-center">
                  <input
                    type="number"
                    min="0"
                    [max]="row.maxReturnable"
                    step="1"
                    [(ngModel)]="row.qty"
                    [disabled]="row.maxReturnable === 0"
                    style="width:76px; padding:6px 8px; border:1px solid var(--border); border-radius:6px; background:var(--surface); color:var(--ink); text-align:center;"
                  />
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <mat-form-field appearance="outline" style="width:100%;">
        <mat-label>Reason / Notes (optional)</mat-label>
        <input matInput [(ngModel)]="notes" placeholder="e.g. Damaged shipment, wrong items" />
      </mat-form-field>

      <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; margin-top:8px;">
        <div style="font-weight:600;">
          Estimated Return Value: {{ estimatedReturnTotal() | number:'1.2-2' }} ETB
        </div>
        <div style="display:flex; gap:8px;">
          <button type="button" class="btn btn--secondary" (click)="close()" [disabled]="isSubmitting()">Cancel</button>
          <button type="button" class="btn btn--primary" (click)="submit()" [disabled]="isSubmitting() || !hasSelection()">
            @if (isSubmitting()) {
              <mat-spinner diameter="18"></mat-spinner>
            } @else {
              Process Return
            }
          </button>
        </div>
      </div>
    </div>
  `,
})
export class PurchaseReturnDialogComponent {
  private dialogRef = inject(MatDialogRef<PurchaseReturnDialogComponent>);
  private purchaseApi = inject(PurchaseService);

  rows: ReturnRow[];
  notes = '';
  isSubmitting = signal(false);
  error = signal<string | null>(null);

  constructor(@Inject(MAT_DIALOG_DATA) public data: { purchase: Purchase }) {
    this.rows = (data.purchase.items || []).map((line) => {
      const unreturned = Math.max(0, line.quantity - (line.returnedQuantity || 0));
      const batchRemaining = line.batchRemainingQuantity ?? unreturned;
      return {
        line,
        maxReturnable: Math.min(unreturned, batchRemaining),
        qty: 0,
      };
    });
  }

  hasSelection(): boolean {
    return this.rows.some((r) => Number(r.qty) > 0);
  }

  estimatedReturnTotal(): number {
    return this.rows.reduce((sum, r) => sum + Math.max(0, Number(r.qty) || 0) * r.line.unitCost, 0);
  }

  close(): void {
    this.dialogRef.close(null);
  }

  submit(): void {
    const items = this.rows
      .filter((r) => Number(r.qty) > 0 && r.line.id)
      .map((r) => ({ purchaseItemId: r.line.id!, quantity: Math.floor(Number(r.qty)) }));

    if (items.length === 0) {
      this.error.set('Enter a return quantity for at least one item.');
      return;
    }

    for (const r of this.rows) {
      const q = Number(r.qty) || 0;
      if (q < 0 || q > r.maxReturnable) {
        this.error.set(`Invalid return quantity for "${r.line.productName}". Maximum is ${r.maxReturnable}.`);
        return;
      }
    }

    this.isSubmitting.set(true);
    this.error.set(null);
    this.purchaseApi
      .returnItems(this.data.purchase.id, {
        notes: this.notes.trim() || undefined,
        items,
      })
      .subscribe({
        next: (updated) => {
          this.isSubmitting.set(false);
          this.dialogRef.close(updated);
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.error.set(typeof err?.error === 'string' ? err.error : err?.error?.detail || err?.message || 'Failed to return purchase items.');
        },
      });
  }
}

