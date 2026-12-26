import { TranslocoDirective } from '@jsverse/transloco';
import { Component, Inject, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators, FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Product, ProductVariant } from '../../../models/products.model';
import { ProductStock, StockBatch } from '../../../models/inventory.model';
import { InventoryApiService } from '../../../services/inventory';
import { ProductService } from '../../../services/product';
import { TenantApiService } from '../../../services/tenant';
import { PermissionStore } from '../../../store/permission.store';
import { PERMISSIONS } from '../../../constants/permissions';
import { createIdempotencyKey } from '../../../core/utils/bottle-transaction-type.util';

export interface StockAdjustmentDialogData {
  products: Product[];
  productId?: string;
  productVariantId?: string;
}

@Component({
  selector: 'app-stock-adjustment-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule, TranslocoDirective],
  templateUrl: './stock-adjustment-dialog.html',
  styleUrl: './stock-adjustment-dialog.scss',
})
export class StockAdjustmentDialogComponent {
  private fb = inject(FormBuilder);
  private dialogRef = inject(MatDialogRef<StockAdjustmentDialogComponent>);
  private inventoryApi = inject(InventoryApiService);
  private productApi = inject(ProductService);
  private tenantService = inject(TenantApiService);
  private permissionStore = inject(PermissionStore);
  private idempotencyKey = createIdempotencyKey('sadj');

  readonly canAddStock = computed(() =>
    this.permissionStore.canAny([PERMISSIONS.INVENTORY.ADJUST, PERMISSIONS.INVENTORY.ADD_STOCK])
  );
  readonly canRemoveStock = computed(() =>
    this.permissionStore.canAny([PERMISSIONS.INVENTORY.ADJUST, PERMISSIONS.INVENTORY.REMOVE_STOCK])
  );
  readonly canViewBatches = computed(() =>
    this.permissionStore.can(PERMISSIONS.INVENTORY.VIEW)
  );
  readonly directionError = computed(() => {
    const qty = this.quantityValue();
    if (qty > 0 && !this.canAddStock()) return 'You only have permission to remove stock (negative quantities).';
    if (qty < 0 && !this.canRemoveStock()) return 'You only have permission to add stock (positive quantities).';
    return null;
  });

  isSubmitting = signal(false);
  errorMessage = signal<string | null>(null);
  bottleStock = signal<ProductStock | null>(null);
  isBottleManagementEnabled = this.tenantService.isBottleManagementEnabled;
  form;

  productSearch = signal('');
  filteredProducts = computed(() => {
    const term = this.productSearch().toLowerCase();
    return this.data.products.filter(p =>
      p.name.toLowerCase().includes(term)
      || p.sku.toLowerCase().includes(term)
      || (p.variants || []).some(v => v.name.toLowerCase().includes(term) || v.sku.toLowerCase().includes(term))
    );
  });

  selectedProduct = signal<Product | null>(null);
  variants = signal<ProductVariant[]>([]);
  openBatches = signal<StockBatch[]>([]);
  quantityValue = signal<number>(0);

  isStockIn = computed(() => this.quantityValue() > 0);
  isStockOut = computed(() => this.quantityValue() < 0);

  bottlePreview = computed(() => {
    const info = this.bottleStock();
    if (!this.isBottleManagementEnabled() || !info?.isReturnable || !info?.bottleTypeId) return null;
    const full = info.fullBottles ?? 0;
    const empty = info.emptyBottles ?? 0;
    const delta = this.quantityValue();
    return {
      name: info.bottleTypeName || 'Returnable Bottle',
      currentFull: full,
      currentEmpty: empty,
      nextFull: delta > 0 ? full + delta : full - Math.abs(delta),
      nextEmpty: delta < 0 ? empty + Math.abs(delta) : empty,
      delta
    };
  });

  defaultUnitCost = computed(() => {
    const prod = this.selectedProduct();
    if (!prod) return 0;
    const vid = this.form.get('productVariantId')?.value;
    if (vid) {
      const v = this.variants().find(x => x.id === vid);
      if (v) return v.cost > 0 ? v.cost : (v.purchasePrice || prod.cost || 0);
    }
    return prod.cost ?? 0;
  });

