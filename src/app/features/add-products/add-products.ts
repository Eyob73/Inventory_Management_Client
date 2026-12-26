import { TranslocoDirective } from '@jsverse/transloco';
import { Component, inject, signal, effect, OnInit, PLATFORM_ID, computed } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import {
  FormBuilder,
  Validators,
  ReactiveFormsModule,
  FormsModule,
} from '@angular/forms';
import { rxResource } from '@angular/core/rxjs-interop';
import { of } from 'rxjs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  Product,
  UpsertProductVariantItem,
  VariantAttribute,
  VariantAttributeInput,
} from '../../models/products.model';
import { ProductStore } from '../../store/products.store';
import { ProductService } from '../../services/product';
import { CategoryService } from '../../services/category';
import { SupplierService } from '../../services/supplier';
import { BottleTypesService } from '../../core/services/bottle-types';
import { environment } from '../../../environments/environment';
import { TenantApiService } from '../../services/tenant';
import { BarcodeScannerDialog } from '../../shared/components/barcode-scanner-dialog/barcode-scanner-dialog';
import { ConfirmDialogService } from '../../ui/confirm-dialog/confirm-dialog.service';
import { PermissionStore } from '../../store/permission.store';
import { PERMISSIONS } from '../../constants/permissions';
import { setDraft, getDraft, removeDraft } from '../../utils/draft-storage';

export interface AttributeBuilderRow {
  tempId: string;
  name: string;
  values: string[];
  pendingValue: string;
}

export interface VariantEditorRow {
  tempKey: string;
  id?: string | null;
  name: string;
  sku: string;
  barcode: string;
  price: number;
  cost: number;
  purchasePrice: number;
  stockQuantity: number;
  minimumStockLevel: number;
  maximumStockLevel: number | null;
  reorderLevel: number;
  isActive: boolean;
  hasTransactionHistory: boolean;
  imageUrl?: string | null;
  imagePreview?: string | null;
  removeImage: boolean;
  attributes: VariantAttributeInput[];
}

@Component({
  selector: 'app-add-products',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatCheckboxModule,
    MatButtonModule,
    MatIconModule,
    MatDialogModule,
    MatTooltipModule,
    TranslocoDirective,
  ],
  templateUrl: './add-products.html',
  styleUrl: './add-products.scss',
})
export class AddProducts implements OnInit {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private productService = inject(ProductService);
  readonly productStore = inject(ProductStore);
  private categoryService = inject(CategoryService);
  private supplierService = inject(SupplierService);
  private bottleTypesService = inject(BottleTypesService);
  private tenantService = inject(TenantApiService);
  readonly permissionStore = inject(PermissionStore);

  readonly canManageImages = computed(() =>
    !this.permissionStore.isLoaded() || this.permissionStore.can(PERMISSIONS.PRODUCTS.MANAGE_IMAGES)
  );
  readonly canManageVariants = computed(() =>
    !this.permissionStore.isLoaded() || this.permissionStore.can(PERMISSIONS.PRODUCTS.MANAGE_VARIANTS)
  );
  readonly canManagePricing = computed(() =>
    !this.permissionStore.isLoaded() || this.permissionStore.can(PERMISSIONS.PRODUCTS.MANAGE_PRICING)
  );
  private platformId = inject(PLATFORM_ID);
  private dialog = inject(MatDialog);
  private confirmDialog = inject(ConfirmDialogService);

  isError = signal(false);
  submissionStatus = signal<string | null>(null);
  isBottleManagementEnabled = this.tenantService.isBottleManagementEnabled;
  readonly isEditMode = signal(false);
  readonly productId = signal<string | null>(null);
  private wasSubmitting = false;

  readonly attributePresets = ['Size', 'Color', 'Volume', 'Material'];
  readonly tenantAttributes = signal<VariantAttribute[]>([]);
  readonly attributeRows = signal<AttributeBuilderRow[]>([]);
  readonly variantRows = signal<VariantEditorRow[]>([]);
  readonly hasVariantsEnabled = signal(false);
  readonly variantFilter = signal('');
  readonly variantValidationError = signal<string | null>(null);
  private variantImageFiles = new Map<string, File>();

