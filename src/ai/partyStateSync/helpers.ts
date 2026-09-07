// ============================================================
// 跨模块共用的数值 & 角色匹配小工具
// ============================================================

import type { Character } from '../../types';
import type { AppliedChange, PartyStateEntry } from './types';

/** 数值 clamp 到 [lo, hi] */
export function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

/** 安全 clamp + Math.round，不合法时回退到 lo */
export function clampNumber(n: number, lo = 0, hi = 999999): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return lo;
  return Math.max(lo, Math.min(hi, Math.round(n)));
}

/** 正则元字符转义 */
export function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** 把 customStats 的 key 正规化成 snake/CJK 可识别的形式 */
export function normalizeKey(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, '_').replace(/[^\w\u4e00-\u9fa5:-]/g, '');
}

/** 构造一条应用成功记录 */
export function change(
  c: Character,
  stat: string,
  before: number,
  after: number
): AppliedChange {
  return { characterId: c.id, characterName: c.name, stat, before, after };
}

/**
 * 把 AI 传回来的某项数值应用到角色的某个同名字段（如 corruption/rage/insanity），
 * 负责 clamp 与 before/after 变动记录。
 */
export function simpleApply(
  c: Character,
  target: Character,
  key: keyof Character,
  value: number | undefined,
  max: number,
  applied: AppliedChange[],
  defaultForUndefined?: number
) {
  if (typeof value !== 'number') return;
  const cur = (c as any)[key];
  const before = typeof cur === 'number' ? cur : defaultForUndefined ?? 0;
  const after = clamp(Math.round(value), 0, max);
  if (after !== before) {
    (c as any)[key] = after;
    applied.push(change(target, key, before, after));
  }
}

/**
 * 在角色列表里找到 PartyStateEntry 对应的角色。
 * 规则优先级：id → 完全同名 → 互相包含 → 去标点后包含。
 */
export function findChar(chars: Character[], e: PartyStateEntry): Character | undefined {
  if (e.id) {
    const byId = chars.find((c) => c.id === e.id);
    if (byId) return byId;
  }
  if (!e.name) return undefined;
  const exact = chars.find((c) => c.name === e.name);
  if (exact) return exact;
  const contains = chars.find((c) => c.name.includes(e.name!) || e.name!.includes(c.name));
  if (contains) return contains;
  const normalize = (s: string) => s.replace(/[\s·・\-/／]/g, '');
  const en = normalize(e.name);
  return chars.find((c) => {
    const cn = normalize(c.name);
    return cn.includes(en) || en.includes(cn);
  });
}
