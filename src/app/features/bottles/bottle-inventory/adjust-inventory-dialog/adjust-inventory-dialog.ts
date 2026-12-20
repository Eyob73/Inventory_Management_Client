import { TranslocoModule } from '@jsverse/transloco';
import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { BottleTypesService, BottleType } from '../../../../core/services/bottle-types';
import { BottleInventoryService } from '../../../../core/services/bottle-inventory';
import { createIdempotencyKey, extractApiErrorMessage } from '../../../../core/utils/bottle-transaction-type.util';

@Component({
  selector: 'app-adjust-inventory-dialog',
  standalone: true,
  imports: [TranslocoModule, CommonModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule, FormsModule, MatIconModule],
  styles: [`
    .dialog-actions { display: flex; align-items: center; justify-content: flex-end; gap: 0.75rem; margin-top: 1.25rem; padding-top: 1rem; border-top: 1px solid var(--border); }
    .dialog-error { color: #b91c1c; background: #fef2f2; border: 1px solid #fecaca; border-radius: 6px; padding: 0.6rem 0.75rem; font-size: 0.875rem; margin-top: 0.75rem; }
  `],
  template: `
    <ng-container *transloco="let t; read: 'bottles'">
      <h2 mat-dialog-title>{{ t('adjustInventoryTitle') }}</h2>
      <mat-dialog-content>
        <div *ngIf="errorMessage()" class="dialog-error">{{ errorMessage() }}</div>
        <div style="display: flex; flex-direction: column; gap: 1rem; margin-top: 1rem;">
          <mat-form-field appearance="outline">
            <mat-label>{{ t('bottleType') }}</mat-label>
            <mat-select [(ngModel)]="formData.bottleTypeId" required [disabled]="isSubmitting()">
              <mat-option *ngFor="let bt of bottleTypes" [value]="bt.id">{{ bt.name }}</mat-option>
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>{{ t('adjustmentType') }}</mat-label>
            <mat-select [(ngModel)]="formData.adjustmentType" required [disabled]="isSubmitting()">
              <mat-option [value]="0">{{ t('damagedDecrease') }}</mat-option>
              <mat-option [value]="1">{{ t('lostDecrease') }}</mat-option>
              <mat-option [value]="2">{{ t('foundIncrease') }}</mat-option>
              <mat-option [value]="3">{{ t('manualCorrection') }}</mat-option>
            </mat-select>
          </mat-form-field>
          
          <mat-form-field appearance="outline">
            <mat-label>{{ t('quantity') }}</mat-label>
            <input matInput type="number" step="1" [min]="formData.adjustmentType === 3 ? null : 1" [(ngModel)]="formData.quantity" required [disabled]="isSubmitting()">
            <mat-hint *ngIf="formData.adjustmentType !== 3">Enter a positive whole number.</mat-hint>
            <mat-hint *ngIf="formData.adjustmentType === 3">Positive adds empty bottles, negative removes empty bottles.</mat-hint>
          </mat-form-field>
          
          <mat-form-field appearance="outline">
            <mat-label>{{ t('reason') }}</mat-label>
            <input matInput [(ngModel)]="formData.reason" [disabled]="isSubmitting()">
          </mat-form-field>
        </div>
      </mat-dialog-content>
      <div class="dialog-actions" style="padding: 10px;">
        <button type="button" class="btn btn--outline" (click)="onNoClick()" [disabled]="isSubmitting()">{{ t('cancel') }}</button>
        <button type="button" class="btn btn--primary" (click)="onSave()" [disabled]="!isValid() || isSubmitting()">
          <mat-icon>save</mat-icon>
          <span>{{ isSubmitting() ? 'Saving...' : t('submit') }}</span>
        </button>
      </div>
    </ng-container>`
})
export class AdjustInventoryDialogComponent implements OnInit {
  private bottleTypesService = inject(BottleTypesService);
  private bottleInventoryService = inject(BottleInventoryService);
  private idempotencyKey = createIdempotencyKey('badj');

  formData: { bottleTypeId?: string; adjustmentType?: number; quantity?: number; reason?: string } = {};
  bottleTypes: BottleType[] = [];
  isSubmitting = signal(false);
  errorMessage = signal<string | null>(null);

  constructor(public dialogRef: MatDialogRef<AdjustInventoryDialogComponent>) {}

  ngOnInit() {
    this.bottleTypesService.getBottleTypes().subscribe({
      next: (res) => (this.bottleTypes = res || []),
      error: (err) => this.errorMessage.set(extractApiErrorMessage(err, 'Failed to load bottle types.'))
    });
  }

  isValid(): boolean {
    if (!this.formData.bottleTypeId || this.formData.adjustmentType == null) return false;
    const qty = Number(this.formData.quantity);
    if (!Number.isInteger(qty) || qty === 0) return false;
    if (this.formData.adjustmentType !== 3 && qty <= 0) return false;
    return true;
  }

  onNoClick(): void {
    this.dialogRef.close(false);
  }

  onSave(): void {
    if (!this.isValid() || this.isSubmitting()) return;
    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    this.bottleInventoryService
      .adjustInventory({
        bottleTypeId: this.formData.bottleTypeId!,
        adjustmentType: this.formData.adjustmentType!,
        quantity: Number(this.formData.quantity),
        reason: (this.formData.reason || '').trim(),
        idempotencyKey: this.idempotencyKey
      })
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.dialogRef.close(true);
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.errorMessage.set(extractApiErrorMessage(err, 'Failed to adjust bottle inventory.'));
        }
      });
  }
}



