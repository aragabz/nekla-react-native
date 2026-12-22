import { normalizeSearch, searchMatches } from '../search';

describe('searchMatches', () => {
  it('ignores case and surrounding spaces', () => {
    expect(searchMatches('  LUNCH ', 'Team lunch')).toBe(true);
  });
  it('treats Arabic letter forms alike', () => {
    expect(searchMatches('احمد', 'أحمد')).toBe(true);
    expect(searchMatches('فاتوره', 'فاتورة')).toBe(true);
  });
  it('matches any of the fields', () => {
    expect(searchMatches('cash', 'Lunch', '', 'Cash')).toBe(true);
    expect(searchMatches('bank', 'Lunch', '', 'Cash')).toBe(false);
  });
  it('matches everything for an empty query', () => {
    expect(searchMatches('', 'anything')).toBe(true);
    expect(normalizeSearch('  ')).toBe('');
  });
});
