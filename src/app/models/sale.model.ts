import { VariantAttributeValueSelection } from './products.model';

export interface SaleItem {
  id?: string;
  saleId?: string;
  productId: string;
  productName: string;
  productVariantId?: string | null;
  variantName?: string | null;
  sku: string;
  variantAttributes?: VariantAttributeValueSelection[];
  quantity: number;
  returnedQuantity?: number;
  unitPrice: number;
  discountAmount: number;
  subtotal: number;
  totalPrice: number;
  unitCost?: number | null;
  totalCost?: number | null;
  returnedTotalCost?: number | null;
  isBottleExchange?: boolean;
  bottleDepositAmount?: number;
}

export interface SaleReturnLine {
  saleItemId: string;
  quantity: number;
}

export interface SaleReturnRequest {
  notes?: string;
  items: SaleReturnLine[];
}

export interface CreateSaleItemRequest {
  productId: string;
  productVariantId?: string | null;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  isBottleExchange?: boolean;
  bottleDepositAmount?: number;
}

export interface Sale {
  id: string;
  saleNumber: string;
  saleDate: string;
  customerId?: string | null;
  customerName?: string | null;
  userId?: string | null;
  cashierName?: string | null;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalBottleDeposit?: number;
  additionalBottleDeposit?: number;
  totalAmount: number;
  returnedAmount?: number;
  paymentMethod: 'Cash' | 'Card' | 'Mobile Payment' | 'Mobile Banking' | 'Telebirr' | string;
  bankName?: string | null;
  paymentProvider?: string | null;
  amountReceived: number;
  changeAmount: number;
  notes?: string | null;
  status: 'Completed' | 'Cancelled' | string;
  paymentVerificationId?: string | null;
  isPaymentVerified?: boolean;
  paymentVerificationStatus?: string | null;
  createdAt: string;
  items: SaleItem[];
}

export interface CreateSaleRequest {
  customerId?: string | null;
  customerName?: string | null;
  paymentMethod: string;
  bankName?: string | null;
  amountReceived: number;
  discountAmount: number;
  taxAmount: number;
  additionalBottleDeposit?: number;
  notes?: string | null;
  paymentVerificationId?: string | null;
  verificationSkipped?: boolean;
  items: CreateSaleItemRequest[];
}

export interface SaleFilter {
  searchTerm?: string;
  dateRange?: string;
  startDate?: string;
  endDate?: string;
  paymentMethod?: string;
  status?: string;
  userId?: string;
  pageIndex?: number;
  pageSize?: number;
}

export interface PagedSaleResponse {
  items: Sale[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
}


