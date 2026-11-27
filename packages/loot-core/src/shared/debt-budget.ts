type Category = { id: string; name: string };

const normalize = (name: string) => name.trim().toLowerCase();

/**
 * A name's words, leaving out punctuation, trademark signs and the word "card",
 * with a closing account number (four or more digits) kept apart.
 */
function nameParts(name: string) {
  const words: string[] = normalize(name).match(/[\p{L}\p{N}]+/gu) ?? [];
  const last = words.at(-1);
  const number =
    words.length > 1 && last && /^\d{4,}$/.test(last) ? words.pop() : undefined;
  return { words: words.filter(word => word !== 'card'), number };
}

type NameParts = ReturnType<typeof nameParts>;

/** Whether two names have the same words and no conflicting account numbers. */
function alike(
  a: NameParts,
  b: NameParts,
  sameWord: (x: string, y: string) => boolean,
) {
  return (
    a.words.length > 0 &&
    a.words.length === b.words.length &&
    (!a.number || !b.number || a.number === b.number) &&
    a.words.every((word, i) => sameWord(word, b.words[i]))
  );
}

const isEqual = (x: string, y: string) => x === y;

/** Equal, or one cut short to at least four letters ("Plat" for "Platinum"). */
function isAbbreviation(x: string, y: string) {
  const [short, long] = x.length < y.length ? [x, y] : [y, x];
  return (
    x === y ||
    (short.length >= 4 && !/\d/.test(short) && long.startsWith(short))
  );
}

/** The only category named like the account, trying the closest spelling first. */
function namedCategory(
  accountName: string,
  categories: ReadonlyArray<Category>,
): string | null {
  const account = nameParts(accountName);
  const tests = [
    (name: string) => normalize(name) === normalize(accountName),
    (name: string) => alike(account, nameParts(name), isEqual),
    (name: string) => alike(account, nameParts(name), isAbbreviation),
  ];
  for (const test of tests) {
    const matches = categories.filter(c => test(c.name));
    if (matches.length > 0) {
      return matches.length === 1 ? matches[0].id : null;
    }
  }
  return null;
}

/**
 * The category an account's payments are budgeted in: the saved one, otherwise
 * the only category named like the account. '' means none was wanted.
 */
export function paymentCategory(
  accountName: string,
  savedId: string | null | undefined,
  categories: ReadonlyArray<Category>,
): string | null {
  if (savedId === '') {
    return null;
  }
  if (categories.some(c => c.id === savedId)) {
    return savedId ?? null;
  }
  return namedCategory(accountName, categories);
}

/**
 * The amounts to budget for one month of a payoff plan. Debts sharing a category
 * are added together, months without a payment are left alone, and `unlinked`
 * lists the debts being paid that have no category.
 */
export function paymentBudgets(
  payments: ReadonlyArray<{ debtId: string; paid: number }>,
  categoryByDebt: ReadonlyMap<string, string | null>,
): {
  amounts: Array<{ category: string; amount: number }>;
  unlinked: string[];
} {
  const totals = new Map<string, number>();
  const unlinked: string[] = [];
  for (const { debtId, paid } of payments) {
    if (paid <= 0) {
      continue;
    }
    const category = categoryByDebt.get(debtId);
    if (category) {
      totals.set(category, (totals.get(category) ?? 0) + paid);
    } else {
      unlinked.push(debtId);
    }
  }
  return {
    amounts: [...totals].map(([category, amount]) => ({ category, amount })),
    unlinked,
  };
}
