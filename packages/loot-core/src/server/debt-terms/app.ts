import { createApp } from '#server/app';
import * as db from '#server/db';
import { mutator } from '#server/mutators';
import { undoable } from '#server/undo';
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
};

function toEntity(row: DbDebtTerms): DebtTermsEntity {
  return {
    id: row.id,
    account_id: row.account_id,
    apr: row.apr ?? 0,
    min_payment: row.min_payment ?? 0,
    due_day: row.due_day ?? null,
    sort_order: row.sort_order ?? 0,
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

function validate({
  apr,
  min_payment,
  due_day,
}: Pick<DebtTermsEntity, 'apr' | 'min_payment' | 'due_day'>) {
  if (!Number.isFinite(apr) || apr < 0 || apr > 1000) {
    throw new Error('debt-terms: APR must be between 0 and 1000');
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

/** Create or update the terms for an account (one row per account). */
async function setDebtTerms(
  terms: Pick<
    DebtTermsEntity,
    'account_id' | 'apr' | 'min_payment' | 'due_day'
  >,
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
