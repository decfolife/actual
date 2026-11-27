import type {
  PayeeEntity,
  TransactionEntity,
} from '@actual-app/core/types/models';

import { getMovableTransactionIds } from './transactionMove';

const payees = [
  { id: 'store' },
  { id: 'to-savings', transfer_acct: 'savings' },
  { id: 'to-checking', transfer_acct: 'checking' },
] as unknown as PayeeEntity[];

const transactions = [
  { id: 'a', account: 'checking', payee: 'store' },
  { id: 'split', account: 'checking', payee: 'store', is_parent: true },
  {
    id: 'line',
    account: 'checking',
    payee: 'to-savings',
    is_child: true,
    parent_id: 'split',
  },
  {
    id: 'out',
    account: 'checking',
    payee: 'to-savings',
    transfer_id: 'in',
  },
  { id: 'in', account: 'savings', payee: 'to-checking', transfer_id: 'out' },
  { id: 'preview/b', account: 'checking', payee: 'store' },
] as unknown as TransactionEntity[];

function movable(ids: string[], accountId: string) {
  return getMovableTransactionIds(transactions, ids, accountId, payees);
}

describe('getMovableTransactionIds', () => {
  it('moves transactions into another account', () => {
    expect(movable(['a', 'split', 'out'], 'card')).toEqual([
      'a',
      'split',
      'out',
    ]);
  });

  it('leaves those already in the account', () => {
    expect(movable(['a'], 'checking')).toEqual([]);
  });

  it('moves a split as a whole, never a line of it', () => {
    expect(movable(['line'], 'card')).toEqual([]);
  });

  it('never makes an account transfer to itself', () => {
    expect(movable(['a', 'split', 'out'], 'savings')).toEqual(['a']);
  });

  it('leaves a transfer whose two sides are both dragged', () => {
    expect(movable(['a', 'out', 'in'], 'card')).toEqual(['a']);
  });

  it('leaves upcoming transactions', () => {
    expect(movable(['preview/b'], 'card')).toEqual([]);
  });
});
