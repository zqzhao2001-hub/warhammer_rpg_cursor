// ============================================================
// AI 自定义属性 customStats 的合并与治理
// ----------------------------------------------------------
// 职责：
//   1. 拒绝非法条目（外观/身份/非数值类）
//   2. 同 label 去重：避免"psi_potency"和"psi_potential"同时出现
//   3. 单回合涨幅硬封顶 = max × 20%
//   4. 总条数（固有 6 条 + 自定义）≤ MAX_VISIBLE_STATS
// ============================================================

import type { Character, CustomStat } from '../../types';
import { MAX_VISIBLE_STATS } from '../../systems/characterStats';
import type { AppliedChange } from './types';
import { change, clampNumber, normalizeKey } from './helpers';
import { isAcceptableCustomStat, labelFingerprint } from './validators';

/** 单回合涨幅硬上限百分比（重大事件用） */
const HARD_CAP_PCT = 20;

/** 固有属性估算条数，给 customStats 留剩余名额 */
const INTRINSIC_RESERVED = 6;

export function applyCustomStats(
  c: Character,
  target: Character,
  incoming: Record<string, Partial<CustomStat> | null> | null,
  applied: AppliedChange[]
) {
  if (incoming === null) {
    if (c.customStats && Object.keys(c.customStats).length > 0) {
      applied.push(change(target, 'customStats:cleared', Object.keys(c.customStats).length, 0));
    }
    c.customStats = {};
    return;
  }

  const cur = { ...(c.customStats ?? {}) };

  // ── 步骤 1：逐条处理删除 / 拒绝 / 去重 / 更新 ──
  for (const [rawKey, patch] of Object.entries(incoming)) {
    const key = normalizeKey(rawKey);
    if (patch === null) {
      if (cur[key]) {
        applied.push(change(target, `custom:${key}:removed`, 1, 0));
        delete cur[key];
      }
      continue;
    }

    // 合法性过滤
    if (!isAcceptableCustomStat(rawKey, patch)) {
      applied.push(change(target, `custom:${key}:rejected`, 0, 0));
      continue;
    }

    // 同 label 合并：复用旧 key，避免新旧 key 并存
    const newLabel = patch.label ?? rawKey;
    const aliasKey = findAliasKeyByLabel(cur, newLabel, key);
    const targetKey = aliasKey ?? key;
    const prev = cur[targetKey];

    const max = clampNumber(patch.max ?? prev?.max ?? 100, 1, 100000);
    const requestedCurrent = clampNumber(patch.current ?? prev?.current ?? 0);

    // 单回合硬上限
    let nextCurrent = requestedCurrent;
    let clampedFromValue: number | null = null;
    if (prev) {
      const cap = Math.max(1, Math.round((max * HARD_CAP_PCT) / 100));
      if (requestedCurrent > prev.current + cap) {
        clampedFromValue = requestedCurrent;
        nextCurrent = prev.current + cap;
      }
    } else {
      // 全新属性首次出现：初值也 ≤ 20%
      const cap = Math.max(1, Math.round((max * HARD_CAP_PCT) / 100));
      if (requestedCurrent > cap) {
        clampedFromValue = requestedCurrent;
        nextCurrent = cap;
      }
    }
    nextCurrent = Math.max(0, Math.min(max, nextCurrent));

    const next: CustomStat = {
      label: patch.label ?? prev?.label ?? rawKey,
      labelEn: patch.labelEn ?? prev?.labelEn,
      current: nextCurrent,
      max,
      icon: patch.icon ?? prev?.icon,
      color: patch.color ?? prev?.color,
      description: patch.description ?? prev?.description,
      inverse: patch.inverse ?? prev?.inverse,
    };

    if (!prev) {
      applied.push(change(target, `custom:${targetKey}`, 0, next.current));
    } else if (prev.current !== next.current) {
      applied.push(change(target, `custom:${targetKey}`, prev.current, next.current));
    }
    if (clampedFromValue !== null) {
      console.warn(
        `[applyCustomStats] ${target.name} · ${next.label} AI 报 ${clampedFromValue}，按 20% 重大事件上限封顶到 ${next.current}`
      );
    }
    cur[targetKey] = next;
  }

  // ── 步骤 2：二次扫描去重同义 label ──
  dedupeByLabel(cur);

  // ── 步骤 3：总条数裁剪（保留本轮 AI 动过的） ──
  const BUDGET = MAX_VISIBLE_STATS - INTRINSIC_RESERVED;
  const keys = Object.keys(cur);
  if (keys.length > BUDGET) {
    const touchedKeys = new Set(Object.keys(incoming).map(normalizeKey));
    const kept: string[] = [];
    for (const k of keys) if (touchedKeys.has(k) && kept.length < BUDGET) kept.push(k);
    for (const k of keys) if (!touchedKeys.has(k) && kept.length < BUDGET) kept.push(k);
    const dropped = keys.filter((k) => !kept.includes(k));
    const reduced: typeof cur = {};
    for (const k of kept) reduced[k] = cur[k];
    c.customStats = reduced;
    if (dropped.length > 0) {
      applied.push(change(target, `custom:trim`, keys.length, kept.length));
    }
  } else {
    c.customStats = cur;
  }
}

/**
 * 找已有 customStats 中 label 与新 label 同/近义的 key。
 * 支持指纹相同或互相包含（避免"灵能潜力"与"灵 灵能潜力"分裂）。
 */
function findAliasKeyByLabel(
  cur: Record<string, CustomStat>,
  newLabel: string,
  newKey: string
): string | undefined {
  const fpNew = labelFingerprint(newLabel);
  if (!fpNew) return undefined;
  for (const [k, v] of Object.entries(cur)) {
    if (k === newKey) return k;
    const fpOld = labelFingerprint(v.label);
    if (!fpOld) continue;
    if (fpOld === fpNew) return k;
    if (
      fpOld.length >= 2 &&
      fpNew.length >= 2 &&
      (fpOld.includes(fpNew) || fpNew.includes(fpOld))
    ) {
      return k;
    }
  }
  return undefined;
}

/**
 * 二次扫描：把 cur 里所有同 label / 同义 label 的条目合并到第一个出现的 key，
 * 合并时取 current / max 的较大值。
 */
function dedupeByLabel(cur: Record<string, CustomStat>) {
  const keys = Object.keys(cur);
  const groups = new Map<string, string[]>();
  for (const k of keys) {
    const fp = labelFingerprint(cur[k].label) || k;
    let groupKey = fp;
    for (const existing of groups.keys()) {
      if (
        existing === fp ||
        (existing.length >= 2 &&
          fp.length >= 2 &&
          (existing.includes(fp) || fp.includes(existing)))
      ) {
        groupKey = existing;
        break;
      }
    }
    const arr = groups.get(groupKey) ?? [];
    arr.push(k);
    groups.set(groupKey, arr);
  }
  for (const arr of groups.values()) {
    if (arr.length <= 1) continue;
    const keepKey = arr[0];
    const keep = cur[keepKey];
    for (let i = 1; i < arr.length; i++) {
      const dupKey = arr[i];
      const dup = cur[dupKey];
      keep.current = Math.max(keep.current, dup.current);
      keep.max = Math.max(keep.max, dup.max);
      keep.description = keep.description || dup.description;
      keep.icon = keep.icon || dup.icon;
      keep.color = keep.color || dup.color;
      delete cur[dupKey];
    }
  }
}
