// ============================================================
// 把单条 PartyStateEntry 应用到一个角色（核心属性 / AP / fate /
// customStats / inventory / intel）
// ============================================================

import type { Character } from '../../types';
import type { AppliedChange, PartyStateEntry } from './types';
import { change, clamp, findChar, simpleApply } from './helpers';
import { applyCustomStats } from './applyCustomStats';
import { applyInventorySnapshot } from './applyInventory';
import { applyIntelSnapshot } from './applyIntel';

/** 把解析到的状态条目应用到角色。返回每个角色的变动摘要。 */
export function applyPartyState(
  entries: PartyStateEntry[],
  characters: Character[],
  updateCharacter: (id: string, fn: (c: Character) => void) => void
): AppliedChange[] {
  const applied: AppliedChange[] = [];
  for (const e of entries) {
    const target = findChar(characters, e);
    if (!target) continue;

    updateCharacter(target.id, (c) => {
      // ── wounds ──
      if (e.wounds && typeof e.wounds.current === 'number') {
        if (typeof e.wounds.max === 'number' && e.wounds.max > 0) c.wounds.max = e.wounds.max;
        const before = c.wounds.current;
        const after = clamp(Math.round(e.wounds.current), 0, c.wounds.max);
        if (after !== before) {
          c.wounds.current = after;
          applied.push(change(target, 'wounds', before, after));
        }
      }
      // ── corruption / insanity / rage / psychicCharge / faith / command /
      //    infamy / influence / requisition ──
      simpleApply(c, target, 'corruption', e.corruption, 100, applied);
      simpleApply(c, target, 'insanity', e.insanity, 100, applied);
      simpleApply(c, target, 'rage', e.rage, 100, applied, 0);
      simpleApply(c, target, 'psychicCharge', e.psychicCharge, 100, applied, 0);
      simpleApply(c, target, 'faith', e.faith, 100, applied, 50);
      simpleApply(c, target, 'command', e.command, 100, applied, 50);
      simpleApply(c, target, 'infamy', e.infamy, 100, applied);
      simpleApply(c, target, 'influence', e.influence, 100, applied);
      simpleApply(c, target, 'requisition', e.requisition, 100, applied);

      // ── action points ──
      if (e.actionPoints && typeof e.actionPoints.current === 'number') {
        const max = e.actionPoints.max ?? c.actionPoints?.max ?? 3;
        const before = c.actionPoints?.current ?? max;
        const after = clamp(Math.round(e.actionPoints.current), 0, max);
        if (!c.actionPoints || before !== after || c.actionPoints.max !== max) {
          c.actionPoints = { current: after, max };
          if (before !== after) applied.push(change(target, 'actionPoints', before, after));
        }
      }

      // ── fate points ──
      if (e.fate && typeof e.fate.current === 'number') {
        const max = e.fate.max ?? c.fatePoints.max;
        const before = c.fatePoints.current;
        c.fatePoints.max = max;
        const after = clamp(Math.round(e.fate.current), 0, max);
        if (after !== before) {
          c.fatePoints.current = after;
          applied.push(change(target, 'fate', before, after));
        }
      }

      // ── 骰值 (9 characteristics) ──
      // ⚠️ 注意：骰值**完全由系统驱动**，不接受 AI 在 PARTY_STATE 里直接回写。
      //   - 正常成长：skill_check 工具按 tier 自动 rollCharacteristicDelta 并落库
      //   - 显式奖惩：AI 可调 update_characteristic(id, key, delta) 工具
      //
      // 之前允许 AI 在 PARTY_STATE 里写 characteristics 会导致 AI 每轮"拍脑袋"
      // 把九项骰值改成它觉得合适的值（每轮 ±10 限幅），最终把玩家精心分配
      // 的创角骰值洗成趋同的均值。现在彻底忽略该字段——只有系统工具才能动骰值。
      if (e.characteristics && typeof e.characteristics === 'object') {
        // 静默忽略：保留字段定义以兼容旧客户端，但不再应用。
      }

      // ── custom stats ──
      if (e.customStats !== undefined) {
        applyCustomStats(c, target, e.customStats, applied);
      }

      // ── inventory ──
      if (e.inventory !== undefined) {
        applyInventorySnapshot(c, target, e.inventory, applied);
      }

      // ── intel ──
      if (e.intel !== undefined) {
        applyIntelSnapshot(c, target, e.intel, applied);
      }
    });
  }
  return applied;
}
