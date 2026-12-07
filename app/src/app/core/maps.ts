/** Pulls coordinates out of a Google Maps URL or a "lat, lng" string. Short links (goo.gl) can't be read offline. */
export function parseLatLng(text: string): { lat: number; lng: number } | null {
  const m =
    text.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) ??
    text.match(/[?&](?:q|query|ll)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/) ??
    text.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (!m) return null;
  const lat = Number(m[1]), lng = Number(m[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}
