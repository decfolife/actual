BEGIN TRANSACTION;

CREATE TABLE debt_terms
  (id TEXT PRIMARY KEY,
   account_id TEXT,
   apr REAL DEFAULT 0,
   min_payment INTEGER DEFAULT 0,
   due_day INTEGER,
   sort_order REAL,
   tombstone INTEGER DEFAULT 0);

COMMIT;
