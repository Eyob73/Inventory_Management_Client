import { TranslocoModule } from '@jsverse/transloco';
import { Component, Inject, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { CustomerBottlesService } from '../../../../core/services/customer-bottles';
import { createIdempotencyKey, extractApiErrorMessage } from '../../../../core/utils/bottle-transaction-type.util';

@Component({
  selector: 'app-return-bottle-dialog',
  standalone: true,
  imports: [TranslocoModule, CommonModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule, FormsModule, MatIconModule],
  templateUrl: './return-bottle-dialog.html',
  styleUrls: ['./return-bottle-dialog.scss']
})
export class ReturnBottleDialogComponent {
  private customerBottlesService = inject(CustomerBottlesService);
  private idempotencyKey = createIdempotencyKey('bret');

  quantity = 1;
  refundAmount = 0;
  isSubmitting = signal(false);
  errorMessage = signal<string | null>(null);

  constructor(
    public dialogRef: MatDialogRef<ReturnBottleDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    if (this.data?.maxQuantity > 0 && this.data?.maxDeposit > 0) {
      const avg = this.data.maxDeposit / this.data.maxQuantity;
      this.refundAmount = Math.round(avg * 100) / 100;
    }
  }

  onQuantityChange(): void {
    const qty = Number(this.quantity);
    if (Number.isInteger(qty) && qty > 0 && this.data?.maxQuantity > 0 && this.data?.maxDeposit >= 0) {
      const suggested = qty === this.data.maxQuantity
        ? this.data.maxDeposit
        : Math.round(((this.data.maxDeposit / this.data.maxQuantity) * qty) * 100) / 100;
      this.refundAmount = Math.min(this.data.maxDeposit, suggested);
    }
  }

  isValid(): boolean {
    const qty = Number(this.quantity);
    const refund = Number(this.refundAmount);
    if (!Number.isInteger(qty) || qty < 1 || qty > (this.data?.maxQuantity ?? 0)) return false;
    if (!Number.isFinite(refund) || refund < 0) return false;
    if (this.data?.maxDeposit != null && refund > this.data.maxDeposit) return false;
    return true;
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }

  onConfirm(): void {
    if (!this.isValid() || this.isSubmitting()) return;
    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    this.customerBottlesService
      .returnBottles({
        customerId: this.data.customerId ?? null,
        bottleTypeId: this.data.bottleTypeId,
        quantity: Number(this.quantity),
        refundAmount: Number(this.refundAmount),
        idempotencyKey: this.idempotencyKey
      })
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.dialogRef.close(true);
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.errorMessage.set(extractApiErrorMessage(err, 'Failed to process bottle return.'));
        }
      });
  }
}


