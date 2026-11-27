import * as db from '#server/db';
import { loadMappings } from '#server/db/mappings';
import { app } from '#server/debt-terms/app';

beforeEach(async () => {
  await global.emptyDatabase()();
  await loadMappings();
});

async function addAccount(name: string) {
  return db.insertAccount({ name });
}

describe('debt terms app', () => {
  it('creates terms and returns them', async () => {
    const acct = await addAccount('Visa');
    await app.handlers['debt-terms-set']({
      account_id: acct,
      apr: 19.99,
      min_payment: 2500,
      due_day: 15,
    });

    const terms = await app.handlers['debt-terms-get']();
    expect(terms).toHaveLength(1);
    expect(terms[0]).toMatchObject({
      account_id: acct,
      apr: 19.99,
      min_payment: 2500,
      due_day: 15,
    });
  });

  it('updates in place instead of duplicating per account', async () => {
    const acct = await addAccount('Visa');
    const id1 = await app.handlers['debt-terms-set']({
      account_id: acct,
      apr: 10,
      min_payment: 1000,
      due_day: null,
    });
    const id2 = await app.handlers['debt-terms-set']({
      account_id: acct,
      apr: 12,
      min_payment: 1500,
      due_day: 3,
    });
    expect(id2).toBe(id1);
    const terms = await app.handlers['debt-terms-get']();
    expect(terms).toHaveLength(1);
    expect(terms[0]).toMatchObject({ apr: 12, min_payment: 1500, due_day: 3 });
  });

  it('rejects invalid values', async () => {
    const acct = await addAccount('Visa');
    const base = { account_id: acct, apr: 5, min_payment: 100, due_day: 1 };
    await expect(
      app.handlers['debt-terms-set']({ ...base, apr: -1 }),
    ).rejects.toThrow(/APR/);
    await expect(
      app.handlers['debt-terms-set']({ ...base, min_payment: 1.5 }),
    ).rejects.toThrow(/minimum/);
    await expect(
      app.handlers['debt-terms-set']({ ...base, due_day: 32 }),
    ).rejects.toThrow(/due day/);
  });

  it('saves plan settings and keeps them when they are not passed', async () => {
    const acct = await addAccount('Visa');
    const base = { account_id: acct, apr: 20, min_payment: 100, due_day: null };
    await app.handlers['debt-terms-set'](base);
    expect((await app.handlers['debt-terms-get']())[0]).toMatchObject({
      excluded: false,
      promo_apr: null,
      promo_end: null,
    });

    await app.handlers['debt-terms-set']({
      ...base,
      excluded: true,
      promo_apr: 0,
      promo_end: '2027-05-09',
    });
    await app.handlers['debt-terms-set']({ ...base, apr: 21 });
    expect((await app.handlers['debt-terms-get']())[0]).toMatchObject({
      apr: 21,
      excluded: true,
      promo_apr: 0,
      promo_end: '2027-05-09',
    });

    await app.handlers['debt-terms-set']({
      ...base,
      excluded: false,
      promo_apr: null,
      promo_end: null,
    });
    expect((await app.handlers['debt-terms-get']())[0]).toMatchObject({
      excluded: false,
      promo_apr: null,
      promo_end: null,
    });
  });

  it('saves a credit limit and keeps it when it is not passed', async () => {
    const acct = await addAccount('Visa');
    const base = { account_id: acct, apr: 20, min_payment: 100, due_day: null };
    await app.handlers['debt-terms-set']({ ...base, credit_limit: 500000 });
    await app.handlers['debt-terms-set']({ ...base, apr: 21 });
    expect((await app.handlers['debt-terms-get']())[0].credit_limit).toBe(
      500000,
    );
    await app.handlers['debt-terms-set']({ ...base, credit_limit: null });
    expect((await app.handlers['debt-terms-get']())[0].credit_limit).toBeNull();
    await expect(
      app.handlers['debt-terms-set']({ ...base, credit_limit: -1 }),
    ).rejects.toThrow(/credit limit/);
  });

  it('saves a budget category and keeps it when it is not passed', async () => {
    const acct = await addAccount('Visa');
    const base = { account_id: acct, apr: 20, min_payment: 100, due_day: null };
    await app.handlers['debt-terms-set'](base);
    expect((await app.handlers['debt-terms-get']())[0].category_id).toBeNull();
    await app.handlers['debt-terms-set']({ ...base, category_id: 'cat' });
    await app.handlers['debt-terms-set']({ ...base, apr: 21 });
    expect((await app.handlers['debt-terms-get']())[0].category_id).toBe('cat');
    // None chosen, which is kept apart from never chosen
    await app.handlers['debt-terms-set']({ ...base, category_id: '' });
    expect((await app.handlers['debt-terms-get']())[0].category_id).toBe('');
  });

  it('rejects invalid promo values', async () => {
    const acct = await addAccount('Visa');
    const base = { account_id: acct, apr: 5, min_payment: 100, due_day: 1 };
    await expect(
      app.handlers['debt-terms-set']({ ...base, promo_apr: -1 }),
    ).rejects.toThrow(/promo APR/);
    await expect(
      app.handlers['debt-terms-set']({ ...base, promo_end: '2027-02-30' }),
    ).rejects.toThrow(/promo end/);
  });

  it('deletes terms', async () => {
    const acct = await addAccount('Visa');
    await app.handlers['debt-terms-set']({
      account_id: acct,
      apr: 5,
      min_payment: 100,
      due_day: null,
    });
    await app.handlers['debt-terms-delete']({ account_id: acct });
    expect(await app.handlers['debt-terms-get']()).toHaveLength(0);
  });

  it('orders by custom order and ignores unknown accounts', async () => {
    const a = await addAccount('A');
    const b = await addAccount('B');
    const c = await addAccount('C');
    for (const id of [a, b, c]) {
      await app.handlers['debt-terms-set']({
        account_id: id,
        apr: 5,
        min_payment: 100,
        due_day: null,
      });
    }
    await app.handlers['debt-terms-set-order']({
      account_ids: [c, 'missing', a, b],
    });
    const terms = await app.handlers['debt-terms-get']();
    expect(terms.map(t => t.account_id)).toEqual([c, a, b]);
  });

  it('hides terms of deleted accounts', async () => {
    const acct = await addAccount('Visa');
    await app.handlers['debt-terms-set']({
      account_id: acct,
      apr: 5,
      min_payment: 100,
      due_day: null,
    });
    await db.deleteAccount({ id: acct });
    expect(await app.handlers['debt-terms-get']()).toHaveLength(0);
  });
});
