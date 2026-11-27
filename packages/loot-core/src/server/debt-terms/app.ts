import { createApp } from '#server/app';
import * as db from '#server/db';
import { mutator } from '#server/mutators';
import { undoable } from '#server/undo';
import * as monthUtils from '#shared/months';
import type { DebtTermsEntity } from '#types/models';

export type DebtTermsHandlers = {
  'debt-terms-get': typeof getDebtTerms;
  'debt-terms-set': typeof setDebtTerms;
  'debt-terms-delete': typeof deleteDebtTerms;
  'debt-terms-set-order': typeof setDebtOrder;
};

export const app = createApp<DebtTermsHandlers>();
app.method('debt-terms-get', getDebtTerms);
app.method('debt-terms-set', mutator(undoable(setDebtTerms)));
app.method('debt-terms-delete', mutator(undoable(deleteDebtTerms)));
app.method('debt-terms-set-order', mutator(undoable(setDebtOrder)));

type DbDebtTerms = {
  id: string;
  account_id: string;
  apr: number | null;
  min_payment: number | null;
  due_day: number | null;
  sort_order: number | null;
  excluded: number | null;
  promo_apr: number | null;
  promo_end: string | null;
  credit_limit: number | null;
  category_id: string | null;
};

/** Settings that keep their saved values when they aren't passed. */
type PlanSettings = Pick<
  DebtTermsEntity,
  'excluded' | 'promo_apr' | 'promo_end' | 'credit_limit' | 'category_id'
>;

function toEntity(row: DbDebtTerms): DebtTermsEntity {
  return {
    id: row.id,
    account_id: row.account_id,
    apr: row.apr ?? 0,
    min_payment: row.min_payment ?? 0,
    due_day: row.due_day ?? null,
    sort_order: row.sort_order ?? 0,
    excluded: row.excluded === 1,
    promo_apr: row.promo_apr ?? null,
    promo_end: row.promo_end ?? null,
    credit_limit: row.credit_limit ?? null,
    category_id: row.category_id ?? null,
  };
}

async function getDebtTerms(): Promise<DebtTermsEntity[]> {
  const rows = await db.all<DbDebtTerms>(
    `SELECT dt.* FROM debt_terms dt
       JOIN accounts a ON a.id = dt.account_id AND a.tombstone = 0
      WHERE dt.tombstone = 0
      ORDER BY dt.sort_order, dt.id`,
  );
  return rows.map(toEntity);
}

function isRate(rate: number) {
  return Number.isFinite(rate) && rate >= 0 && rate <= 1000;
}

function validate({
  apr,
  min_payment,
  due_day,
  promo_apr,
  promo_end,
  credit_limit,
}: Pick<DebtTermsEntity, 'apr' | 'min_payment' | 'due_day'> &
  Partial<PlanSettings>) {
  if (!isRate(apr)) {
    throw new Error('debt-terms: APR must be between 0 and 1000');
  }
  if (promo_apr != null && !isRate(promo_apr)) {
    throw new Error('debt-terms: promo APR must be between 0 and 1000');
  }
  if (promo_end != null && !monthUtils.isValidYearMonthDay(promo_end)) {
    throw new Error('debt-terms: promo end must be a date (YYYY-MM-DD)');
  }
  if (
    credit_limit != null &&
    (!Number.isInteger(credit_limit) || credit_limit < 0)
  ) {
    throw new Error('debt-terms: credit limit must be non-negative cents');
  }
  if (!Number.isInteger(min_payment) || min_payment < 0) {
    throw new Error('debt-terms: minimum payment must be non-negative cents');
  }
  if (
    due_day !== null &&
    (!Number.isInteger(due_day) || due_day < 1 || due_day > 31)
  ) {
    throw new Error('debt-terms: due day must be 1-31');
  }
}

/**
 * Create or update the terms for an account (one row per account). Plan
 * settings that aren't passed keep their saved values.
 */
async function setDebtTerms(
  terms: Pick<
    DebtTermsEntity,
    'account_id' | 'apr' | 'min_payment' | 'due_day'
  > &
    Partial<PlanSettings>,
): Promise<DebtTermsEntity['id']> {
  validate(terms);

  const existing = await db.first<Pick<DbDebtTerms, 'id'>>(
    `SELECT id FROM debt_terms WHERE account_id = ? AND tombstone = 0 LIMIT 1`,
    [terms.account_id],
  );
  const fields = {
    apr: terms.apr,
    min_payment: terms.min_payment,
    due_day: terms.due_day,
    ...(terms.excluded !== undefined && {
      excluded: terms.excluded ? 1 : 0,
    }),
    ...(terms.promo_apr !== undefined && { promo_apr: terms.promo_apr }),
    ...(terms.promo_end !== undefined && { promo_end: terms.promo_end }),
    ...(terms.credit_limit !== undefined && {
      credit_limit: terms.credit_limit,
    }),
    ...(terms.category_id !== undefined && {
      category_id: terms.category_id,
    }),
  };

  if (existing) {
    await db.update('debt_terms', { id: existing.id, ...fields });
    return existing.id;
  }

  const last = await db.first<{ sort_order: number | null }>(
    `SELECT MAX(sort_order) AS sort_order FROM debt_terms WHERE tombstone = 0`,
  );
  return db.insertWithUUID('debt_terms', {
    account_id: terms.account_id,
    ...fields,
    sort_order: (last?.sort_order ?? 0) + 16384,
  });
}

async function deleteDebtTerms({
  account_id,
}: Pick<DebtTermsEntity, 'account_id'>): Promise<void> {
  const rows = await db.all<Pick<DbDebtTerms, 'id'>>(
    `SELECT id FROM debt_terms WHERE account_id = ? AND tombstone = 0`,
    [account_id],
  );
  for (const row of rows) {
    await db.delete_('debt_terms', row.id);
  }
}

/** Set the custom payoff order from a list of account ids (first = paid first). */
async function setDebtOrder({
  account_ids,
}: {
  account_ids: DebtTermsEntity['account_id'][];
}): Promise<void> {
  const rows = await db.all<Pick<DbDebtTerms, 'id' | 'account_id'>>(
    `SELECT id, account_id FROM debt_terms WHERE tombstone = 0`,
  );
  const byAccount = new Map(rows.map(r => [r.account_id, r.id]));
  let order = 0;
  for (const accountId of account_ids) {
    const id = byAccount.get(accountId);
    if (!id) {
      continue;
    }
    order += 16384;
    await db.update('debt_terms', { id, sort_order: order });
  }
}
