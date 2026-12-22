/**
 * Loose matching for search. Ignores case, Latin accents (café = cafe), Arabic diacritics and tatweel, and the
 * common Arabic spelling variants: أ إ آ ٱ → ا, ة → ه, ى → ي, ؤ → و, ئ → ي.
 */
export function normalizeSearch(text: string): string {
  const stripped = text.toLowerCase().normalize('NFD').replace(/\p{Mn}+/gu, '');
  let out = '';
  for (const char of stripped) {
    switch (char) {
      case 'أ':
      case 'إ':
      case 'آ':
      case 'ٱ':
        out += 'ا';
        break;
      case 'ة':
        out += 'ه';
        break;
      case 'ى':
      case 'ئ':
        out += 'ي';
        break;
      case 'ؤ':
        out += 'و';
        break;
      case 'ـ':
        break;
      default:
        out += char;
    }
  }
  return out.trim();
}

/** True when every word of `query` appears somewhere in `fields`. A blank query matches everything. */
export function searchMatches(query: string, ...fields: string[]): boolean {
  const words = normalizeSearch(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = fields.map(normalizeSearch).join(' ');
  return words.every((word) => haystack.includes(word));
}
