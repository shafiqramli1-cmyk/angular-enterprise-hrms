import { describe, it, expect } from 'vitest';
import { cellLabel, plannedOt, toggleOutlet } from './roster-view';
import { DEFAULT_SHIFT_TIMES } from '../../core/rules/shifts';

describe('roster view helpers', () => {
  it('labels cells like the sheet', () => {
    expect(cellLabel({ staffId: 's', date: 'd', code: 'F', outlets: ['HUB', 'ECO'] })).toBe('F (HUB/ECO)');
    expect(cellLabel({ staffId: 's', date: 'd', code: 'OFF', outlets: [] })).toBe('OFF');
    expect(cellLabel(undefined)).toBe('');
  });
  it('keeps click order when toggling outlets (split shift)', () => {
    expect(toggleOutlet(['HUB'], 'ECO')).toEqual(['HUB', 'ECO']);
    expect(toggleOutlet(['HUB', 'ECO'], 'HUB')).toEqual(['ECO']);
  });
  it('plans OT from shift length (F at Kangar = 5h, A = 0)', () => {
    const t = { ECO: DEFAULT_SHIFT_TIMES.ECO };
    expect(plannedOt([{ staffId: 's', date: 'd', code: 'F', outlets: ['ECO'] }, { staffId: 's', date: 'e', code: 'A', outlets: ['ECO'] }], t as any)).toBe(5);
  });
});