  readonly persistedVariantsToRemoveCount = computed(() =>
    !this.hasVariantsEnabled() ? this.variantRows().filter((r) => !!r.id).length : 0
  );
  readonly archivedOnDisableCount = computed(() =>
    !this.hasVariantsEnabled()
      ? this.variantRows().filter((r) => !!r.id && r.hasTransactionHistory).length
      : 0
  );

  readonly totalVariantStock = computed(() =>
    this.variantRows().reduce((sum, v) => sum + (Number(v.stockQuantity) || 0), 0)
  );

  readonly filteredVariantRows = computed(() => {
    const term = this.variantFilter().trim().toLowerCase();
    const rows = this.variantRows();
    if (!term) return rows;
    return rows.filter(
      (r) =>
        r.name.toLowerCase().includes(term) ||
        r.sku.toLowerCase().includes(term) ||
        (r.barcode || '').toLowerCase().includes(term)
    );
  });

  readonly categoriesResource = rxResource({
    stream: () => this.categoryService.getAll(),
  });

  readonly suppliersResource = rxResource({
    stream: () => this.supplierService.getAll(),
  });

  readonly bottleTypesResource = rxResource({
    stream: () => this.isBottleManagementEnabled() ? this.bottleTypesService.getBottleTypes() : of([]),
  });

  productForm = this.fb.group({
    name: ['', Validators.required],
    description: [''],
    price: [null as number | null, [Validators.required, Validators.min(0)]],
    cost: [null as number | null, [Validators.min(0)]],
    stock: [0 as number | null, [Validators.min(0)]],
    minimumStock: [0, [Validators.required, Validators.min(0)]],
    reorderLevel: [0, [Validators.min(0)]],
    maximumStockLevel: [null as number | null, [Validators.min(0)]],
    isActive: [true],
    hasVariants: [false],
    category: ['', Validators.required],
    supplierId: [''],
    sku: [''],
    barcode: [''],
    isReturnable: [false],
    bottleTypeId: [null as string | null],
  });

  selectedFile = signal<File | null>(null);
  imagePreview = signal<string | null>(null);
  removeImageFlag = signal<boolean>(false);

  constructor() {
    effect(() => {
      const isLoading = this.productStore.isLoading();
      const error = this.productStore.error();

      if (error && this.wasSubmitting) {
        this.wasSubmitting = false;
        this.isError.set(true);
        this.submissionStatus.set(`Submission failed: ${error}`);
      } else if (!isLoading && this.wasSubmitting && !error) {
        this.wasSubmitting = false;
        this.isError.set(false);
        if (isPlatformBrowser(this.platformId)) {
          removeDraft('addProductDraft');
          removeDraft('addProductDraftImage');
        }
        this.submissionStatus.set(
          this.isEditMode() ? 'Product updated successfully!' : 'Product saved successfully!'
        );
        setTimeout(() => this.router.navigate(['/products']), 1000);
      }
    });
  }

  ngOnInit(): void {
    this.productService.getTenantVariantAttributes().subscribe({
      next: (attrs) => this.tenantAttributes.set(attrs || []),
      error: () => {},
    });

    const id = this.route.snapshot.paramMap.get('id');

    if (id) {
      this.isEditMode.set(true);
      this.productId.set(id);
      this.productForm.controls.stock.disable();
      this.productService.getById(id).subscribe({
        next: (product) => this.patchForm(product),
        error: (err) => {
          this.isError.set(true);
          this.submissionStatus.set(err?.error?.detail || 'Failed to load product for editing.');
        },
      });
    } else {
      if (isPlatformBrowser(this.platformId)) {
        getDraft('addProductDraft').then((parsed) => {
          if (parsed) {
            try {
              const { attributeRows, variantRows, ...formPatch } = parsed;
              this.productForm.patchValue(formPatch);
              if (Array.isArray(attributeRows)) {
                this.attributeRows.set(attributeRows);
              }
              if (Array.isArray(variantRows)) {
                this.variantRows.set(variantRows);
              }
              this.onHasVariantsToggle(!!formPatch.hasVariants);
            } catch (e) {
              console.error('Failed to restore draft', e);
            }
          }
        });

        getDraft('addProductDraftImage').then((file: File | null) => {
          if (file) {
            this.selectedFile.set(file);
            this.removeImageFlag.set(false);
            const objectUrl = URL.createObjectURL(file);
            this.imagePreview.set(objectUrl);
          }
        });
      }
    }

    this.productForm.get('isReturnable')?.valueChanges.subscribe((isReturnable) => {
      const btCtrl = this.productForm.get('bottleTypeId');
      if (isReturnable && this.isBottleManagementEnabled()) {
        btCtrl?.setValidators([Validators.required]);
      } else {
        btCtrl?.clearValidators();
      }
      btCtrl?.updateValueAndValidity();
    });

    this.productForm.valueChanges.subscribe(() => this.saveDraftSnapshot());
  }

