import { addOneMonth } from '../src/services/recurringTransactionService';

const day = (date) => date.toISOString().slice(0, 10);

describe('addOneMonth', () => {
  it('moves to the same day of the next month', () => {
    expect(day(addOneMonth('2026-10-15T00:00:00.000Z', 15))).toBe('2026-11-15');
  });

  it('uses the last day of a shorter month instead of overflowing', () => {
    expect(day(addOneMonth('2027-01-31T00:00:00.000Z', 31))).toBe('2027-02-28');
    expect(day(addOneMonth('2028-01-31T00:00:00.000Z', 31))).toBe('2028-02-29');
    expect(day(addOneMonth('2026-08-31T00:00:00.000Z', 31))).toBe('2026-09-30');
  });

  it('returns to the anchor day after a short month', () => {
    expect(day(addOneMonth('2027-02-28T00:00:00.000Z', 31))).toBe('2027-03-31');
  });

  it('rolls over into the next year', () => {
    expect(day(addOneMonth('2026-12-31T00:00:00.000Z', 31))).toBe('2027-01-31');
  });

  it('falls back to the current day when there is no anchor', () => {
    expect(day(addOneMonth('2026-03-10T00:00:00.000Z'))).toBe('2026-04-10');
  });
});
