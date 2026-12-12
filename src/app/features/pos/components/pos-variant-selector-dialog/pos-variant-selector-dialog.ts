import { Component, Inject, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Product, ProductVariant } from '../../../../models/products.model';
import { environment } from '../../../../../environments/environment';

export interface PosVariantSelectorDialogData {
  product: Product;
  variants: ProductVariant[];
  cartQuantitiesByVariant: Record<string, number>;
}

@Component({
  selector: 'app-pos-variant-selector-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  template: `
    <div class="pvs-dialog">
      <div class="pvs-header">
        <div>
          <h2 class="pvs-title">{{ data.product.name }}</h2>
          <p class="pvs-subtitle">Select an available variant to add to order</p>
        </div>
        <button mat-icon-button type="button" (click)="dialogRef.close()" aria-label="Close">
          <mat-icon>close</mat-icon>
        </button>
      </div>

      @if (attributeGroups().length > 0) {
        <div class="pvs-filters">
          @for (group of attributeGroups(); track group.attributeId) {
            <div class="pvs-filter-group">
              <span class="pvs-filter-label">{{ group.attributeName }}:</span>
              <div class="pvs-chips">
                <button type="button" class="pvs-chip"
                  [class.pvs-chip--active]="!selectedAttributes()[group.attributeName]"
                  (click)="toggleAttrFilter(group.attributeName, null)">
                  All
                </button>
                @for (val of group.values; track val.valueId) {
                  <button type="button" class="pvs-chip"
                    [class.pvs-chip--active]="selectedAttributes()[group.attributeName] === val.value"
                    (click)="toggleAttrFilter(group.attributeName, val.value)">
                    {{ val.value }}
                  </button>
                }
              </div>
            </div>
          }
        </div>
      }

      <mat-form-field appearance="outline" class="pvs-search" subscriptSizing="dynamic">
        <mat-label>Search SKU, barcode, or option</mat-label>
        <input matInput [ngModel]="search()" (ngModelChange)="search.set($event)" placeholder="Filter variants...">
        <mat-icon matSuffix>search</mat-icon>
      </mat-form-field>

      <div class="pvs-list">
        @for (variant of filteredVariants(); track variant.id) {
          <button
            type="button"
            class="pvs-item"
            [class.pvs-item--disabled]="!variant.isActive || remainingStock(variant) <= 0"
            [disabled]="!variant.isActive || remainingStock(variant) <= 0"
            (click)="dialogRef.close(variant)">
            <div class="pvs-item__left">
              @if (resolveImage(variant.imageUrl)) {
                <img [src]="resolveImage(variant.imageUrl)!" [alt]="variant.name" class="pvs-item__thumb" />
              } @else {
                <div class="pvs-item__thumb pvs-item__thumb--empty">
                  <mat-icon>style</mat-icon>
                </div>
              }
              <div class="pvs-item__info">
                <div class="pvs-item__name">{{ variant.name }}</div>
                <div class="pvs-item__meta">
                  <code class="pvs-sku">{{ variant.sku }}</code>
                  @if (variant.barcode) {
                    <code class="pvs-sku">{{ variant.barcode }}</code>
                  }
                </div>
              </div>
            </div>

            <div class="pvs-item__right">
              <div class="pvs-item__price">{{ variant.price | number:'1.2-2' }} ETB</div>
              <div class="pvs-item__stock"
                [class.is-out]="!variant.isActive || remainingStock(variant) <= 0"
                [class.is-low]="variant.isActive && remainingStock(variant) > 0 && remainingStock(variant) <= 5">
                @if (!variant.isActive) {
                  Inactive
                } @else if (remainingStock(variant) <= 0) {
                  {{ variant.stockQuantity <= 0 ? 'Out of stock' : 'Max in cart' }}
                } @else {
                  {{ remainingStock(variant) }} left
                  @if ((data.cartQuantitiesByVariant[variant.id] || 0) > 0) {
                    <span>({{ data.cartQuantitiesByVariant[variant.id] }} in cart)</span>
                  }
                }
              </div>
            </div>
          </button>
        } @empty {
          <div class="pvs-empty">No matching variants found.</div>
        }
      </div>
    </div>
  `,
  styles: [`
    .pvs-dialog { padding: 20px; display: flex; flex-direction: column; gap: 14px; max-height: 82vh; }
    .pvs-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    .pvs-title { margin: 0; font-size: 18px; font-weight: 700; color: var(--ink); }
    .pvs-subtitle { margin: 2px 0 0; font-size: 13px; color: var(--slate); }
    .pvs-filters { display: flex; flex-direction: column; gap: 10px; background: var(--paper); padding: 12px; border-radius: 10px; border: 1px solid var(--border); }
    .pvs-filter-group { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .pvs-filter-label { font-size: 12px; font-weight: 600; color: var(--slate); min-width: 60px; }
    .pvs-chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .pvs-chip { border: 1px solid var(--border-strong); background: var(--surface); color: var(--ink); padding: 4px 10px; border-radius: 999px; font-size: 12px; cursor: pointer; font-weight: 500; }
    .pvs-chip--active { background: var(--teal); border-color: var(--teal); color: #fff; }
    .pvs-search { width: 100%; }
    .pvs-list { display: flex; flex-direction: column; gap: 8px; overflow-y: auto; max-height: 45vh; padding-right: 4px; }
    .pvs-item { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; cursor: pointer; text-align: left; width: 100%; transition: border-color 0.15s ease, background 0.15s ease; }
    .pvs-item:hover:not(:disabled) { border-color: var(--teal); background: var(--teal-glow); }
    .pvs-item--disabled { opacity: 0.55; cursor: not-allowed; background: var(--paper); }
    .pvs-item__left { display: flex; align-items: center; gap: 12px; min-width: 0; }
    .pvs-item__thumb { width: 42px; height: 42px; border-radius: 8px; object-fit: cover; border: 1px solid var(--border); flex-shrink: 0; }
    .pvs-item__thumb--empty { display: flex; align-items: center; justify-content: center; background: var(--paper); color: var(--slate); }
    .pvs-item__info { min-width: 0; }
    .pvs-item__name { font-weight: 700; font-size: 14px; color: var(--ink); }
    .pvs-item__meta { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 3px; }
    .pvs-sku { font-size: 11.5px; padding: 1px 6px; border-radius: 4px; background: var(--paper); border: 1px solid var(--border); color: var(--slate); }
    .pvs-item__right { text-align: right; flex-shrink: 0; }
    .pvs-item__price { font-weight: 700; font-size: 14px; color: var(--ink); }
    .pvs-item__stock { font-size: 12px; font-weight: 600; color: var(--teal); margin-top: 2px; }
    .pvs-item__stock.is-low { color: #b45309; }
    .pvs-item__stock.is-out { color: var(--error); }
    .pvs-empty { padding: 24px; text-align: center; color: var(--slate); }
  `],
})
export class PosVariantSelectorDialogComponent {
  readonly search = signal('');
  readonly selectedAttributes = signal<Record<string, string>>({});

  readonly attributeGroups = computed(() => {
    if (this.data.product.variantAttributes && this.data.product.variantAttributes.length > 0) {
      return this.data.product.variantAttributes;
    }
    const groups = new Map<string, { attributeId: string; attributeName: string; displayOrder: number; values: { valueId: string; value: string; displayOrder: number }[] }>();
    for (const v of this.data.variants) {
      for (const a of v.attributes || []) {
        let g = groups.get(a.attributeName);
        if (!g) {
          g = { attributeId: a.attributeId, attributeName: a.attributeName, displayOrder: a.displayOrder, values: [] };
          groups.set(a.attributeName, g);
        }
        if (!g.values.some((x) => x.value === a.value)) {
          g.values.push({ valueId: a.valueId, value: a.value, displayOrder: a.displayOrder });
        }
      }
    }
    return Array.from(groups.values());
  });

  readonly filteredVariants = computed(() => {
    const term = this.search().trim().toLowerCase();
    const attrs = this.selectedAttributes();
    return this.data.variants.filter((v) => {
      for (const [attrName, val] of Object.entries(attrs)) {
        if (!val) continue;
        if (!v.attributes?.some((a) => a.attributeName === attrName && a.value === val)) {
          return false;
        }
      }
      if (!term) return true;
      return (
        v.name.toLowerCase().includes(term) ||
        v.sku.toLowerCase().includes(term) ||
        (v.barcode || '').toLowerCase().includes(term)
      );
    });
  });

  constructor(
    public dialogRef: MatDialogRef<PosVariantSelectorDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: PosVariantSelectorDialogData
  ) {}

  toggleAttrFilter(attrName: string, value: string | null): void {
    this.selectedAttributes.update((curr) => {
      const next = { ...curr };
      if (!value) {
        delete next[attrName];
      } else {
        next[attrName] = value;
      }
      return next;
    });
  }

  remainingStock(variant: ProductVariant): number {
    const inCart = this.data.cartQuantitiesByVariant[variant.id] || 0;
    return Math.max(0, variant.stockQuantity - inCart);
  }

  resolveImage(url?: string | null): string | null {
    if (!url) return null;
    if (url.startsWith('http') || url.startsWith('blob:') || url.startsWith('data:')) return url;
    const baseUrl = environment.apiUrl.replace('/api', '');
    return `${baseUrl}${url}`;
  }
}