  private saveDraftSnapshot(): void {
    if (!this.isEditMode() && isPlatformBrowser(this.platformId)) {
      setDraft('addProductDraft', {
        ...this.productForm.getRawValue(),
        attributeRows: this.attributeRows(),
        variantRows: this.variantRows().map((v) => ({ ...v, imagePreview: v.imageUrl || null })),
      });
    }
  }

  onHasVariantsToggle(enabled: boolean): void {
    this.hasVariantsEnabled.set(enabled);
    this.variantValidationError.set(null);
    if (enabled && this.attributeRows().length === 0) {
      this.addAttributeRow('Size');
    }
    if (enabled) {
      this.productForm.controls.price.clearValidators();
      this.productForm.controls.price.setValidators([Validators.min(0)]);
    } else {
      const currentPrice = this.productForm.controls.price.value;
      if ((currentPrice === null || currentPrice === undefined) && this.variantRows().length > 0) {
        const fallbackPrice = Math.min(...this.variantRows().map((r) => Number(r.price) || 0));
        this.productForm.controls.price.setValue(fallbackPrice);
      }
      this.productForm.controls.price.setValidators([Validators.required, Validators.min(0)]);
    }
    this.productForm.controls.price.updateValueAndValidity();
    this.saveDraftSnapshot();
  }

  disableVariantsFromEmpty(): void {
    this.productForm.patchValue({ hasVariants: false });
    this.onHasVariantsToggle(false);
  }

