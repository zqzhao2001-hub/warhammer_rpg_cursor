// ============================================================
// Narrative Sync · 入口
// ----------------------------------------------------------
// 安全网：如果 AI 在叙事中提及数值变化却没调工具，
// 这里用正则从文本里回扫到角色面板，
// 避免"故事里掉了血，面板却还是满血"的脱节。
// 比 PARTY_STATE 低优先级，只作为兜底。
// ============================================================

import type { Campaign, Character } from '../../types';
import type { AppliedChange, Patch } from './types';
import { setters } from './setters';
import { splitByCharacter } from './attribution';
import { PATTERNS } from './patterns';

export type { AppliedChange, SyncResult } from './types';
export {
  parseCustomStatChanges,
  applyCustomStatPatches,
  type CustomStatPatch,
} from './customStatsFromText';
export {
  parseLootFromNarrative,
  applyLootPatches,
  type LootPatch,
} from './lootFromText';

/**
 * 扫描 AI 的叙事文本，找出每个角色被提及的数值变化。
 *
 * @param text AI 的完整 gm_reply 正文
 * @param campaign 当前战役（用来拿角色名单）
 * @param alreadyTouched 本轮已被工具调用修改过的 "charId:stat" 集合，跳过
 */
export function parseNarrativeChanges(
  text: string,
  campaign: Campaign,
  alreadyTouched: Set<string>
): Array<{ character: Character; patch: Patch }> {
  const results: Array<{ character: Character; patch: Patch }> = [];
  if (!text) return results;

  const segments = splitByCharacter(text, campaign.characters);

  for (const seg of segments) {
    const { character, body } = seg;
    for (const rule of PATTERNS) {
      const key = `${character.id}:${rule.stat}`;
      if (alreadyTouched.has(key)) continue;

      const patch = rule.match(body);
      if (patch) {
        results.push({ character, patch: { ...patch, source: rule.name } });
        alreadyTouched.add(key); // 同一角色同一 stat 只取首个命中
      }
    }
  }

  return results;
}

/** 把补丁应用到 campaign.characters，返回真正产生 before ≠ after 的变动 */
export function applyPatches(
  patches: Array<{ character: Character; patch: Patch }>,
  updateCharacter: (id: string, fn: (c: Character) => void) => void
): AppliedChange[] {
  const applied: AppliedChange[] = [];
  for (const { character, patch } of patches) {
    let beforeAfter: { before: number; after: number } | null = null;
    updateCharacter(character.id, (c) => {
      beforeAfter = setters[patch.stat](c, patch.mode, patch.value);
    });
    if (beforeAfter && (beforeAfter as any).before !== (beforeAfter as any).after) {
      applied.push({
        characterId: character.id,
        characterName: character.name,
        stat: patch.stat,
        before: (beforeAfter as any).before,
        after: (beforeAfter as any).after,
        source: patch.source,
      });
    }
  }
  return applied;
}
