import { debtAccountFor, findBillMoney } from './payNow';

const account = (
  id: string,
  name: string,
  offbudget: 0 | 1 = 1,
  closed: 0 | 1 = 0,
) => ({
  id,
  name,
  offbudget,
  closed,
});

const categories = [
  { id: 'amex', name: 'AMEX Cash Card' },
  { id: 'water', name: 'Water' },
  { id: 'chase', name: 'Chase Card' },
];

describe('findBillMoney', () => {
  it('finds the open account by name, ignoring case', () => {
    const accounts = [
      account('a', 'Checking'),
      account('b', ' bill money ', 0),
    ];
    expect(findBillMoney(accounts)?.id).toBe('b');
  });

  it('ignores a closed account and returns nothing without one', () => {
    expect(findBillMoney([account('b', 'Bill Money', 0, 1)])).toBeUndefined();
  });
});

describe('debtAccountFor', () => {
  const accounts = [
    account('card', 'AMEX Cash Card® 44007'),
    account('bank', 'Bill Money', 0),
    account('other', 'Chase Card - 3839'),
  ];

  it('matches an off-budget account by name', () => {
    expect(debtAccountFor('amex', accounts, [], categories, 'bank')?.id).toBe(
      'card',
    );
  });

  it('prefers the category saved on the account', () => {
    const terms = [{ account_id: 'other', category_id: 'water' }];
    expect(
      debtAccountFor('water', accounts, terms, categories, 'bank')?.id,
    ).toBe('other');
    expect(debtAccountFor('chase', accounts, terms, categories, 'bank')).toBe(
      null,
    );
  });

  it('is null for a bill with no debt account', () => {
    expect(debtAccountFor('water', accounts, [], categories, 'bank')).toBe(
      null,
    );
  });

  it('is null when two accounts share the category', () => {
    const terms = [
      { account_id: 'card', category_id: 'water' },
      { account_id: 'other', category_id: 'water' },
    ];
    expect(debtAccountFor('water', accounts, terms, categories, 'bank')).toBe(
      null,
    );
  });

  it('never pays an account from itself', () => {
    expect(debtAccountFor('amex', accounts, [], categories, 'card')).toBe(null);
  });
});