  addAttributeRow(defaultName = ''): void {
    this.attributeRows.update((rows) => [
      ...rows,
      {
        tempId: `attr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: defaultName,
        values: [],
        pendingValue: '',
      },
    ]);
    this.saveDraftSnapshot();
  }

  removeAttributeRow(index: number): void {
    this.attributeRows.update((rows) => rows.filter((_, i) => i !== index));
    this.saveDraftSnapshot();
  }

  onAttributeNameChange(index: number, name: string): void {
    this.attributeRows.update((rows) =>
      rows.map((r, i) => (i === index ? { ...r, name } : r))
    );
    this.saveDraftSnapshot();
  }

  onPendingValueChange(index: number, pendingValue: string): void {
    this.attributeRows.update((rows) =>
      rows.map((r, i) => (i === index ? { ...r, pendingValue } : r))
    );
  }

  addAttributeValue(index: number, explicitValue?: string): void {
    const row = this.attributeRows()[index];
    if (!row) return;
    const raw = explicitValue ?? row.pendingValue;
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    if (parts.length === 0) return;

    this.attributeRows.update((rows) =>
      rows.map((r, i) => {
        if (i !== index) return r;
        const nextValues = [...r.values];
        for (const val of parts) {
          if (!nextValues.some((existing) => existing.toLowerCase() === val.toLowerCase())) {
            nextValues.push(val);
          }
        }
        return {
          ...r,
          values: nextValues,
          pendingValue: explicitValue ? r.pendingValue : '',
        };
      })
    );
    this.saveDraftSnapshot();
  }

  onPendingKeydown(event: KeyboardEvent, index: number): void {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      this.addAttributeValue(index);
    }
  }

  removeAttributeValue(attrIndex: number, valIndex: number): void {
    this.attributeRows.update((rows) =>
      rows.map((r, i) =>
        i === attrIndex ? { ...r, values: r.values.filter((_, vi) => vi !== valIndex) } : r
      )
    );
    this.saveDraftSnapshot();
  }

  applySuggestedValues(index: number, values: string[]): void {
    for (const v of values) {
      this.addAttributeValue(index, v);
    }
  }

  getPresetValuesForAttribute(name: string): string[] {
    const matched = this.tenantAttributes().find(
      (a) => a.name.trim().toLowerCase() === name.trim().toLowerCase()
    );
    return matched ? matched.values.map((v) => v.value) : [];
  }

  generateCombinations(): void {
    this.variantValidationError.set(null);
    const activeAttrs = this.attributeRows()
      .map((a, idx) => ({
        name: a.name.trim(),
        values: a.values.map((v) => v.trim()).filter(Boolean),
        order: idx,
      }))
      .filter((a) => a.name.length > 0 && a.values.length > 0);

    if (activeAttrs.length === 0) {
      this.variantValidationError.set('Add at least one attribute name with one or more values.');
      return;
    }

    const seenNames = new Set<string>();
    for (const attr of activeAttrs) {
      const key = attr.name.toLowerCase();
      if (seenNames.has(key)) {
        this.variantValidationError.set(`Duplicate attribute "${attr.name}". Each attribute name must be unique.`);
        return;
      }
      seenNames.add(key);
    }

    let combos: VariantAttributeInput[][] = [[]];
    for (const attr of activeAttrs) {
      const next: VariantAttributeInput[][] = [];
      for (const prefix of combos) {
        attr.values.forEach((val, vIdx) => {
          next.push([
            ...prefix,
            {
              attributeName: attr.name,
              value: val,
              attributeDisplayOrder: attr.order,
              valueDisplayOrder: vIdx,
            },
          ]);
        });
      }
      combos = next;
    }

    const existing = this.variantRows();
    const existingBySig = new Map<string, VariantEditorRow>();
    for (const row of existing) {
      existingBySig.set(this.buildSignature(row.attributes), row);
    }

    const baseForm = this.productForm.getRawValue();
    const baseSku = (baseForm.sku || this.slugify(baseForm.name || 'PRD', 10) || 'PRD').trim();
    const usedSkus = new Set<string>();

    const nextRows: VariantEditorRow[] = combos.map((attrs, idx) => {
      const sig = this.buildSignature(attrs);
      const prev = existingBySig.get(sig);
      const displayName = attrs.map((a) => a.value).join(' / ');
      if (prev) {
        if (prev.sku) usedSkus.add(prev.sku.toUpperCase());
        return {
          ...prev,
          name: displayName,
          attributes: attrs,
        };
      }

      const sku = this.createUniqueLocalSku(baseSku, attrs.map((a) => a.value), usedSkus, idx);
      const defaultPrice = Number(baseForm.price ?? 0) || 0;
      const defaultCost = Number(baseForm.cost ?? 0) || 0;
      const defaultMin = Number(baseForm.minimumStock ?? 0) || 0;
      const defaultReorder = Number(baseForm.reorderLevel ?? 0) || 0;
      const defaultMax = baseForm.maximumStockLevel ?? null;

      return {
        tempKey: `v_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        id: null,
        name: displayName,
        sku,
        barcode: '',
        price: defaultPrice,
        cost: defaultCost,
        purchasePrice: defaultCost,
        stockQuantity: 0,
        minimumStockLevel: defaultMin,
        maximumStockLevel: defaultMax,
        reorderLevel: defaultReorder,
        isActive: true,
        hasTransactionHistory: false,
        imageUrl: null,
        imagePreview: null,
        removeImage: false,
        attributes: attrs,
      };
    });

    // Preserve any existing persisted variants with transaction history that were not in regenerated grid
    const nextKeys = new Set(nextRows.map((r) => this.buildSignature(r.attributes)));
    for (const row of existing) {
      if (row.id && row.hasTransactionHistory && !nextKeys.has(this.buildSignature(row.attributes))) {
        nextRows.push(row);
      }
    }

    this.variantRows.set(nextRows);
    this.saveDraftSnapshot();
  }