  constructor(@Inject(MAT_DIALOG_DATA) public data: StockAdjustmentDialogData) {
    this.form = this.fb.group({
      productId: [this.data.productId || '', Validators.required],
      productVariantId: [this.data.productVariantId || ''],
      quantity: [null as number | null, [Validators.required, Validators.pattern(/^-?[1-9]\d*$/)]],
      unitCost: [null as number | null, [Validators.min(0)]],
      stockBatchId: [''],
      batchNumber: [''],
      notes: ['', [Validators.required, Validators.minLength(3)]],
    });

    this.form.get('quantity')?.valueChanges.subscribe(val => {
      const num = Number(val);
      this.quantityValue.set(Number.isFinite(num) ? num : 0);
      if (num > 0 && (this.form.get('unitCost')?.value === null || this.form.get('unitCost')?.value === undefined)) {
        this.form.get('unitCost')?.setValue(this.defaultUnitCost());
      }
      if (num >= 0) {
        this.form.get('stockBatchId')?.setValue('');
      }
    });

    this.form.get('productVariantId')?.valueChanges.subscribe(vid => {
      const pid = this.form.get('productId')?.value;
      if (pid) {
        this.form.get('unitCost')?.setValue(this.defaultUnitCost());
        this.form.get('stockBatchId')?.setValue('');
        if (vid) this.loadOpenBatches(pid, vid);
      }
    });

    if (this.data.productId) {
      this.onProductSelected(this.data.productId, this.data.productVariantId);
    }
  }

  onProductSelected(productId: string, presetVariantId?: string): void {
    const prod = this.data.products.find((p) => p.id === productId) ?? null;
    this.selectedProduct.set(prod);
    this.bottleStock.set(null);
    const variantCtrl = this.form.get('productVariantId');
    this.form.get('stockBatchId')?.setValue('');

    if (this.isBottleManagementEnabled() && prod?.isReturnable) {
      this.inventoryApi.getProductStock(productId).subscribe({
        next: (stock) => this.bottleStock.set(stock),
        error: () => this.bottleStock.set(null),
      });
    }

    if (prod?.hasVariants || (prod?.variants?.length ?? 0) > 0) {
      variantCtrl?.setValidators([Validators.required]);
      variantCtrl?.setValue(presetVariantId || '');
      variantCtrl?.updateValueAndValidity();

      if (prod?.variants && prod.variants.length > 0) {
        this.variants.set(prod.variants);
      } else {
        this.productApi.getProductVariants(productId).subscribe({
          next: (list) => this.variants.set(list || []),
          error: () => this.variants.set([]),
        });
      }
      this.form.get('unitCost')?.setValue(this.defaultUnitCost());
      if (presetVariantId) {
        this.loadOpenBatches(productId, presetVariantId);
      } else {
        this.openBatches.set([]);
      }
    } else {
      variantCtrl?.clearValidators();
      variantCtrl?.setValue('');
      variantCtrl?.updateValueAndValidity();
      this.variants.set([]);
      this.form.get('unitCost')?.setValue(prod?.cost ?? 0);
      this.loadOpenBatches(productId, null);
    }
  }

  private loadOpenBatches(productId: string, variantId: string | null): void {
    if (!this.canViewBatches()) {
      this.openBatches.set([]);
      return;
    }
    this.inventoryApi.getProductBatches(productId, variantId, false).subscribe({
      next: (res) => this.openBatches.set(res.batches || []),
      error: () => this.openBatches.set([]),
    });
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }

  onSubmit(): void {
    if (this.isSubmitting()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const qty = Number(value.quantity);
    if (this.directionError()) {
      this.errorMessage.set(this.directionError());
      return;
    }
    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    this.inventoryApi
      .adjust({
        productId: value.productId!,
        productVariantId: value.productVariantId ? value.productVariantId : undefined,
        quantity: qty,
        unitCost: qty > 0 && value.unitCost !== null && value.unitCost !== undefined && (value.unitCost as any) !== ''
          ? Number(value.unitCost)
          : undefined,
        stockBatchId: qty < 0 && value.stockBatchId ? value.stockBatchId : undefined,
        batchNumber: qty > 0 && value.batchNumber?.trim() ? value.batchNumber.trim() : undefined,
        notes: value.notes?.trim() || undefined,
        idempotencyKey: this.idempotencyKey,
      })
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.dialogRef.close(true);
        },
        error: (err) => {
          this.isSubmitting.set(false);
          const msg =
            typeof err?.error === 'string' ? err.error : err?.error?.detail || err?.message || 'Failed to adjust stock';
          this.errorMessage.set(msg);
        },
      });
  }
}
