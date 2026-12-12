import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import {
  Product,
  PagedProductResponse,
  ProductVariant,
  VariantAttribute,
  ProductVariantSearchFilter,
  PagedResult,
  DeleteVariantResult,
} from '../models/products.model';
import { environment } from '../../environments/environment';

export interface ProductPayload {
  name: string;
  description: string;
  sku: string;
  price: number;
  cost: number;
  stock: number;
  supplierId: null | string;
  quantityInStock: number;
  categoryId: string;
}

@Injectable({
  providedIn: 'root',
})
export class ProductService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/Products`;
  private apiBaseUrl = environment.apiUrl;

  getAll(pageIndex = 1, pageSize = 10, search?: string, categoryId?: string, status?: number) {
    let params = new HttpParams()
      .set('pageIndex', pageIndex)
      .set('pageNumber', pageIndex)
      .set('page', pageIndex)
      .set('pageSize', pageSize);

    if (search) {
      params = params.set('search', search).set('searchTerm', search);
    }

    if (categoryId && categoryId !== 'ALL') {
      params = params.set('categoryId', categoryId);
    }

    if (status !== undefined && status !== null) {
      params = params.set('status', status);
    }

    return this.http.get<PagedProductResponse>(`${this.baseUrl}/paged`, { params });
  }

  getCatalog() {
    return this.http.get<Product[]>(this.baseUrl);
  }

  getById(id: string) {
    return this.http.get<Product>(`${this.baseUrl}/${id}`);
  }

  getByBarcode(barcode: string) {
    return this.http.get<Product>(`${this.baseUrl}/barcode/${encodeURIComponent(barcode)}`);
  }

  create(
    product: Partial<Product>,
    image?: File,
    variantImages?: Record<string, File>
  ) {
    const formData = this.buildProductFormData(product, image, false, variantImages);
    return this.http.post<Product>(this.baseUrl, formData);
  }

  update(
    id: string,
    product: Partial<Product>,
    image?: File,
    removeImage: boolean = false,
    variantImages?: Record<string, File>
  ) {
    const formData = this.buildProductFormData(product, image, removeImage, variantImages);
    formData.append('id', id);
    return this.http.put<Product>(`${this.baseUrl}/${id}`, formData);
  }

  delete(id: string) {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  // Variant APIs
  getTenantVariantAttributes() {
    return this.http.get<VariantAttribute[]>(`${this.apiBaseUrl}/variants/attributes`);
  }

  getProductVariants(productId: string) {
    return this.http.get<ProductVariant[]>(`${this.baseUrl}/${productId}/variants`);
  }

  searchVariants(filter: ProductVariantSearchFilter) {
    let params = new HttpParams();
    if (filter.productId) params = params.set('productId', filter.productId);
    if (filter.search) params = params.set('search', filter.search);
    if (filter.isActive !== undefined) params = params.set('isActive', String(filter.isActive));
    if (filter.lowStockOnly !== undefined) params = params.set('lowStockOnly', String(filter.lowStockOnly));
    if (filter.outOfStockOnly !== undefined) params = params.set('outOfStockOnly', String(filter.outOfStockOnly));
    if (filter.pageNumber) params = params.set('pageNumber', String(filter.pageNumber));
    if (filter.pageSize) params = params.set('pageSize', String(filter.pageSize));
    return this.http.get<PagedResult<ProductVariant>>(`${this.apiBaseUrl}/variants`, { params });
  }

  getVariantById(variantId: string) {
    return this.http.get<ProductVariant>(`${this.apiBaseUrl}/variants/${variantId}`);
  }

  setVariantStatus(variantId: string, isActive: boolean) {
    return this.http.patch<ProductVariant>(`${this.apiBaseUrl}/variants/${variantId}/status`, { isActive });
  }

  deleteVariant(variantId: string) {
    return this.http.delete<DeleteVariantResult>(`${this.apiBaseUrl}/variants/${variantId}`);
  }

  private buildProductFormData(
    product: Partial<Product>,
    image?: File,
    removeImage: boolean = false,
    variantImages?: Record<string, File>
  ): FormData {
    const formData = new FormData();
    const skipKeys = new Set([
      'variants',
      'variantAttributes',
      'matchedVariant',
      'matchedVariantId',
      'variantCount',
      'activeVariantCount',
      'totalVariantStock',
      'minVariantPrice',
      'maxVariantPrice',
      'id',
    ]);

    Object.keys(product).forEach((key) => {
      if (skipKeys.has(key)) return;
      const val = (product as any)[key];
      if (val !== null && val !== undefined) {
        if (val === '' && (key === 'categoryId' || key === 'supplierId' || key === 'bottleTypeId')) {
          return;
        }
        formData.append(key, typeof val === 'object' ? JSON.stringify(val) : val.toString());
      }
    });

    if (image) {
      formData.append('image', image);
    }
    if (removeImage) {
      formData.append('removeImage', 'true');
    }
    if (variantImages) {
      for (const [key, file] of Object.entries(variantImages)) {
        formData.append('variantImageKeys', key);
        formData.append('variantImages', file);
      }
    }
    return formData;
  }
}
