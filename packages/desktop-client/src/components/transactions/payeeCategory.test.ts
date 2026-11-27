import type { AccountEntity, PayeeEntity } from '@actual-app/core/types/models';

import { canHaveCategory } from './payeeCategory';

const accounts = [
  { id: 'checking', offbudget: 0 },
  { id: 'savings', offbudget: 0 },
  { id: 'loan', offbudget: 1 },
] as unknown as AccountEntity[];

const payees = [
  { id: 'store' },
  { id: 'to-savings', transfer_acct: 'savings' },
  { id: 'to-loan', transfer_acct: 'loan' },
] as unknown as PayeeEntity[];

describe('canHaveCategory', () => {
  it('allows a category for spending from a budget account', () => {
    expect(
      canHaveCategory(
        { account: 'checking', payee: 'store' },
        accounts,
        payees,
      ),
    ).toBe(true);
  });

  it('allows no category in an off-budget account', () => {
    expect(
      canHaveCategory({ account: 'loan', payee: 'store' }, accounts, payees),
    ).toBe(false);
  });

  it('allows no category for a transfer between budget accounts', () => {
    expect(
      canHaveCategory(
        { account: 'checking', payee: 'to-savings' },
        accounts,
        payees,
      ),
    ).toBe(false);
  });

  it('allows a category for a transfer out of the budget', () => {
    expect(
      canHaveCategory(
        { account: 'checking', payee: 'to-loan' },
        accounts,
        payees,
      ),
    ).toBe(true);
  });
});
