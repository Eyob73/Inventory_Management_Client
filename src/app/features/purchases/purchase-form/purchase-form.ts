import { TranslocoDirective } from '@jsverse/transloco';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, FormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { SupplierService } from '../../../services/supplier';
import { ProductService } from '../../../services/product';
import { PurchaseService } from '../../../services/purchase';
import { Supplier } from '../../../models/supplier.model';
import { Product, ProductVariant } from '../../../models/products.model';
import { CreatePurchaseDto, Purchase } from '../../../models/purchase.model';
import { PurchaseStore } from '../../../store/purchase.store';

@Component({
  selector: 'app-purchase-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatSnackBarModule,
    MatProgressSpinnerModule,
    TranslocoDirective,
  ],
  templateUrl: './purchase-form.html',
  styleUrl: './purchase-form.scss',
})
export class PurchaseFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private supplierApi = inject(SupplierService);
  private productApi = inject(ProductService);
  private purchaseApi = inject(PurchaseService);
  private snackBar = inject(MatSnackBar);
  private purchaseStore = inject(PurchaseStore);

  suppliers = signal<Supplier[]>([]);
  products = signal<Product[]>([]);
  isSubmitting = signal(false);
  isLoading = signal(false);
  errorMessage = signal<string | null>(null);
  purchaseId = signal<string | null>(null);
  purchaseNumber = signal<string | null>(null);

  isEditMode = computed(() => !!this.purchaseId());

  form: FormGroup = this.fb.group({
    supplierId: [''],
    purchaseDate: [this.toDateInput(new Date()), Validators.required],
    notes: [''],
    items: this.fb.array([this.createLine()]),
  });

  get items(): FormArray {
    return this.form.get('items') as FormArray;
  }

  ngOnInit(): void {
    this.supplierApi.getAll().subscribe({
      next: (list) => this.suppliers.set(list.filter((s) => s.isActive !== false)),
      error: (err) => this.errorMessage.set(this.errMsg(err, 'Failed to load suppliers')),
    });
    this.productApi.getCatalog().subscribe({
      next: (list) => this.products.set(list.filter((p) => p.isActive !== false)),
      error: (err) => this.errorMessage.set(this.errMsg(err, 'Failed to load products')),
    });

    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;

    this.purchaseId.set(id);
    this.isLoading.set(true);
    this.purchaseApi.getById(id).subscribe({
      next: (purchase) => this.patchPurchase(purchase),
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(this.errMsg(err, 'Failed to load purchase'));
      },
    });
  }

  addLine(): void {
    this.items.push(this.createLine());
  }

  removeLine(index: number): void {
    if (this.items.length === 1) return;
    this.items.removeAt(index);
  }

  findProduct(productId: string | null | undefined): Product | undefined {
    if (!productId) return undefined;
    return this.products().find((p) => p.id === productId);
  }

  lineHasVariants(index: number): boolean {
    const product = this.findProduct(this.items.at(index).get('productId')?.value);
    return !!product?.hasVariants || (product?.variants?.length ?? 0) > 0;
  }

  availableVariantsForLine(index: number): ProductVariant[] {
    const line = this.items.at(index);
    const productId = line.get('productId')?.value as string | undefined;
    const currentVariantId = line.get('productVariantId')?.value as string | undefined;
    const product = this.findProduct(productId);
    if (!product?.variants) return [];

    const takenVariantIds = new Set(
      this.items.controls
        .map((c, i) => (i === index ? '' : (c.get('productVariantId')?.value as string)))
        .filter(Boolean)
    );

    return product.variants.filter(
      (v) => v.isActive && (v.id === currentVariantId || !takenVariantIds.has(v.id))
    );
  }

  onProductChange(index: number, productId: string): void {
    const line = this.items.at(index);
    const product = this.findProduct(productId);
    const variantCtrl = line.get('productVariantId');
    const unitCostCtrl = line.get('unitCost');

    if (product?.hasVariants || (product?.variants?.length ?? 0) > 0) {
      variantCtrl?.setValidators([Validators.required]);
      variantCtrl?.setValue('');
      variantCtrl?.updateValueAndValidity();
      unitCostCtrl?.setValue(product?.cost ?? 0);

      if (product && (!product.variants || product.variants.length === 0)) {
        this.productApi.getProductVariants(productId).subscribe({
          next: (variants) => {
            this.products.update((list) =>
              list.map((p) => (p.id === productId ? { ...p, variants } : p))
            );
          },
        });
      }
    } else {
      variantCtrl?.clearValidators();
      variantCtrl?.setValue('');
      variantCtrl?.updateValueAndValidity();
      unitCostCtrl?.setValue(product?.cost ?? 0);
    }
  }

  onVariantChange(index: number, variantId: string): void {
    const line = this.items.at(index);
    const productId = line.get('productId')?.value;
    const product = this.findProduct(productId);
    const variant = product?.variants?.find((v) => v.id === variantId);
    if (variant) {
      const defaultCost = variant.cost > 0 ? variant.cost : (variant.purchasePrice || product?.cost || 0);
      line.get('unitCost')?.setValue(defaultCost);
    }
  }

  defaultLineCost(index: number): number {
    const line = this.items.at(index);
    const product = this.findProduct(line.get('productId')?.value);
    if (!product) return 0;
    const variantId = line.get('productVariantId')?.value;
    if (variantId) {
      const variant = product.variants?.find((v) => v.id === variantId);
      if (variant) {
        return variant.cost > 0 ? variant.cost : (variant.purchasePrice || product.cost || 0);
      }
    }
    return Number(product.cost) || 0;
  }

  isCustomCost(index: number): boolean {
    const raw = this.items.at(index).get('unitCost')?.value;
    if (raw === null || raw === undefined || raw === '') return false;
    const pid = this.items.at(index).get('productId')?.value;
    if (!pid) return false;
    return Math.abs(Number(raw) - this.defaultLineCost(index)) > 0.001;
  }

  resetLineCostToDefault(index: number): void {
    this.items.at(index).get('unitCost')?.setValue(this.defaultLineCost(index));
  }

  lineCost(index: number): number {
    const raw = this.items.at(index).get('unitCost')?.value;
    if (raw !== null && raw !== undefined && raw !== '') {
      return Number(raw) || 0;
    }
    return this.defaultLineCost(index);
  }

  lineQuantity(index: number): number {
    return Number(this.items.at(index).get('quantity')?.value) || 0;
  }

  lineTotal(index: number): number {
    return this.lineQuantity(index) * this.lineCost(index);
  }

  grandTotal(): number {
    return this.items.controls.reduce((sum, _, i) => sum + this.lineTotal(i), 0);
  }

  isLineInvalid(index: number, controlName: string): boolean {
    const control = this.items.at(index).get(controlName);
    return !!control && control.invalid && (control.dirty || control.touched);
  }

  selectedSimpleProductIds(exceptIndex: number): Set<string> {
    return new Set(
      this.items.controls
        .map((c, i) => {
          if (i === exceptIndex) return '';
          const pid = c.get('productId')?.value as string;
          const prod = this.findProduct(pid);
          return prod && !prod.hasVariants ? pid : '';
        })
        .filter(Boolean),
    );
  }

  productSearch = signal('');

  onDropdownOpen(isOpen: boolean): void {
    if (isOpen) {
      this.productSearch.set('');
    }
  }

  availableProducts(index: number): Product[] {
    const takenSimple = this.selectedSimpleProductIds(index);
    const currentId = this.items.at(index).get('productId')?.value;
    const term = this.productSearch().toLowerCase();

    return this.products().filter((p) => {
      const isAvailable = p.id === currentId || !takenSimple.has(p.id);
      if (!isAvailable) return false;
      if (!term) return true;
      return (
        p.name.toLowerCase().includes(term) ||
        p.sku.toLowerCase().includes(term) ||
        (p.variants || []).some((v) => v.name.toLowerCase().includes(term) || v.sku.toLowerCase().includes(term))
      );
    });
  }

  cancel(): void {
    this.router.navigate(['/purchases']);
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const dto: CreatePurchaseDto = {
      supplierId: value.supplierId || null,
      purchaseDate: new Date(value.purchaseDate).toISOString(),
      notes: value.notes?.trim() || undefined,
      items: value.items.map((line: { productId: string; productVariantId?: string; quantity: number; unitCost?: number | string | null }) => ({
        productId: line.productId,
        productVariantId: line.productVariantId ? line.productVariantId : null,
        quantity: Number(line.quantity),
        unitCost: line.unitCost !== null && line.unitCost !== undefined && line.unitCost !== '' ? Number(line.unitCost) : null,
      })),
    };

    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    const request = this.isEditMode()
      ? this.purchaseApi.update(this.purchaseId()!, { id: this.purchaseId()!, ...dto })
      : this.purchaseApi.create(dto);

    request.subscribe({
      next: (saved) => {
        this.isSubmitting.set(false);
        this.purchaseStore.loadPurchases();
        this.snackBar.open(
          this.isEditMode() ? 'Draft purchase updated.' : 'Draft purchase created.',
          'Close',
          { duration: 3000 },
        );
        this.router.navigate(['/purchases', saved.id]);
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.errorMessage.set(this.errMsg(err, 'Failed to save purchase'));
      },
    });
  }

  private createLine(
    productId = '',
    productVariantId = '',
    quantity: number | null = 1,
    unitCost: number | null = null,
    requireVariant = false
  ): FormGroup {
    return this.fb.group({
      productId: [productId, Validators.required],
      productVariantId: [productVariantId, requireVariant ? [Validators.required] : []],
      quantity: [quantity, [Validators.required, Validators.min(1)]],
      unitCost: [unitCost, [Validators.min(0)]],
    });
  }

  private patchPurchase(purchase: Purchase): void {
    if (purchase.status !== 'Draft') {
      this.router.navigate(['/purchases', purchase.id]);
      return;
    }

    this.purchaseNumber.set(purchase.purchaseNumber);
    this.items.clear();
    (purchase.items || []).forEach((item) => {
      this.items.push(
        this.createLine(
          item.productId,
          item.productVariantId || '',
          item.quantity,
          item.unitCost,
          !!item.productVariantId
        )
      );
    });
    if (this.items.length === 0) this.items.push(this.createLine());

    this.form.patchValue({
      supplierId: purchase.supplierId || '',
      purchaseDate: this.toDateInput(new Date(purchase.purchaseDate)),
      notes: purchase.notes || '',
    });
    this.isLoading.set(false);
  }

  private toDateInput(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  private errMsg(err: any, fallback: string): string {
    return typeof err?.error === 'string'
      ? err.error
      : err?.error?.detail || err?.message || fallback;
  }
}
