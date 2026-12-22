import { pluralCategory } from '../pluralRules';

test('Arabic plural categories match the built-in rules', () => {
  const rules = new Intl.PluralRules('ar');
  for (const n of [0, 1, 2, 3, 10, 11, 99, 100, 101, 102, 103, 111, 1000]) {
    expect(pluralCategory('ar', n)).toBe(rules.select(n));
  }
});

test('English has one and other', () => {
  expect(pluralCategory('en', 1)).toBe('one');
  expect(pluralCategory('en', 0)).toBe('other');
  expect(pluralCategory('en', 4)).toBe('other');
});
