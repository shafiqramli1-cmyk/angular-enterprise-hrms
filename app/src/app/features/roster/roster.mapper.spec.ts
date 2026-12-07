import { describe, it, expect } from 'vitest';
import { fromRow, toRow, type RosterRow } from './roster.mapper';
import type { RosterCell } from '../../core/rules/types';

describe('roster mapper', () => {
  it('round-trips a split shift keeping outlet order', () => {
    const cell: RosterCell = { staffId: 's1', date: '2026-12-07', code: 'F', outlets: ['HUB', 'ECO'] };
    expect(fromRow(toRow(cell, true))).toEqual(cell);
    expect(toRow(cell, true).outlets).toEqual(['HUB', 'ECO']);
  });
  it('drops outlets for non-working codes', () => {
    const row = toRow({ staffId: 's1', date: '2026-12-09', code: 'UPL', outlets: ['ECO'] }, false);
    expect(row.outlets).toEqual([]);
    expect(row.published).toBe(false);
  });
  it('reads rows from the database shape', () => {
    const row: RosterRow = { staff_id: 's2', date: '2026-12-08', code: 'B', outlets: ['HUB'], published: true };
    expect(fromRow(row)).toEqual({ staffId: 's2', date: '2026-12-08', code: 'B', outlets: ['HUB'] });
  });
});
