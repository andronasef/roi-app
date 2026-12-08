import { beforeEach, describe, expect, it } from 'vitest';

import {
  claimAttention,
  consumeDevForcedAttention,
  devForceAttention,
  getAttentionSnapshot,
  resetAttentionForTests,
} from '../coordinator';

describe('devForceAttention', () => {
  beforeEach(() => resetAttentionForTests());

  it('starts a fresh session owned by the forced kind and denies the others', () => {
    const before = getAttentionSnapshot().sessionId;
    devForceAttention('tip');
    const snap = getAttentionSnapshot();
    expect(snap.sessionId).toBe(before + 1);
    expect(snap.owner).toBe('tip');
    expect(snap.updateSettled).toBe(true);
    expect(claimAttention('share')).toEqual({ status: 'denied', owner: 'tip' });
    expect(claimAttention('tip').status).toBe('granted');
  });

  it('hands the forced kind out once', () => {
    devForceAttention('tip');
    expect(consumeDevForcedAttention('appUpdate')).toBe(false);
    expect(consumeDevForcedAttention('tip')).toBe(true);
    expect(consumeDevForcedAttention('tip')).toBe(false);
  });
});