  regenerateAllSkus(): void {
    const baseForm = this.productForm.getRawValue();
    const baseSku = (baseForm.sku || this.slugify(baseForm.name || 'PRD', 10) || 'PRD').trim();
    const usedSkus = new Set<string>();
    this.variantRows.update((rows) =>
      rows.map((r, idx) => ({
        ...r,
        sku: this.createUniqueLocalSku(
          baseSku,
          r.attributes.map((a) => a.value),
          usedSkus,
          idx
        ),
      }))
    );
    this.saveDraftSnapshot();
  }

  applyBasePricingToAllVariants(): void {
    const baseForm = this.productForm.getRawValue();
    const price = Number(baseForm.price ?? 0) || 0;
    const cost = Number(baseForm.cost ?? 0) || 0;
    const minimumStockLevel = Number(baseForm.minimumStock ?? 0) || 0;
    const reorderLevel = Number(baseForm.reorderLevel ?? 0) || 0;
    const maximumStockLevel = baseForm.maximumStockLevel ?? null;

    this.variantRows.update((rows) =>
      rows.map((r) => ({
        ...r,
        price,
        cost,
        purchasePrice: cost,
        minimumStockLevel,
        reorderLevel,
        maximumStockLevel,
      }))
    );
    this.saveDraftSnapshot();
  }

  updateVariantField<K extends keyof VariantEditorRow>(
    tempKey: string,
    field: K,
    value: VariantEditorRow[K]
  ): void {
    this.variantRows.update((rows) =>
      rows.map((r) => (r.tempKey === tempKey ? { ...r, [field]: value } : r))
    );
    this.saveDraftSnapshot();
  }

  removeVariantRow(tempKey: string): void {
    const row = this.variantRows().find((r) => r.tempKey === tempKey);
    if (!row) return;

    const applyRemoval = () => {
      this.variantValidationError.set(null);
      this.variantImageFiles.delete(tempKey);
      this.variantRows.update((rows) => rows.filter((r) => r.tempKey !== tempKey));
      this.saveDraftSnapshot();
    };

    if (row.id && row.hasTransactionHistory) {
      this.confirmDialog
        .confirmWarning(
          'Archive Variant',
          `Variant "${row.name}" (${row.sku}) has historical sales, purchases, or stock movements. Removing it will safely archive it upon save while keeping all historical records intact. Continue?`,
          'Remove & Archive'
        )
        .subscribe((confirmed) => {
          if (confirmed) {
            applyRemoval();
          }
        });
      return;
    }

    applyRemoval();
  }

