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
import { BottleInventory, BottleInventoryService } from '../../../../core/services/bottle-inventory';
import { createIdempotencyKey, extractApiErrorMessage } from '../../../../core/utils/bottle-transaction-type.util';

export interface DecreaseFullBottlesDialogData {
  bottleTypeId?: string;
}

@Component({
  selector: 'app-decrease-full-bottles-dialog',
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
    .dialog-warning { color: #92400e; background: #fffbeb; border: 1px solid #fde68a; border-radius: 6px; padding: 0.6rem 0.75rem; font-size: 0.85rem; }
    .constraint-box { background: var(--paper); border: 1px solid var(--border); border-radius: 8px; padding: 0.75rem; font-size: 0.85rem; display: flex; flex-direction: column; gap: 0.35rem; }
    .constraint-row { display: flex; justify-content: space-between; gap: 0.5rem; }
    .constraint-label { color: var(--slate); }
    .constraint-val { font-family: var(--font-family-mono); font-weight: 600; }
    .linked-list { margin-top: 0.35rem; padding-top: 0.35rem; border-top: 1px solid var(--border); display: flex; flex-direction: column; gap: 0.25rem; max-height: 120px; overflow-y: auto; }
    .linked-item { display: flex; justify-content: space-between; font-size: 0.8rem; color: var(--slate); }
  `],
  template: `
    <ng-container *transloco="let t; read: 'bottles'">
      <h2 mat-dialog-title>{{ t('decreaseFullBottlesTitle') || 'Decrease Full Bottles' }}</h2>
      <mat-dialog-content>
        <div *ngIf="errorMessage()" class="dialog-error" role="alert">{{ errorMessage() }}</div>

        <div style="display: flex; flex-direction: column; gap: 1rem; margin-top: 1rem;">
          <mat-form-field appearance="outline">
            <mat-label>{{ t('bottleType') || 'Bottle Type' }}</mat-label>
            <mat-select
              [(ngModel)]="selectedBottleTypeId"
              (selectionChange)="onBottleTypeChange($event.value)"
              required
              [disabled]="isLoading() || isSubmitting()"
            >
              <mat-option *ngFor="let inv of inventories()" [value]="inv.bottleTypeId">
                {{ inv.bottleTypeName }} (Full: {{ inv.fullBottles }})
              </mat-option>
            </mat-select>
          </mat-form-field>

          <div *ngIf="selectedInventory()" class="constraint-box">
            <div class="constraint-row">
              <span class="constraint-label">{{ t('currentFullBottles') || 'Current Full Bottles' }}</span>
              <span class="constraint-val">{{ selectedInventory()!.fullBottles }}</span>
            </div>
            <div class="constraint-row">
              <span class="constraint-label">{{ t('requiredByProducts') || 'Required by Product Stock' }}</span>
              <span class="constraint-val">{{ requiredFull() }}</span>
            </div>
            <div class="constraint-row">
              <span class="constraint-label">{{ t('maxRemovable') || 'Available to Decrease' }}</span>
              <span class="constraint-val" [style.color]="maxRemovable() > 0 ? 'var(--moss)' : '#b91c1c'">
                {{ maxRemovable() }}
              </span>
            </div>

            <div class="linked-list" *ngIf="(selectedInventory()!.linkedProducts?.length ?? 0) > 0">
              <div style="font-weight: 600; font-size: 0.78rem; color: var(--ink);">
                {{ t('productsUsingBottleType') || 'Products using this bottle type' }} ({{ selectedInventory()!.linkedProducts!.length }})
              </div>
              <div class="linked-item" *ngFor="let p of selectedInventory()!.linkedProducts">
                <span>{{ p.name }} ({{ p.sku }})</span>
                <span class="font-mono">{{ p.quantityInStock }}</span>
              </div>
            </div>
          </div>

          <mat-form-field
            appearance="outline"
            *ngIf="(selectedInventory()?.linkedProducts?.length ?? 0) > 0"
          >
            <mat-label>{{ t('optionalProductRef') || 'Associated Product (Optional)' }}</mat-label>
            <mat-select [(ngModel)]="selectedProductId" [disabled]="isSubmitting()">
              <mat-option [value]="undefined">{{ t('allLinkedProducts') || 'All products using this bottle type' }}</mat-option>
              <mat-option *ngFor="let p of selectedInventory()!.linkedProducts" [value]="p.productId">
                {{ p.name }} ({{ p.sku }}) — {{ p.quantityInStock }} in stock
              </mat-option>
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>{{ t('quantityToDecrease') || 'Full Bottles to Decrease' }}</mat-label>
            <input
              matInput
              type="number"
              min="1"
              step="1"
              [(ngModel)]="quantity"
              required
              [disabled]="isLoading() || isSubmitting()"
            />
            <mat-hint>{{ t('decreaseLimitHint') || 'Cannot reduce full bottles below total stock of all linked products.' }}</mat-hint>
          </mat-form-field>

          <div *ngIf="exceedsConstraintWarning()" class="dialog-warning">
            {{ exceedsConstraintWarning() }}
          </div>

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
          <mat-icon>remove_circle</mat-icon>
          <span>{{ isSubmitting() ? 'Saving...' : (t('decreaseFullBottles') || 'Decrease Full Bottles') }}</span>
        </button>
      </div>
    </ng-container>
  `
})
export class DecreaseFullBottlesDialogComponent implements OnInit {
  private bottleInventoryService = inject(BottleInventoryService);
  private idempotencyKey = createIdempotencyKey('bfulldec');

  selectedBottleTypeId?: string;
  selectedProductId?: string;
  quantity: number | null = 1;
  notes = '';

  inventories = signal<BottleInventory[]>([]);
  selectedBottleTypeIdSignal = signal<string | null>(null);
  isLoading = signal(true);
  isSubmitting = signal(false);
  errorMessage = signal<string | null>(null);

  selectedInventory = computed(() => {
    const id = this.selectedBottleTypeIdSignal();
    if (!id) return null;
    return this.inventories().find(i => i.bottleTypeId === id) || null;
  });

  requiredFull = computed(() => this.selectedInventory()?.requiredFullBottles ?? 0);

  maxRemovable = computed(() => {
    const inv = this.selectedInventory();
    if (!inv) return 0;
    if (inv.removableFullBottles !== undefined) return inv.removableFullBottles;
    return Math.max(0, inv.fullBottles - (inv.requiredFullBottles ?? 0));
  });

  constructor(
    public dialogRef: MatDialogRef<DecreaseFullBottlesDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: DecreaseFullBottlesDialogData | null
  ) {}

  ngOnInit(): void {
    this.bottleInventoryService.getInventory().subscribe({
      next: (inventory) => {
        this.inventories.set(inventory || []);
        if (this.data?.bottleTypeId) {
          this.selectedBottleTypeId = this.data.bottleTypeId;
          this.selectedBottleTypeIdSignal.set(this.data.bottleTypeId);
        }
        this.isLoading.set(false);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(extractApiErrorMessage(err, 'Failed to load bottle inventory.'));
      }
    });
  }

  onBottleTypeChange(bottleTypeId: string): void {
    this.selectedBottleTypeIdSignal.set(bottleTypeId);
    this.selectedProductId = undefined;
    this.errorMessage.set(null);
  }

  exceedsConstraintWarning(): string | null {
    const inv = this.selectedInventory();
    const qty = Number(this.quantity);
    if (!inv || !Number.isInteger(qty) || qty <= 0) return null;
    const max = this.maxRemovable();
    if (qty > max) {
      return `Only ${max} full bottle(s) can be decreased without dropping below the required product stock (${this.requiredFull()}).`;
    }
    return null;
  }

  isValid(): boolean {
    if (!this.selectedBottleTypeId) return false;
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
      .decreaseFullBottles({
        bottleTypeId: this.selectedBottleTypeId!,
        productId: this.selectedProductId || undefined,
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
          this.errorMessage.set(extractApiErrorMessage(err, 'Failed to decrease full bottles.'));
        }
      });
  }
}

