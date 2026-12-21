import { rankUsernames, relationFrom } from './friends.service.js';
import { searchQuerySchema } from './friends.schemas.js';

describe('rankUsernames', () => {
  it('puts the exact match on top and similar names below, prefix matches first', () => {
    const result = rankUsernames('nico', ['dominico', 'nicole', 'nico', 'nico_92', 'lena']);
    expect(result.exact).toBe('nico');
    expect(result.similar).toEqual(['nico_92', 'nicole', 'dominico']);
  });

  it('drops names that only matched a LIKE wildcard', () => {
    expect(rankUsernames('a_b', ['axb', 'a_b1'])).toEqual({ exact: null, similar: ['a_b1'] });
  });
});

describe('relationFrom', () => {
  it('derives the relation from both directions', () => {
    expect(relationFrom('me', [])).toBe('none');
    expect(relationFrom('me', [{ requesterId: 'me', status: 'PENDING' }])).toBe('requested');
    expect(relationFrom('me', [{ requesterId: 'other', status: 'PENDING' }])).toBe('incoming');
    expect(relationFrom('me', [{ requesterId: 'other', status: 'ACCEPTED' }])).toBe('friend');
  });

  it('keeps a declined request looking pending to its sender', () => {
    expect(relationFrom('me', [{ requesterId: 'me', status: 'DECLINED' }])).toBe('requested');
    expect(relationFrom('me', [{ requesterId: 'other', status: 'DECLINED' }])).toBe('none');
  });
});

describe('searchQuerySchema', () => {
  it('needs at least 3 allowed characters', () => {
    expect(searchQuerySchema.safeParse({ q: 'ni' }).success).toBe(false);
    expect(searchQuerySchema.safeParse({ q: 'ni%' }).success).toBe(false);
    expect(searchQuerySchema.parse({ q: ' NiCo ' })).toEqual({ q: 'nico' });
  });
});
