/**
 * Turns what people usually type (0788 123 456, 250788123456, +250 788...) into the
 * international format the API requires. Returns null when it cannot be a phone number.
 */
export function normalizePhone(input: string): string | null {
  let phone = input.replace(/[\s\-().]/g, "");
  if (/^0\d{9}$/.test(phone)) phone = `+250${phone.slice(1)}`;
  else if (/^250\d{9}$/.test(phone)) phone = `+${phone}`;
  else if (/^7\d{8}$/.test(phone)) phone = `+250${phone}`;
  return /^\+[1-9]\d{6,14}$/.test(phone) ? phone : null;
}
