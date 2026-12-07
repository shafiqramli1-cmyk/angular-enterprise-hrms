import { describe, it, expect } from 'vitest';
import { normalizePhone, staffEmail, isValidPin } from './phone';
import { homeFor } from './home-for';

describe('phone + PIN login', () => {
  it('normalizes Malaysian numbers in any common format', () => {
    expect(normalizePhone('013-570 6570')).toBe('60135706570');
    expect(normalizePhone('+60135706570')).toBe('60135706570');
    expect(normalizePhone('0135706570')).toBe('60135706570');
    expect(normalizePhone('011-3910 5591')).toBe('601139105591');
  });
  it('rejects things that are not phone numbers', () => {
    expect(normalizePhone('12')).toBeNull();
    expect(normalizePhone('abc')).toBeNull();
  });
  it('maps a phone to the hidden login email', () => {
    expect(staffEmail('013-570 6570', 'staff.ecodistrict.local')).toBe('60135706570@staff.ecodistrict.local');
  });
  it('accepts exactly 6 digits as PIN', () => {
    expect(isValidPin('123456')).toBe(true);
    expect(isValidPin('12345')).toBe(false);
    expect(isValidPin('12345a')).toBe(false);
  });
  it('sends each role to its home', () => {
    expect(homeFor('staff')).toBe('/s');
    expect(homeFor('supervisor')).toBe('/m');
    expect(homeFor('owner')).toBe('/m');
    expect(homeFor(null)).toBe('/login');
  });
});
