/**
 * Phone numbers are stored exactly as the guest typed them, so verification
 * compares a canonical digit form instead of raw strings. This lets
 * "+91 98200 12345", "098200 12345" and "9820012345" refer to the same number.
 */
export function canonicalPhoneDigits(value: string): string {
  let digits = value.replace(/\D/g, '');

  // International dialling prefix (e.g. 0091...).
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  // Trunk prefix before the Indian country code (e.g. 091...).
  if (digits.startsWith('091') && digits.length === 13) {
    digits = digits.slice(3);
  } else if (digits.startsWith('91') && digits.length === 12) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0') && digits.length === 11) {
    digits = digits.slice(1);
  }

  return digits;
}

export function phoneNumbersMatch(stored: string, supplied: string): boolean {
  const storedDigits = canonicalPhoneDigits(stored);
  const suppliedDigits = canonicalPhoneDigits(supplied);

  if (!storedDigits || !suppliedDigits) return false;
  return storedDigits === suppliedDigits;
}
