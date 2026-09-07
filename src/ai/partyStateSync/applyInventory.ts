// ============================================================
// 背包 Upsert（容错版）
// ----------------------------------------------------------
// AI 的 PARTY_STATE 本意是"完整快照"，但 AI 经常偷懒只写部分物品。
// 为了避免整包装备被错误清空，这里采用 **upsert-only** 语义：
//   - 新物品 → 加入
//   - 匹配到已有物品 → 更新数量 / 耐久 / 武器属性 / 护甲属性
//   - 上一快照里有但这次没出现 → **保留**（不再视为丢失）
//   - null → 显式清空整个背包（极少用到）
//
// 真正要移除物品必须通过 give_item(quantity:0) / consume_item /
// drop_item 之类的工具调用，或者在叙事里通过 lootFromText 触发。
// 这样即便 AI 的同步块残缺，也不会把起始装备洗没。
// ============================================================

import type { Character, InventoryItem } from '../../types';
import type { AppliedChange } from './types';
import { change } from './helpers';

export function applyInventorySnapshot(
  c: Character,
  target: Character,
  incoming: Array<Partial<InventoryItem> & { name: string; weight: number }> | null | undefined,
  applied: AppliedChange[]
) {
  // 显式 null：清空（极少见，AI 不会主动这么干）
  if (incoming === null) {
    if (c.inventory && c.inventory.length > 0) {
      applied.push(change(target, 'inventory:cleared', c.inventory.length, 0));
    }
    c.inventory = [];
    return;
  }
  if (!Array.isArray(incoming)) return;
  // 空数组视为"AI 没有报告背包"——直接 no-op，保留旧物品
  if (incoming.length === 0) return;

  const prev = c.inventory ?? [];
  const next: InventoryItem[] = prev.map((it) => ({ ...it })); // 以旧物品为基础，后续覆盖更新
  const matchedIds = new Set<string>();
  const beforeCount = prev.length;

  for (const raw of incoming) {
    if (!raw || typeof raw.name !== 'string') continue;
    const normalized = raw.name.trim().toLowerCase();
    const existingIdx = next.findIndex(
      (it) =>
        !matchedIds.has(it.id) &&
        (it.id === raw.id || it.name.trim().toLowerCase() === normalized)
    );
    const existing = existingIdx >= 0 ? next[existingIdx] : undefined;

    const qty = Math.max(0, Math.round(raw.quantity ?? existing?.quantity ?? 1));
    // qty=0 表示 AI 明确把物品用光/耗尽 → 从背包剔除
    if (qty === 0) {
      if (existing && existingIdx >= 0) {
        next.splice(existingIdx, 1);
        matchedIds.add(existing.id);
      }
      continue;
    }

    const item: InventoryItem = {
      id: existing?.id ?? raw.id ?? `it_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: raw.name,
      nameEn: raw.nameEn ?? existing?.nameEn,
      quantity: qty,
      weight:
        typeof raw.weight === 'number' && raw.weight >= 0
          ? Math.round(raw.weight * 10) / 10
          : existing?.weight ?? 1,
      kind: (raw.kind ?? existing?.kind ?? 'misc') as InventoryItem['kind'],
      rarity: (raw.rarity ?? existing?.rarity ?? 'common') as InventoryItem['rarity'],
      description: raw.description ?? existing?.description,
      holder: raw.holder ?? existing?.holder,
      icon: raw.icon ?? existing?.icon,
      acquiredAt: existing?.acquiredAt ?? raw.acquiredAt ?? Date.now(),
      currencyUnit: raw.currencyUnit ?? existing?.currencyUnit,
      // ── 武器字段：AI 报了就用 AI 的，否则保留旧值 ──────────
      damage: raw.damage ?? existing?.damage,
      damageType: (raw.damageType ?? existing?.damageType) as InventoryItem['damageType'],
      penetration: raw.penetration ?? existing?.penetration,
      range: raw.range ?? existing?.range,
      qualities: raw.qualities ?? existing?.qualities,
      // ── 护甲字段 ──────────────────────────────
      armorPoints: raw.armorPoints ?? existing?.armorPoints,
      armorLocations: raw.armorLocations ?? existing?.armorLocations,
      // ── 耐久：clamp [0, max]，max 缺失时用 100 ────────────
      durability: normalizeDurability(raw.durability, existing?.durability),
    };

    if (existing && existingIdx >= 0) {
      next[existingIdx] = item;
      matchedIds.add(existing.id);
    } else {
      next.push(item);
    }
  }

  function normalizeDurability(
    incoming: Partial<InventoryItem['durability']> | undefined | null,
    existing: InventoryItem['durability'] | undefined
  ): InventoryItem['durability'] | undefined {
    const max = Math.max(1, Math.round(incoming?.max ?? existing?.max ?? 100));
    if (incoming?.current == null && !existing) return undefined;
    const current = Math.max(
      0,
      Math.min(max, Math.round(incoming?.current ?? existing?.current ?? max))
    );
    return { current, max };
  }

  if (beforeCount !== next.length) {
    applied.push(change(target, 'inventory', beforeCount, next.length));
  }
  c.inventory = next;
}
