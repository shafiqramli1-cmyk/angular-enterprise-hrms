/** Normalizes a Malaysian mobile number to 60XXXXXXXXX; null if it can't be one. */
export function normalizePhone(input: string): string | null {
  let d = (input ?? '').replace(/\D/g, '');
  if (d.startsWith('0')) d = '6' + d;
  if (!d.startsWith('60')) d = '60' + d;
  return /^60\d{8,10}$/.test(d) ? d : null;
}

/** Staff sign in with phone + PIN; Supabase sees it as a hidden email + password. */
export function staffEmail(phone: string, domain: string): string | null {
  const p = normalizePhone(phone);
  return p ? `${p}@${domain}` : null;
}

export function isValidPin(pin: string): boolean {
  return /^\d{6}$/.test(pin);
}