  onVariantImageSelected(event: Event, tempKey: string): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.variantImageFiles.set(tempKey, file);
    const preview = URL.createObjectURL(file);
    this.variantRows.update((rows) =>
      rows.map((r) =>
        r.tempKey === tempKey ? { ...r, imagePreview: preview, removeImage: false } : r
      )
    );
  }

  removeVariantImage(tempKey: string): void {
    this.variantImageFiles.delete(tempKey);
    this.variantRows.update((rows) =>
      rows.map((r) =>
        r.tempKey === tempKey ? { ...r, imagePreview: null, imageUrl: null, removeImage: true } : r
      )
    );
  }

  openVariantBarcodeScanner(tempKey: string): void {
    const dialogRef = this.dialog.open(BarcodeScannerDialog, {
      width: '100%',
      maxWidth: '500px',
    });

    dialogRef.afterClosed().subscribe((barcode: string | undefined) => {
      if (barcode) {
        this.updateVariantField(tempKey, 'barcode', barcode);
      }
    });
  }

  private buildSignature(attrs: VariantAttributeInput[]): string {
    return [...attrs]
      .sort((a, b) => a.attributeName.trim().toLowerCase().localeCompare(b.attributeName.trim().toLowerCase()))
      .map((a) => `${a.attributeName.trim().toLowerCase()}=${a.value.trim().toLowerCase()}`)
      .join('|');
  }

  private createUniqueLocalSku(
    baseSku: string,
    values: string[],
    usedSkus: Set<string>,
    fallbackIndex: number
  ): string {
    const root = this.slugify(baseSku, 12) || 'VAR';
    const parts = values.map((v) => this.slugify(v, 8)).filter(Boolean);
    const candidateBase = [root, ...parts].join('-') || `${root}-${fallbackIndex + 1}`;
    let candidate = candidateBase.slice(0, 44);
    let suffix = 1;
    while (usedSkus.has(candidate.toUpperCase())) {
      candidate = `${candidateBase.slice(0, 38)}-${suffix++}`;
    }
    usedSkus.add(candidate.toUpperCase());
    return candidate;
  }

  private slugify(text: string, maxLen: number): string {
    return (text || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '')
      .slice(0, maxLen);
  }

  isInvalid(controlName: string): boolean {
    const control = this.productForm.get(controlName);
    return !!control && control.invalid && (control.dirty || control.touched);
  }

  cancel() {
    if (isPlatformBrowser(this.platformId)) {
      removeDraft('addProductDraft');
      removeDraft('addProductDraftImage');
    }
    this.router.navigate(['/products']);
  }

  removeImage(event: Event): void {
    event.stopPropagation();
    event.preventDefault();
    this.selectedFile.set(null);
    if (isPlatformBrowser(this.platformId)) {
      removeDraft('addProductDraftImage');
    }
    const currentPreview = this.imagePreview();
    if (currentPreview && currentPreview.startsWith('blob:')) {
      URL.revokeObjectURL(currentPreview);
    }
    this.imagePreview.set(null);
    this.removeImageFlag.set(true);

    const fileInput = document.getElementById('productImage') as HTMLInputElement;
    if (fileInput) fileInput.value = '';
    const fileInputCamera = document.getElementById('productImageCamera') as HTMLInputElement;
    if (fileInputCamera) fileInputCamera.value = '';
  }

  onFileSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) {
      this.selectedFile.set(file);
      this.removeImageFlag.set(false);

      if (isPlatformBrowser(this.platformId)) {
        setDraft('addProductDraftImage', file);
      }

      const currentPreview = this.imagePreview();
      if (currentPreview && currentPreview.startsWith('blob:')) {
        URL.revokeObjectURL(currentPreview);
      }

      const objectUrl = URL.createObjectURL(file);
      this.imagePreview.set(objectUrl);
    }
  }

  openCameraScanner(): void {
    const dialogRef = this.dialog.open(BarcodeScannerDialog, {
      width: '100%',
      maxWidth: '500px',
    });

    dialogRef.afterClosed().subscribe((barcode: string | undefined) => {
      if (barcode) {
        this.productForm.patchValue({ barcode });
        this.productForm.get('barcode')?.markAsDirty();
      }
    });
  }

  onSubmit() {
    this.variantValidationError.set(null);
    const hasVariants = !!this.productForm.get('hasVariants')?.value;

    if (!hasVariants && !this.productForm.get('sku')?.value?.trim()) {
      this.productForm.get('sku')?.setErrors({ required: true });
    }

    if (this.productForm.invalid) {
      this.productForm.markAllAsTouched();
      return;
    }

    if (hasVariants) {
      const err = this.validateVariantRows();
      if (err) {
        this.variantValidationError.set(err);
        this.isError.set(true);
        this.submissionStatus.set(err);
        return;
      }
    }

    const payload = this.buildPayload();
    const variantImages: Record<string, File> = {};
    if (hasVariants) {
      for (const row of this.variantRows()) {
        const file = this.variantImageFiles.get(row.tempKey);
        if (file) {
          variantImages[row.tempKey] = file;
        }
      }
    }

    this.wasSubmitting = true;
    this.isError.set(false);
    this.submissionStatus.set(this.isEditMode() ? 'Updating product...' : 'Submitting product to store...');

    const image = this.selectedFile() ?? undefined;

    if (this.isEditMode() && this.productId()) {
      this.productStore.updateProduct({
        id: this.productId()!,
        payload,
        image,
        removeImage: this.removeImageFlag(),
        variantImages,
      });
    } else {
      this.productStore.createProduct({ payload, image, variantImages });
    }
  }

  private validateVariantRows(): string | null {
    const rows = this.variantRows();
    if (rows.length === 0) {
      return 'Please generate or add at least one product variant before saving.';
    }

    const skus = new Set<string>();
    const barcodes = new Set<string>();
    const signatures = new Set<string>();
    const parentSku = (this.productForm.get('sku')?.value || '').trim().toUpperCase();
    const parentBarcode = (this.productForm.get('barcode')?.value || '').trim().toUpperCase();

    for (const r of rows) {
      const sku = (r.sku || '').trim();
      if (!sku) return `SKU is required for variant "${r.name}".`;
      const skuKey = sku.toUpperCase();
      if (parentSku && skuKey === parentSku) {
        return `Variant SKU "${sku}" cannot match the parent product SKU.`;
      }
      if (skus.has(skuKey)) {
        return `Duplicate variant SKU "${sku}". Each variant SKU must be unique.`;
      }
      skus.add(skuKey);

      const barcode = (r.barcode || '').trim();
      if (barcode) {
        const bcKey = barcode.toUpperCase();
        if (parentBarcode && bcKey === parentBarcode) {
          return `Variant barcode "${barcode}" cannot match the parent product barcode.`;
        }
        if (barcodes.has(bcKey)) {
          return `Duplicate variant barcode "${barcode}".`;
        }
        barcodes.add(bcKey);
      }

      const sig = this.buildSignature(r.attributes);
      if (signatures.has(sig)) {
        return `Duplicate variant combination "${r.name}".`;
      }
      signatures.add(sig);

      if (Number(r.price) < 0 || Number(r.cost) < 0 || Number(r.stockQuantity) < 0) {
        return `Variant "${r.name}" has negative price, cost, or stock.`;
      }
      if (r.maximumStockLevel !== null && r.maximumStockLevel !== undefined && r.maximumStockLevel < r.minimumStockLevel) {
        return `Variant "${r.name}" maximum stock level cannot be below minimum stock level.`;
      }
    }

    return null;
  }

  private resolveImageUrl(url?: string | null): string | null {
    if (!url) return null;
    if (url.startsWith('http') || url.startsWith('blob:') || url.startsWith('data:')) return url;
    const baseUrl = environment.apiUrl.replace('/api', '');
    return `${baseUrl}${url}`;
  }

  private patchForm(product: Product): void {
    if (product.imageUrl) {
      this.imagePreview.set(this.resolveImageUrl(product.imageUrl));
    }

    const hasVariants = !!product.hasVariants || (product.variants?.length ?? 0) > 0;

    this.productForm.patchValue({
      name: product.name || '',
      description: product.description || '',
      price: product.price ?? null,
      cost: product.cost ?? null,
      stock: product.quantityInStock ?? 0,
      minimumStock: product.minimumStock ?? product.minimumStockLevel ?? 0,
      reorderLevel: product.reorderLevel ?? 0,
      maximumStockLevel: product.maximumStockLevel ?? null,
      isActive: product.isActive ?? true,
      hasVariants,
      category: product.categoryId || '',
      supplierId: product.supplierId || '',
      sku: product.sku || '',
      barcode: product.barcode || '',
      isReturnable: product.isReturnable ?? false,
      bottleTypeId: product.bottleTypeId || null,
    });

    this.onHasVariantsToggle(hasVariants);

    if (hasVariants) {
      const attrs = (product.variantAttributes || []).map((g) => ({
        tempId: `attr_${g.attributeId}`,
        name: g.attributeName,
        values: g.values.map((v) => v.value),
        pendingValue: '',
      }));
      this.attributeRows.set(attrs);

      const loadedVariants: VariantEditorRow[] = (product.variants || []).map((v) => ({
        tempKey: v.id,
        id: v.id,
        name: v.name,
        sku: v.sku,
        barcode: v.barcode || '',
        price: v.price,
        cost: v.cost,
        purchasePrice: v.purchasePrice ?? v.cost,
        stockQuantity: v.stockQuantity,
        minimumStockLevel: v.minimumStockLevel,
        maximumStockLevel: v.maximumStockLevel ?? null,
        reorderLevel: v.reorderLevel,
        isActive: v.isActive,
        hasTransactionHistory: !!v.hasTransactionHistory,
        imageUrl: v.imageUrl || null,
        imagePreview: this.resolveImageUrl(v.imageUrl),
        removeImage: false,
        attributes: v.attributes.map((a) => ({
          attributeName: a.attributeName,
          value: a.value,
        })),
      }));
      this.variantRows.set(loadedVariants);
    }
  }

  private buildPayload(): Partial<Product> {
    const rawValue = this.productForm.getRawValue();
    const hasVariants = !!rawValue.hasVariants;
    const rows = this.variantRows();

    let effectivePrice = rawValue.price ?? 0;
    let effectiveCost = rawValue.cost ?? 0;
    if (hasVariants && rows.length > 0) {
      const activeRows = rows.filter((r) => r.isActive);
      const pool = activeRows.length > 0 ? activeRows : rows;
      if (!effectivePrice || effectivePrice <= 0) {
        effectivePrice = Math.min(...pool.map((r) => Number(r.price) || 0));
      }
      if (!effectiveCost || effectiveCost <= 0) {
        effectiveCost = Math.min(...pool.map((r) => Number(r.cost) || 0));
      }
    }

    const variantsPayload: UpsertProductVariantItem[] = hasVariants
      ? rows.map((r) => ({
          id: r.id || null,
          name: r.name,
          sku: r.sku.trim(),
          barcode: r.barcode.trim() || null,
          price: Number(r.price) || 0,
          cost: Number(r.cost) || 0,
          purchasePrice: r.id ? (r.purchasePrice != null ? Number(r.purchasePrice) : null) : (Number(r.cost) || 0),
          stockQuantity: Number(r.stockQuantity) || 0,
          minimumStockLevel: Number(r.minimumStockLevel) || 0,
          maximumStockLevel: r.maximumStockLevel !== null && r.maximumStockLevel !== undefined ? Number(r.maximumStockLevel) : null,
          reorderLevel: Number(r.reorderLevel) || 0,
          imageUrl: r.imageUrl || null,
          removeImage: !!r.removeImage,
          imageFieldKey: this.variantImageFiles.has(r.tempKey) ? r.tempKey : null,
          isActive: r.isActive,
          attributes: r.attributes,
        }))
      : [];

    const fallbackSku =
      rawValue.sku?.trim() ||
      (hasVariants ? `${this.slugify(rawValue.name || 'PRD', 8) || 'PRD'}-${Date.now().toString().slice(-4)}` : '');

    const payload: Partial<Product> = {
      name: (rawValue.name || '').trim(),
      description: rawValue.description || '',
      price: effectivePrice,
      cost: effectiveCost,
      quantityInStock: !hasVariants && !this.isEditMode() ? Math.max(0, Number(rawValue.stock) || 0) : 0,
      minimumStock: rawValue.minimumStock ?? 0,
      reorderLevel: rawValue.reorderLevel ?? 0,
      maximumStockLevel: rawValue.maximumStockLevel ?? null,
      hasVariants,
      isActive: rawValue.isActive ?? true,
      sku: fallbackSku,
      barcode: rawValue.barcode?.trim() || '',
      isReturnable: rawValue.isReturnable ?? false,
      bottleTypeId: rawValue.isReturnable ? rawValue.bottleTypeId || null : null,
      categoryId: rawValue.category || '',
      supplierId: rawValue.supplierId || null,
    };

    if (hasVariants || this.isEditMode()) {
      payload.variantsJson = JSON.stringify(variantsPayload);
    }

    if (this.productId()) {
      payload.id = this.productId()!;
    }
    return payload;
  }
}



