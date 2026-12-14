/**
 * Bangladesh mobile number helpers (checkout).
 * Rule (owner default, 2026-12-14 — easy to change here):
 *   11 digits starting with 01 (operator digit 3–9), e.g. 01712345678.
 *   +880 / 880 / 0088 prefixes and Bengali digits are accepted and normalized to 01XXXXXXXXX.
 */
const BN_DIGITS = '০১২৩৪৫৬৭৮৯';

function toLatinDigits(value) {
  return String(value == null ? '' : value).replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

function normalizeBdPhone(raw) {
  let d = toLatinDigits(raw).replace(/[^\d]/g, '');
  if (d.startsWith('00880')) d = d.slice(5);
  else if (d.startsWith('880')) d = d.slice(3);
  else if (d.startsWith('88') && d.length === 13) d = d.slice(2);
  if (d.length === 10 && d.startsWith('1')) d = `0${d}`;
  return /^01[3-9]\d{8}$/.test(d) ? d : null;
}

module.exports = { normalizeBdPhone, toLatinDigits };
