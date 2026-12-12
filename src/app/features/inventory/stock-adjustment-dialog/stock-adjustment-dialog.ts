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
import { InventoryApiService } from '../../../services/inventory';
import { ProductService } from '../../../services/product';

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

  isSubmitting = signal(false);
  errorMessage = signal<string | null>(null);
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

  constructor(@Inject(MAT_DIALOG_DATA) public data: StockAdjustmentDialogData) {
    this.form = this.fb.group({
      productId: [this.data.productId || '', Validators.required],
      productVariantId: [this.data.productVariantId || ''],
      quantity: [null as number | null, [Validators.required, Validators.pattern(/^-?[1-9]\d*$/)]],
      notes: ['', [Validators.required, Validators.minLength(3)]],
    });

    if (this.data.productId) {
      this.onProductSelected(this.data.productId, this.data.productVariantId);
    }
  }

  onProductSelected(productId: string, presetVariantId?: string): void {
    const prod = this.data.products.find((p) => p.id === productId) ?? null;
    this.selectedProduct.set(prod);
    const variantCtrl = this.form.get('productVariantId');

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
    } else {
      variantCtrl?.clearValidators();
      variantCtrl?.setValue('');
      variantCtrl?.updateValueAndValidity();
      this.variants.set([]);
    }
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    this.inventoryApi
      .adjust({
        productId: value.productId!,
        productVariantId: value.productVariantId ? value.productVariantId : undefined,
        quantity: Number(value.quantity),
        notes: value.notes?.trim() || undefined,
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
