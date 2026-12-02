import { describe, expect, it } from 'vitest';
import type { FoodEntry } from '../services/entries';
import { buildFrequentItems, filterAutocompleteSuggestions } from './historySuggestions';

function makeEntry(overrides: Partial<FoodEntry> = {}): FoodEntry {
  const date = overrides.eatenAt ?? new Date(2026, 11, 1, 12, 0, 0, 0);
  return {
    id: 'e1',
    name: 'cơm gà',
    amount: 30000,
    eatenAt: date,
    status: 'eaten',
    category: 'Ăn uống',
    calories: 600,
    createdAt: date,
    monthKey: '2026-12',
    fromCache: false,
    hasPendingWrites: false,
    ...overrides,
  };
}

describe('historySuggestions', () => {
  const history: FoodEntry[] = [
    makeEntry({ id: '1', name: 'cơm gà', amount: 30000, eatenAt: new Date(2026, 11, 1, 12, 0) }),
    makeEntry({ id: '2', name: 'cơm gà', amount: 32000, eatenAt: new Date(2026, 11, 2, 12, 0) }),
    makeEntry({ id: '3', name: 'phở bò', amount: 45000, eatenAt: new Date(2026, 11, 2, 7, 0) }),
    makeEntry({ id: '4', name: 'cơm tấm', amount: 35000, eatenAt: new Date(2026, 11, 1, 19, 0) }),
  ];

  it('buildFrequentItems ưu tiên món ăn nhiều lần nhất và lấy giá gần nhất', () => {
    const frequent = buildFrequentItems(history, 3);
    expect(frequent).toHaveLength(3);
    expect(frequent[0]).toMatchObject({
      name: 'cơm gà',
      amount: 32000,
      count: 2,
      displayLabel: 'cơm gà (32k)',
    });
    expect(frequent[1].name).toBe('phở bò');
  });

  it('filterAutocompleteSuggestions hỗ trợ gõ không dấu tiếng Việt', () => {
    const matches = filterAutocompleteSuggestions(history, 'com');
    expect(matches.map((m) => m.name)).toEqual(['cơm gà', 'cơm tấm']);

    const exactMatches = filterAutocompleteSuggestions(history, 'cơm gà 32k');
    expect(exactMatches).toHaveLength(0);
  });
});
