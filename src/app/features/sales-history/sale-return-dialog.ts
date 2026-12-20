import { Component, Inject, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Sale, SaleItem } from '../../models/sale.model';
import { SaleService } from '../../services/sale.service';

interface SaleReturnRow {
  item: SaleItem;
  maxReturnable: number;
  qty: number;
}

@Component({
  selector: 'app-sale-return-dialog',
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
          Return Sale Items — {{ data.sale.saleNumber }}
        </h2>
        <button mat-icon-button type="button" (click)="close()"><mat-icon>close</mat-icon></button>
      </div>

      <p style="margin:0 0 12px; font-size: 13px; color: var(--slate);">
        Returned units are restored to their original stock cost batches (reverse FIFO) so profit and valuation stay exact.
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
              <th class="text-right">Unit Price</th>
              <th class="text-center">Returnable</th>
              <th class="text-center" style="width:120px;">Return Qty</th>
            </tr>
          </thead>
          <tbody>
            @for (row of rows; track row.item.id) {
              <tr>
                <td>
                  <div>{{ row.item.productName }}</div>
                  @if (row.item.variantName) {
                    <div class="text-secondary" style="font-size:12px;">{{ row.item.variantName }}</div>
                  }
                </td>
                <td class="text-right">{{ row.item.unitPrice | number:'1.2-2' }} ETB</td>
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
        <input matInput [(ngModel)]="notes" placeholder="e.g. Customer return, defective unit" />
      </mat-form-field>

      <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; margin-top:8px;">
        <div style="font-weight:600;">
          Estimated Refund: {{ estimatedRefund() | number:'1.2-2' }} ETB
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
export class SaleReturnDialogComponent {
  private dialogRef = inject(MatDialogRef<SaleReturnDialogComponent>);
  private saleService = inject(SaleService);

  rows: SaleReturnRow[];
  notes = '';
  isSubmitting = signal(false);
  error = signal<string | null>(null);

  constructor(@Inject(MAT_DIALOG_DATA) public data: { sale: Sale }) {
    this.rows = (data.sale.items || []).map((item) => ({
      item,
      maxReturnable: Math.max(0, item.quantity - (item.returnedQuantity || 0)),
      qty: 0,
    }));
  }

  hasSelection(): boolean {
    return this.rows.some((r) => Number(r.qty) > 0);
  }

  estimatedRefund(): number {
    return this.rows.reduce((sum, r) => {
      const q = Math.max(0, Number(r.qty) || 0);
      if (q === 0 || r.item.quantity <= 0) return sum;
      return sum + (r.item.totalPrice * q) / r.item.quantity;
    }, 0);
  }

  close(): void {
    this.dialogRef.close(null);
  }

  submit(): void {
    const items = this.rows
      .filter((r) => Number(r.qty) > 0 && r.item.id)
      .map((r) => ({ saleItemId: r.item.id!, quantity: Math.floor(Number(r.qty)) }));

    if (items.length === 0) {
      this.error.set('Enter a return quantity for at least one item.');
      return;
    }

    for (const r of this.rows) {
      const q = Number(r.qty) || 0;
      if (q < 0 || q > r.maxReturnable) {
        this.error.set(`Invalid return quantity for "${r.item.productName}". Maximum is ${r.maxReturnable}.`);
        return;
      }
    }

    this.isSubmitting.set(true);
    this.error.set(null);
    this.saleService
      .returnItems(this.data.sale.id, {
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
          this.error.set(typeof err?.error === 'string' ? err.error : err?.error?.detail || err?.message || 'Failed to return sale items.');
        },
      });
  }
}
