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
import { forkJoin } from 'rxjs';
import { BottleTypesService, BottleType } from '../../../../core/services/bottle-types';
import { BottleInventory, BottleInventoryService } from '../../../../core/services/bottle-inventory';
import { createIdempotencyKey, extractApiErrorMessage } from '../../../../core/utils/bottle-transaction-type.util';

@Component({
  selector: 'app-opening-balance-dialog',
  standalone: true,
  imports: [TranslocoModule, CommonModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule, FormsModule, MatIconModule],
  styles: [`
    .dialog-actions { display: flex; align-items: center; justify-content: flex-end; gap: 0.75rem; margin-top: 1.25rem; padding-top: 1rem; border-top: 1px solid var(--border); }
    .dialog-error { color: #b91c1c; background: #fef2f2; border: 1px solid #fecaca; border-radius: 6px; padding: 0.6rem 0.75rem; font-size: 0.875rem; margin-top: 0.75rem; }
  `],
  template: `
    <ng-container *transloco="let t; read: 'bottles'">
      <h2 mat-dialog-title>{{ t('setOpeningBalanceTitle') }}</h2>
      <mat-dialog-content>
        <div *ngIf="errorMessage()" class="dialog-error">{{ errorMessage() }}</div>
        <div style="display: flex; flex-direction: column; gap: 1rem; margin-top: 1rem;">
          <mat-form-field appearance="outline">
            <mat-label>{{ t('bottleType') }}</mat-label>
            <mat-select [(ngModel)]="formData.bottleTypeId" (selectionChange)="onTypeChange($event.value)" required [disabled]="isLoading() || isSubmitting()">
              <mat-option *ngFor="let bt of bottleTypes" [value]="bt.id">{{ bt.name }}</mat-option>
            </mat-select>
          </mat-form-field>

          <p *ngIf="currentBalance !== null" style="margin-top: -10px; font-size: 0.9em; color: gray;">
            {{ t('currentEmptyBottles') }}: {{ currentBalance }}
          </p>
          
          <mat-form-field appearance="outline">
            <mat-label>{{ t('openingEmptyQuantity') }}</mat-label>
            <input matInput type="number" min="0" step="1" [(ngModel)]="formData.newQuantity" required [disabled]="isLoading() || isSubmitting()">
          </mat-form-field>
          
          <mat-form-field appearance="outline">
            <mat-label>{{ t('reasonNotes') }}</mat-label>
            <input matInput [(ngModel)]="formData.reason" [disabled]="isSubmitting()">
          </mat-form-field>
        </div>
      </mat-dialog-content>
      <div class="dialog-actions" style="padding: 10px;">
        <button type="button" class="btn btn--outline" (click)="onNoClick()" [disabled]="isSubmitting()">{{ t('cancel') }}</button>
        <button type="button" class="btn btn--primary" (click)="onSave()" [disabled]="!isValid() || isLoading() || isSubmitting()">
          <mat-icon>save</mat-icon>
          <span>{{ isSubmitting() ? 'Saving...' : t('saveBalance') }}</span>
        </button>
      </div>
    </ng-container>`
})
export class OpeningBalanceDialogComponent implements OnInit {
  private bottleTypesService = inject(BottleTypesService);
  private bottleInventoryService = inject(BottleInventoryService);
  private idempotencyKey = createIdempotencyKey('bopen');

  formData: { bottleTypeId?: string; newQuantity?: number; reason?: string } = {};
  bottleTypes: BottleType[] = [];
  fullInventory: BottleInventory[] = [];
  currentBalance: number | null = null;
  isLoading = signal(true);
  isSubmitting = signal(false);
  errorMessage = signal<string | null>(null);

  constructor(public dialogRef: MatDialogRef<OpeningBalanceDialogComponent>) {}

  ngOnInit() {
    forkJoin({
      types: this.bottleTypesService.getBottleTypes(),
      inventory: this.bottleInventoryService.getInventory()
    }).subscribe({
      next: ({ types, inventory }) => {
        this.bottleTypes = types || [];
        this.fullInventory = inventory || [];
        this.isLoading.set(false);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(extractApiErrorMessage(err, 'Failed to load bottle inventory.'));
      }
    });
  }

  onTypeChange(typeId: string) {
    const inv = this.fullInventory.find(i => i.bottleTypeId === typeId);
    this.currentBalance = inv ? inv.emptyBottles : 0;
  }

  isValid(): boolean {
    if (!this.formData.bottleTypeId || this.currentBalance === null) return false;
    const qty = Number(this.formData.newQuantity);
    if (!Number.isInteger(qty) || qty < 0) return false;
    return qty !== this.currentBalance;
  }

  onNoClick(): void {
    this.dialogRef.close(false);
  }

  onSave(): void {
    if (!this.isValid() || this.isSubmitting()) return;
    const target = Number(this.formData.newQuantity);
    const difference = target - (this.currentBalance ?? 0);

    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    this.bottleInventoryService
      .adjustInventory({
        bottleTypeId: this.formData.bottleTypeId!,
        adjustmentType: 3, // Correction
        quantity: difference,
        reason: (this.formData.reason || '').trim() || `Opening Empty Bottle Balance (${this.currentBalance} -> ${target})`,
        idempotencyKey: this.idempotencyKey
      })
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.dialogRef.close(true);
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.errorMessage.set(extractApiErrorMessage(err, 'Failed to save opening bottle balance.'));
        }
      });
  }
}



