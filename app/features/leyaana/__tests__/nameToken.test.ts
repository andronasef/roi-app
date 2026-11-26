import { describe, expect, it } from 'vitest';

import { guardTokenEdit } from '../nameToken';

const T = '{الاسم}';

describe('guardTokenEdit', () => {
  it('passes normal edits through', () => {
    expect(guardTokenEdit(`a ${T} b`, `a ${T} bc`, T).text).toBe(`a ${T} bc`);
  });
  it('deletes the whole token when one char of it is removed', () => {
    const prev = `a ${T} b`;
    const next = prev.slice(0, 2 + T.length - 1) + prev.slice(2 + T.length);
    expect(guardTokenEdit(prev, next, T)).toEqual({ text: 'a  b', caret: 2 });
  });
  it('moves typing inside a token to after it', () => {
    const prev = `a ${T} b`;
    const next = prev.slice(0, 4) + 'x' + prev.slice(4);
    expect(guardTokenEdit(prev, next, T).text).toBe(`a ${T}x b`);
  });
  it('allows deleting a selection that fully covers the token', () => {
    expect(guardTokenEdit(`a ${T} b`, 'a b', T).text).toBe('a b');
  });
});
