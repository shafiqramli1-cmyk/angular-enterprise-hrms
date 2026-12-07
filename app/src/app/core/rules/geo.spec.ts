import { describe, it, expect } from 'vitest';
import { distanceM, checkLocation } from './geo';

const kangar = { lat: 6.4414, lng: 100.1986 };
const bayan = { lat: 5.2945, lng: 100.2593 };

describe('geo', () => {
  it('measures Kangar → Bayan Lepas at about 128 km', () => {
    const d = distanceM(kangar, bayan);
    expect(d).toBeGreaterThan(120_000);
    expect(d).toBeLessThan(140_000);
  });
  it('accepts a phone 50 m from the outlet', () => {
    const r = checkLocation({ lat: kangar.lat + 0.00045, lng: kangar.lng, accuracy: 20 }, { ...kangar, radius_m: 100 });
    expect(r.ok).toBe(true);
    expect(Math.round(r.distance!)).toBe(50);
  });
  it('refuses a phone 180 m away', () => {
    const r = checkLocation({ lat: kangar.lat + 0.00162, lng: kangar.lng, accuracy: 20 }, { ...kangar, radius_m: 100 });
    expect(r).toMatchObject({ ok: false, reason: 'far' });
  });
  it('refuses a weak GPS fix (accuracy worse than 150 m)', () => {
    const r = checkLocation({ ...kangar, accuracy: 200 }, { ...kangar, radius_m: 100 });
    expect(r).toMatchObject({ ok: false, reason: 'accuracy' });
  });
  it('allows any location when the outlet has no pin yet, but flags it', () => {
    const r = checkLocation({ ...bayan, accuracy: 10 }, { lat: null, lng: null, radius_m: 100 });
    expect(r).toMatchObject({ ok: true, reason: 'no_pin' });
  });
});
