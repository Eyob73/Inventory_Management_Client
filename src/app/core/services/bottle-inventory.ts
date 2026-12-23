import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface BottleLinkedProduct {
  productId: string;
  name: string;
  sku: string;
  quantityInStock: number;
}

export interface BottleInventory {
  id: string;
  bottleTypeId: string;
  bottleTypeName: string;
  fullBottles: number;
  emptyBottles: number;
  totalBottles?: number;
  requiredFullBottles?: number;
  removableFullBottles?: number;
  linkedProductsCount?: number;
  linkedProducts?: BottleLinkedProduct[];
  damagedBottles: number;
  lostBottles: number;
  withCustomers: number;
  lastUpdatedAt: Date;
}

export interface PagedBottleInventoryResponse {
  items: BottleInventory[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface AdjustBottleInventoryRequest {
  bottleTypeId: string;
  adjustmentType: number; // 0=Damaged, 1=Lost, 2=Found, 3=Correction
  quantity: number;
  reason: string;
  idempotencyKey?: string;
}

export interface AddFullBottlesRequest {
  productId: string;
  quantity: number;
  notes?: string;
  idempotencyKey?: string;
}

export interface DecreaseFullBottlesRequest {
  bottleTypeId?: string;
  productId?: string;
  quantity: number;
  notes?: string;
  idempotencyKey?: string;
}

@Injectable({
  providedIn: 'root'
})
export class BottleInventoryService {
  private apiUrl = environment.apiUrl + '/BottleInventory';

  constructor(private http: HttpClient) {}

  getInventory(): Observable<BottleInventory[]> {
    return this.http.get<BottleInventory[]>(this.apiUrl);
  }

  getPagedInventory(pageIndex: number, pageSize: number, search?: string): Observable<PagedBottleInventoryResponse> {
    let params = new HttpParams()
      .set('page', pageIndex.toString())
      .set('pageSize', pageSize.toString());

    if (search) {
      params = params.set('search', search);
    }

    return this.http.get<PagedBottleInventoryResponse>(this.apiUrl + '/paged', { params });
  }

  adjustInventory(request: AdjustBottleInventoryRequest): Observable<void> {
    const headers = request.idempotencyKey
      ? new HttpHeaders({ 'Idempotency-Key': request.idempotencyKey })
      : undefined;
    return this.http.post<void>(this.apiUrl + '/adjust', request, { headers });
  }

  addFullBottles(request: AddFullBottlesRequest): Observable<BottleInventory> {
    const headers = request.idempotencyKey
      ? new HttpHeaders({ 'Idempotency-Key': request.idempotencyKey })
      : undefined;
    return this.http.post<BottleInventory>(this.apiUrl + '/add-full', request, { headers });
  }

  decreaseFullBottles(request: DecreaseFullBottlesRequest): Observable<BottleInventory> {
    const headers = request.idempotencyKey
      ? new HttpHeaders({ 'Idempotency-Key': request.idempotencyKey })
      : undefined;
    return this.http.post<BottleInventory>(this.apiUrl + '/decrease-full', request, { headers });
  }
}
