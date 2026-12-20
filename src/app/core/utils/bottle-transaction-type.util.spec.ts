import { describe, it, expect } from 'vitest';
import {
  normalizeBottleTransactionType,
  getBottleTxTranslationKey,
  getBottleTxBadgeClass,
  extractApiErrorMessage,
  createIdempotencyKey,
} from './bottle-transaction-type.util';

describe('bottle-transaction-type.util', () => {
  it('maps backend BottleTransactionType numeric values 0..7 accurately', () => {
    expect(normalizeBottleTransactionType(0)).toBe('received');
    expect(normalizeBottleTransactionType(1)).toBe('issued');
    expect(normalizeBottleTransactionType(2)).toBe('returned');
    expect(normalizeBottleTransactionType(3)).toBe('exchanged');
    expect(normalizeBottleTransactionType(4)).toBe('damaged');
    expect(normalizeBottleTransactionType(5)).toBe('lost');
    expect(normalizeBottleTransactionType(6)).toBe('adjustment');
    expect(normalizeBottleTransactionType(7)).toBe('transfer');
  });

  it('normalizes string enum names and builds translation keys and badges', () => {
    expect(getBottleTxTranslationKey('Exchanged')).toBe('transactionTypes.exchanged');
    expect(getBottleTxBadgeClass('Damaged')).toBe('status--inactive');
    expect(getBottleTxBadgeClass('Returned')).toBe('status--active');
  });

  it('extracts backend error detail cleanly', () => {
    expect(extractApiErrorMessage({ error: { detail: 'Insufficient full bottles.' } }, 'fallback')).toBe(
      'Insufficient full bottles.'
    );
    expect(extractApiErrorMessage({ error: 'Plain error' }, 'fallback')).toBe('Plain error');
    expect(extractApiErrorMessage({}, 'fallback')).toBe('fallback');
  });

  it('creates unique prefixed idempotency keys', () => {
    const a = createIdempotencyKey('badj');
    const b = createIdempotencyKey('badj');
    expect(a.startsWith('badj-')).toBe(true);
    expect(a).not.toBe(b);
  });
});

