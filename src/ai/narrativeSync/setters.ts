// ============================================================
// 从补丁到 Character 字段的写入器
// ============================================================

import type { StatSetters } from './types';

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}

/** 每种属性如何施加修改（返回原值和新值） */
export const setters: StatSetters = {
  wounds: (c, mode, v) => {
    const before = c.wounds.current;
    const next = mode === 'set' ? v : before + v;
    c.wounds.current = clamp(next, 0, c.wounds.max);
    return { before, after: c.wounds.current };
  },
  corruption: (c, mode, v) => {
    const before = c.corruption;
    c.corruption = clamp(mode === 'set' ? v : before + v, 0, 100);
    return { before, after: c.corruption };
  },
  insanity: (c, mode, v) => {
    const before = c.insanity;
    c.insanity = clamp(mode === 'set' ? v : before + v, 0, 100);
    return { before, after: c.insanity };
  },
  rage: (c, mode, v) => {
    const before = c.rage ?? 0;
    c.rage = clamp(mode === 'set' ? v : before + v, 0, 100);
    return { before, after: c.rage };
  },
  psychic: (c, mode, v) => {
    const before = c.psychicCharge ?? 0;
    c.psychicCharge = clamp(mode === 'set' ? v : before + v, 0, 100);
    return { before, after: c.psychicCharge };
  },
  fate: (c, mode, v) => {
    const before = c.fatePoints.current;
    const next = mode === 'set' ? v : before + v;
    c.fatePoints.current = clamp(next, 0, c.fatePoints.max);
    return { before, after: c.fatePoints.current };
  },
  actionPoints: (c, mode, v) => {
    const max = c.actionPoints?.max ?? 3;
    const before = c.actionPoints?.current ?? max;
    const next = mode === 'set' ? v : before + v;
    const after = clamp(next, 0, max);
    if (!c.actionPoints) c.actionPoints = { current: after, max };
    else c.actionPoints.current = after;
    return { before, after };
  },
};
