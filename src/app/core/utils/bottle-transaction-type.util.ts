export type BottleTransactionTypeName =
  | 'received'
  | 'issued'
  | 'returned'
  | 'exchanged'
  | 'damaged'
  | 'lost'
  | 'adjustment'
  | 'transfer';

const ENUM_INDEX_MAP: Record<number, BottleTransactionTypeName> = {
  0: 'received',
  1: 'issued',
  2: 'returned',
  3: 'exchanged',
  4: 'damaged',
  5: 'lost',
  6: 'adjustment',
  7: 'transfer',
};

export function normalizeBottleTransactionType(type: string | number | null | undefined): string {
  if (type === null || type === undefined) return 'adjustment';
  const raw = String(type).trim();
  if (raw === '') return 'adjustment';
  const asNum = Number(raw);
  if (!Number.isNaN(asNum) && ENUM_INDEX_MAP[asNum]) {
    return ENUM_INDEX_MAP[asNum];
  }
  return raw.toLowerCase();
}

export function getBottleTxTranslationKey(type: string | number | null | undefined): string {
  return `transactionTypes.${normalizeBottleTransactionType(type)}`;
}

export function getBottleTxBadgeClass(type: string | number | null | undefined): string {
  switch (normalizeBottleTransactionType(type)) {
    case 'received':
    case 'returned':
      return 'status--active';
    case 'issued':
    case 'exchanged':
    case 'transfer':
      return 'status--draft';
    case 'damaged':
    case 'lost':
      return 'status--inactive';
    default:
      return 'status--draft';
  }
}

export function extractApiErrorMessage(err: any, fallback: string): string {
  if (!err) return fallback;
  if (typeof err?.error === 'string' && err.error.trim()) return err.error;
  if (typeof err?.error?.detail === 'string' && err.error.detail.trim()) return err.error.detail;
  if (typeof err?.error?.message === 'string' && err.error.message.trim()) return err.error.message;
  if (typeof err?.message === 'string' && err.message.trim()) return err.message;
  return fallback;
}

export function createIdempotencyKey(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

