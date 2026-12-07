import { describe, it, expect } from 'vitest';
import { parseLatLng } from './maps';

describe('parseLatLng', () => {
  it('reads @lat,lng from a Google Maps place URL', () => {
    expect(parseLatLng('https://www.google.com/maps/place/Eco/@6.4414,100.1986,17z')).toEqual({ lat: 6.4414, lng: 100.1986 });
  });
  it('reads q=lat,lng and plain "lat, lng"', () => {
    expect(parseLatLng('https://maps.google.com/?q=5.2945,100.2593')).toEqual({ lat: 5.2945, lng: 100.2593 });
    expect(parseLatLng('5.3644, 100.4651')).toEqual({ lat: 5.3644, lng: 100.4651 });
  });
  it('returns null for short links or junk', () => {
    expect(parseLatLng('https://maps.app.goo.gl/abc123')).toBeNull();
    expect(parseLatLng('hello')).toBeNull();
    expect(parseLatLng('200, 400')).toBeNull();
  });
});
