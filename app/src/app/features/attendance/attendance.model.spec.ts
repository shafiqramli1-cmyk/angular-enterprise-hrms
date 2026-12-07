import { describe, it, expect } from 'vitest';
import { payableOt, flagLabel } from './attendance.model';

describe('attendance model', () => {
  it('uses the override when the manager set one', () => {
    expect(payableOt({ ot_hours: 5.5, ot_override: 4.5 })).toBe(4.5);
    expect(payableOt({ ot_hours: 5.5, ot_override: null })).toBe(5.5);
    expect(payableOt({ ot_hours: null, ot_override: null })).toBe(0);
  });
  it('labels flags in plain words', () => {
    expect(flagLabel('unrostered')).toBe('Not on roster');
  });
});
