function normalizeIsbn(value) {
  const cleaned = String(value || "")
    .replace(/[\s-]/g, "")
    .toUpperCase();
  return /^(?:\d{13}|\d{9}[\dX])$/.test(cleaned) ? cleaned : null;
}

function isValidIsbn(value) {
  return Boolean(normalizeIsbn(value));
}

function toIsbn13(value) {
  const isbn = normalizeIsbn(value);
  if (!isbn || isbn.length === 13) return isbn;
  const body = "978" + isbn.slice(0, 9);
  const sum = [...body].reduce(
    (acc, digit, idx) => acc + Number(digit) * (idx % 2 === 0 ? 1 : 3),
    0,
  );
  const check = (10 - (sum % 10)) % 10;
  return body + String(check);
}

function sameIsbn(a, b) {
  const normA = normalizeIsbn(a);
  const normB = normalizeIsbn(b);
  if (!normA || !normB) return false;
  return toIsbn13(normA) === toIsbn13(normB);
}

module.exports = {
  normalizeIsbn,
  isValidIsbn,
  toIsbn13,
  sameIsbn,
};
