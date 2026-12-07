export interface LatLng { lat: number; lng: number }
export type LocationCheck = { ok: boolean; reason?: 'far' | 'accuracy' | 'no_pin'; distance?: number };

export const MAX_ACCURACY_M = 150;

/** Great-circle distance in metres (haversine). */
export function distanceM(a: LatLng, b: LatLng): number {
  const R = 6_371_000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function checkLocation(
  pos: LatLng & { accuracy: number },
  outlet: { lat: number | null; lng: number | null; radius_m: number },
): LocationCheck {
  if (outlet.lat == null || outlet.lng == null) return { ok: true, reason: 'no_pin' };
  if (pos.accuracy > MAX_ACCURACY_M) return { ok: false, reason: 'accuracy' };
  const distance = distanceM(pos, { lat: outlet.lat, lng: outlet.lng });
  return distance <= outlet.radius_m ? { ok: true, distance } : { ok: false, reason: 'far', distance };
}
