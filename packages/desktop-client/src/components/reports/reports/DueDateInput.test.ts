import { nextDueDate } from './DueDateInput';

describe('nextDueDate', () => {
  it('uses this month when the day is today or later', () => {
    expect(nextDueDate(25, '2026-11-25')).toBe('2026-11-25');
    expect(nextDueDate(28, '2026-11-25')).toBe('2026-11-28');
  });

  it('moves to next month once the day has passed', () => {
    expect(nextDueDate(5, '2026-11-25')).toBe('2026-12-05');
    expect(nextDueDate(1, '2026-12-02')).toBe('2027-01-01');
  });

  it('uses the last day of a short month', () => {
    expect(nextDueDate(31, '2026-11-25')).toBe('2026-11-30');
    expect(nextDueDate(30, '2027-02-01')).toBe('2027-02-28');
  });
});
