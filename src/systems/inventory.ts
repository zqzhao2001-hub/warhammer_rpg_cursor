// ============================================================
// 背包 / 情报系统
// ----------------------------------------------------------
// 物品按数量堆叠（同名视为一条）。总重量受角色 carryCapacity 约束，
// 超载时 AI 会在叙事里描写"负重过多"并可选附加 -10 敏捷修正。
// ============================================================

import type { Character, InventoryItem, IntelEntry } from '../types';

/**
 * 默认承载量：目标是"**10-20 件普通物品**"就能装满。
 * 与 startingLoadouts.ts 里的 WEIGHT_UNIT_FACTOR 配合使用——
 * 大多数物品的重量压到 0.1-3，小件 ≈ 1，重装备 ≈ 2-3。
 *
 * 普通凡人基础 12，大体格阵营（动力甲级）基础 18；
 * T+S 每多 / 少 10 点 ±1，控制在一个比较温和的范围。
 */
export function defaultCarryCapacity(c: Character): number {
  const t = c.characteristics?.t ?? 30;
  const s = c.characteristics?.s ?? 30;
  const bigFrame =
    c.faction === 'adeptus_astartes' ||
    c.faction === 'chaos_space_marines' ||
    c.faction === 'grey_knights' ||
    c.faction === 'deathwatch' ||
    c.faction === 'adeptus_custodes' ||
    c.faction === 'thunder_warriors' ||
    c.faction === 'orks';
  const base = bigFrame ? 18 : 12;
  const mod = Math.round((t + s - 60) / 10);
  return Math.max(bigFrame ? 14 : 8, Math.min(bigFrame ? 24 : 18, base + mod));
}

/** 当前背包总重量。 */
export function totalWeight(items: InventoryItem[] | undefined): number {
  if (!items) return 0;
  return items.reduce((sum, it) => sum + (it.weight ?? 0) * (it.quantity ?? 1), 0);
}

export function getCarryCapacity(c: Character): number {
  return c.carryCapacity ?? defaultCarryCapacity(c);
}

export function isOverloaded(c: Character): boolean {
  return totalWeight(c.inventory) > getCarryCapacity(c);
}

/**
 * 添加物品。同名（忽略大小写/前后空格）视为堆叠。
 */
export function addItemTo(c: Character, item: Partial<InventoryItem> & { name: string }): void {
  if (!c.inventory) c.inventory = [];
  const normalized = normalizeName(item.name);
  const existing = c.inventory.find((it) => normalizeName(it.name) === normalized);
  if (existing) {
    existing.quantity += item.quantity ?? 1;
    // 如果新的条目带说明且旧的没有，补上
    if (!existing.description && item.description) existing.description = item.description;
    return;
  }
  const newItem: InventoryItem = {
    id: item.id ?? `it_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: item.name,
    nameEn: item.nameEn,
    quantity: item.quantity ?? 1,
    weight: clampWeight(item.weight ?? 1),
    kind: item.kind ?? 'misc',
    rarity: item.rarity ?? 'common',
    description: item.description,
    holder: item.holder,
    icon: item.icon,
    acquiredAt: item.acquiredAt ?? Date.now(),
    currencyUnit: item.currencyUnit,
  };
  c.inventory.push(newItem);
}

/**
 * 按 id 或 name 移除一件/多件物品。qty 不传默认全部丢弃。
 * 返回实际丢弃数量。
 */
export function removeItemFrom(
  c: Character,
  ref: { id?: string; name?: string },
  qty?: number
): number {
  if (!c.inventory) return 0;
  const idx = c.inventory.findIndex(
    (it) =>
      (ref.id && it.id === ref.id) ||
      (ref.name && normalizeName(it.name) === normalizeName(ref.name))
  );
  if (idx === -1) return 0;
  const it = c.inventory[idx];
  const removeQty = Math.max(1, Math.min(it.quantity, qty ?? it.quantity));
  it.quantity -= removeQty;
  if (it.quantity <= 0) c.inventory.splice(idx, 1);
  return removeQty;
}

function normalizeName(s: string): string {
  return s.trim().toLowerCase();
}

function clampWeight(n: number): number {
  if (!Number.isFinite(n) || n < 0) return 1;
  return Math.round(n * 10) / 10;
}

// ─────────────────────────── 情报 ───────────────────────────

/** 最多保留多少条情报（老的按 FIFO 清理）。 */
export const MAX_INTEL_PER_CHARACTER = 30;

export function addIntelTo(c: Character, entry: Partial<IntelEntry> & { title: string; content: string }): void {
  if (!c.intel) c.intel = [];
  // 同 title 不重复
  if (c.intel.some((e) => e.title.trim() === entry.title.trim())) return;
  const rec: IntelEntry = {
    id: entry.id ?? `intel_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: entry.title,
    content: entry.content,
    source: entry.source,
    category: entry.category ?? 'clue',
    importance: entry.importance ?? 'medium',
    recordedAt: entry.recordedAt ?? Date.now(),
  };
  c.intel.unshift(rec); // 新的排前面
  if (c.intel.length > MAX_INTEL_PER_CHARACTER) {
    c.intel = c.intel.slice(0, MAX_INTEL_PER_CHARACTER);
  }
}

export function removeIntelFrom(c: Character, ref: { id?: string; title?: string }): boolean {
  if (!c.intel) return false;
  const idx = c.intel.findIndex(
    (e) => (ref.id && e.id === ref.id) || (ref.title && e.title.trim() === ref.title.trim())
  );
  if (idx === -1) return false;
  c.intel.splice(idx, 1);
  return true;
}

// ─────────────────────────── 展示辅助 ───────────────────────────

export const RARITY_COLOR: Record<NonNullable<InventoryItem['rarity']>, string> = {
  common: '#8a8a88',
  uncommon: '#5a9a6a',
  rare: '#5080c0',
  very_rare: '#a060c0',
  legendary: '#d4a017',
  artefact: '#c94a3a',
};

export const KIND_ICON: Record<NonNullable<InventoryItem['kind']>, string> = {
  weapon: '⚔',
  armor: '▣',
  consumable: '◉',
  relic: '✦',
  currency: '◈',
  misc: '◇',
};

export const IMPORTANCE_COLOR: Record<NonNullable<IntelEntry['importance']>, string> = {
  low: '#8a8a88',
  medium: '#c0a060',
  high: '#d4762a',
  critical: '#c94a3a',
};
