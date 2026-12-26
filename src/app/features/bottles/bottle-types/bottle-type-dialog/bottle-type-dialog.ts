import { TranslocoModule } from '@jsverse/transloco';
import { Component, Inject, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { BottleTypesService } from '../../../../core/services/bottle-types';
import { extractApiErrorMessage } from '../../../../core/utils/bottle-transaction-type.util';

@Component({
  selector: 'app-bottle-type-dialog',
  standalone: true,
  imports: [TranslocoModule, CommonModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule, FormsModule, MatCheckboxModule, MatIconModule],
  styles: [`
    .dialog-actions { display: flex; align-items: center; justify-content: flex-end; gap: 0.75rem; margin-top: 1.25rem; padding-top: 1rem; border-top: 1px solid var(--border); }
    .dialog-error { color: #b91c1c; background: #fef2f2; border: 1px solid #fecaca; border-radius: 6px; padding: 0.6rem 0.75rem; font-size: 0.875rem; margin-top: 0.75rem; }
  `],
  template: `
    <ng-container *transloco="let t; read: 'bottles'">
      <h2 mat-dialog-title>{{ data?.id ? t('edit') : t('add') }} {{ t('bottleType') }}</h2>
      <mat-dialog-content>
        <div *ngIf="errorMessage()" class="dialog-error">{{ errorMessage() }}</div>
        <div style="display: flex; flex-direction: column; gap: 1rem; margin-top: 1rem;">
          <mat-form-field appearance="outline">
            <mat-label>{{ t('name') }}</mat-label>
            <input matInput [(ngModel)]="formData.name" required [disabled]="isSubmitting()">
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>{{ t('depositAmount') }} (ETB)</mat-label>
            <input matInput type="number" min="0" step="0.01" [(ngModel)]="formData.depositAmount" required [disabled]="isSubmitting()">
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>{{ t('capacity') }} (e.g. 300ml, 1L)</mat-label>
            <input matInput [(ngModel)]="formData.capacity" [disabled]="isSubmitting()">
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>{{ t('material') }} (e.g. Glass, Plastic)</mat-label>
            <input matInput [(ngModel)]="formData.material" [disabled]="isSubmitting()">
          </mat-form-field>

          <mat-form-field appearance="outline" *ngIf="!data?.id">
            <mat-label>{{ t('emptyQuantity') }}</mat-label>
            <input matInput type="number" min="0" step="1" [(ngModel)]="formData.quantity" [disabled]="isSubmitting()">
            <mat-hint>{{ t('emptyQuantityHint') }}</mat-hint>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>{{ t('description') }}</mat-label>
            <textarea matInput [(ngModel)]="formData.description" rows="2" [disabled]="isSubmitting()"></textarea>
          </mat-form-field>
          
          <mat-checkbox *ngIf="data?.id" [(ngModel)]="formData.isActive" color="primary" [disabled]="isSubmitting()">{{ t('active') }}</mat-checkbox>
        </div>
      </mat-dialog-content>
      <div class="dialog-actions" style="padding: 10px;">
        <button type="button" class="btn btn--outline" (click)="onNoClick()" [disabled]="isSubmitting()">{{ t('cancel') }}</button>
        <button type="button" class="btn btn--primary" (click)="onSave()" [disabled]="!isValid() || isSubmitting()">
          <mat-icon>save</mat-icon>
          <span>{{ isSubmitting() ? 'Saving...' : t('save') }}</span>
        </button>
      </div>
    </ng-container>`
})
export class BottleTypeDialogComponent {
  private bottleTypesService = inject(BottleTypesService);

  formData: any = { isActive: true, quantity: 0 };
  isSubmitting = signal(false);
  errorMessage = signal<string | null>(null);

  constructor(
    public dialogRef: MatDialogRef<BottleTypeDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    if (data) {
      this.formData = { ...data };
    }
  }

  isValid(): boolean {
    if (!this.formData.name || !String(this.formData.name).trim()) return false;
    if (
      this.formData.depositAmount === null
      || this.formData.depositAmount === undefined
      || String(this.formData.depositAmount).trim() === ''
    ) {
      return false;
    }
    const deposit = Number(this.formData.depositAmount);
    if (!Number.isFinite(deposit) || deposit < 0) return false;
    if (!this.data?.id && this.formData.quantity != null && this.formData.quantity !== '') {
      const qty = Number(this.formData.quantity);
      if (!Number.isInteger(qty) || qty < 0) return false;
    }
    return true;
  }

  onNoClick(): void {
    this.dialogRef.close(false);
  }

  onSave(): void {
    if (!this.isValid() || this.isSubmitting()) return;
    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    const payload = {
      ...this.formData,
      name: String(this.formData.name).trim(),
      depositAmount: Number(this.formData.depositAmount),
      quantity: this.data?.id ? 0 : Number(this.formData.quantity || 0)
    };

    const req$: Observable<unknown> = this.data?.id
      ? this.bottleTypesService.updateBottleType(this.data.id, payload)
      : this.bottleTypesService.createBottleType(payload);

    req$.subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.dialogRef.close(true);
      },
      error: (err: unknown) => {
        this.isSubmitting.set(false);
        this.errorMessage.set(extractApiErrorMessage(err, 'Failed to save bottle type.'));
      }
    });
  }
}







