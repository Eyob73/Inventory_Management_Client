import { TranslocoModule } from '@jsverse/transloco';
import { Component, Inject, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { forkJoin } from 'rxjs';
import { Product } from '../../../../models/products.model';
import { ProductService } from '../../../../services/product';
import { BottleInventory, BottleInventoryService } from '../../../../core/services/bottle-inventory';
import { createIdempotencyKey, extractApiErrorMessage } from '../../../../core/utils/bottle-transaction-type.util';

export interface AddFullBottlesDialogData {
  bottleTypeId?: string;
}

@Component({
  selector: 'app-add-full-bottles-dialog',
  standalone: true,
  imports: [
    TranslocoModule,
    CommonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    FormsModule,
    MatIconModule
  ],
  styles: [`
    .dialog-actions { display: flex; align-items: center; justify-content: flex-end; gap: 0.75rem; margin-top: 1.25rem; padding-top: 1rem; border-top: 1px solid var(--border); }
    .dialog-error { color: #b91c1c; background: #fef2f2; border: 1px solid #fecaca; border-radius: 6px; padding: 0.6rem 0.75rem; font-size: 0.875rem; margin-top: 0.75rem; }
    .dialog-info { color: var(--ink); background: var(--paper); border: 1px solid var(--border); border-radius: 8px; padding: 0.75rem; font-size: 0.85rem; display: flex; flex-direction: column; gap: 0.25rem; }
    .dialog-info-row { display: flex; justify-content: space-between; gap: 0.5rem; }
    .dialog-info-label { color: var(--slate); }
    .dialog-info-val { font-family: var(--font-family-mono); font-weight: 600; }
    .dialog-empty { color: var(--slate); font-size: 0.875rem; padding: 0.75rem; background: var(--paper); border: 1px dashed var(--border); border-radius: 8px; }
  `],
  template: `
    <ng-container *transloco="let t; read: 'bottles'">
      <h2 mat-dialog-title>{{ t('addFullBottlesTitle') || 'Add Full Bottles' }}</h2>
      <mat-dialog-content>
        <div *ngIf="errorMessage()" class="dialog-error" role="alert">{{ errorMessage() }}</div>

        <div style="display: flex; flex-direction: column; gap: 1rem; margin-top: 1rem;">
          <div *ngIf="!isLoading() && bottleProducts().length === 0" class="dialog-empty">
            {{ t('noBottleProducts') || 'No products are configured to use bottle management. Enable returnable bottle tracking on a product first.' }}
          </div>

          <mat-form-field appearance="outline">
            <mat-label>{{ t('selectProduct') || 'Product' }}</mat-label>
            <mat-select
              [(ngModel)]="selectedProductId"
              (selectionChange)="onProductChange($event.value)"
              required
              [disabled]="isLoading() || isSubmitting() || bottleProducts().length === 0"
            >
              <mat-option *ngFor="let p of bottleProducts()" [value]="p.id">
                {{ p.name }} ({{ p.sku }})
              </mat-option>
            </mat-select>
          </mat-form-field>

          <div *ngIf="selectedProductSummary()" class="dialog-info">
            <div class="dialog-info-row">
              <span class="dialog-info-label">{{ t('bottleType') || 'Bottle Type' }}</span>
              <span class="dialog-info-val">{{ selectedProductSummary()!.bottleTypeName }}</span>
            </div>
            <div class="dialog-info-row">
              <span class="dialog-info-label">{{ t('currentFullBottles') || 'Current Full Bottles' }}</span>
              <span class="dialog-info-val">{{ selectedProductSummary()!.currentFull }}</span>
            </div>
            <div class="dialog-info-row">
              <span class="dialog-info-label">{{ t('currentEmptyBottles') || 'Current Empty Bottles' }}</span>
              <span class="dialog-info-val">{{ selectedProductSummary()!.currentEmpty }}</span>
            </div>
            <div class="dialog-info-row" *ngIf="previewNewFull() !== null">
              <span class="dialog-info-label">{{ t('newFullBottles') || 'New Full Bottles' }}</span>
              <span class="dialog-info-val" style="color: var(--moss);">{{ previewNewFull() }}</span>
            </div>
          </div>

          <mat-form-field appearance="outline">
            <mat-label>{{ t('quantityToAdd') || 'Full Bottles to Add' }}</mat-label>
            <input
              matInput
              type="number"
              min="1"
              step="1"
              [(ngModel)]="quantity"
              required
              [disabled]="isLoading() || isSubmitting()"
            />
            <mat-hint>{{ t('positiveWholeNumberHint') || 'Enter a positive whole number.' }}</mat-hint>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>{{ t('reasonNotes') || 'Reason / Notes' }}</mat-label>
            <input matInput [(ngModel)]="notes" [disabled]="isSubmitting()" />
          </mat-form-field>
        </div>
      </mat-dialog-content>
      <div class="dialog-actions" style="padding: 10px 24px 16px;">
        <button type="button" class="btn btn--outline" (click)="onCancel()" [disabled]="isSubmitting()">
          {{ t('cancel') || 'Cancel' }}
        </button>
        <button type="button" class="btn btn--primary" (click)="onSave()" [disabled]="!isValid() || isLoading() || isSubmitting()">
          <mat-icon>add_circle</mat-icon>
          <span>{{ isSubmitting() ? 'Saving...' : (t('addFullBottles') || 'Add Full Bottles') }}</span>
        </button>
      </div>
    </ng-container>
  `
})
export class AddFullBottlesDialogComponent implements OnInit {
  private productService = inject(ProductService);
  private bottleInventoryService = inject(BottleInventoryService);
  private idempotencyKey = createIdempotencyKey('bfulladd');

  selectedProductId?: string;
  quantity: number | null = 1;
  notes = '';

  bottleProducts = signal<Product[]>([]);
  inventories = signal<BottleInventory[]>([]);
  selectedProductSignal = signal<Product | null>(null);
  isLoading = signal(true);
  isSubmitting = signal(false);
  errorMessage = signal<string | null>(null);

  selectedProductSummary = computed(() => {
    const product = this.selectedProductSignal();
    if (!product || !product.bottleTypeId) return null;
    const inv = this.inventories().find(i => i.bottleTypeId === product.bottleTypeId);
    return {
      bottleTypeName: inv?.bottleTypeName || 'Linked Bottle Type',
      currentFull: inv?.fullBottles ?? 0,
      currentEmpty: inv?.emptyBottles ?? 0,
    };
  });

  previewNewFull(): number | null {
    const summary = this.selectedProductSummary();
    const qty = Number(this.quantity);
    if (!summary || !Number.isInteger(qty) || qty <= 0) return null;
    return summary.currentFull + qty;
  }

  constructor(
    public dialogRef: MatDialogRef<AddFullBottlesDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: AddFullBottlesDialogData | null
  ) {}

  ngOnInit(): void {
    forkJoin({
      products: this.productService.getCatalog(),
      inventory: this.bottleInventoryService.getInventory()
    }).subscribe({
      next: ({ products, inventory }) => {
        const eligible = (products || []).filter(
          p => p.isReturnable === true && !!p.bottleTypeId && p.isActive !== false
        );
        this.bottleProducts.set(eligible);
        this.inventories.set(inventory || []);

        if (this.data?.bottleTypeId) {
          const matching = eligible.find(p => p.bottleTypeId === this.data!.bottleTypeId);
          if (matching) {
            this.selectedProductId = matching.id;
            this.selectedProductSignal.set(matching);
          }
        }
        this.isLoading.set(false);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(extractApiErrorMessage(err, 'Failed to load products or bottle inventory.'));
      }
    });
  }

  onProductChange(productId: string): void {
    const product = this.bottleProducts().find(p => p.id === productId) || null;
    this.selectedProductSignal.set(product);
    this.errorMessage.set(null);
  }

  isValid(): boolean {
    if (!this.selectedProductId) return false;
    const qty = Number(this.quantity);
    return Number.isInteger(qty) && qty > 0;
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }

  onSave(): void {
    if (!this.isValid() || this.isSubmitting()) return;
    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    this.bottleInventoryService
      .addFullBottles({
        productId: this.selectedProductId!,
        quantity: Number(this.quantity),
        notes: this.notes.trim() || undefined,
        idempotencyKey: this.idempotencyKey
      })
      .subscribe({
        next: (updated) => {
          this.isSubmitting.set(false);
          this.dialogRef.close(updated || true);
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.errorMessage.set(extractApiErrorMessage(err, 'Failed to add full bottles.'));
        }
      });
  }
}

