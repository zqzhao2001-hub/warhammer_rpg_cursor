// ============================================================
// 自定义属性 · 叙事兜底同步
// ----------------------------------------------------------
// AI 在叙事里写"灵能潜力 +5 (50 → 55)"但又没在 PARTY_STATE 里
// 回写 customStats 的情况，由这里补上。
//
// 工作方式：遍历角色已有的 customStats，按它们的 label 生成正则，
// 从叙事片段里抽出 +N / -N / X→Y 形态，应用到 current。
//
// 只补已有条目，**不会凭空创建新 customStat**——那属于 PARTY_STATE
// 的职责。这样不会污染属性栏。
// ============================================================

import type { Campaign, Character } from '../../types';
import { splitByCharacter } from './attribution';

export interface CustomStatPatch {
  character: Character;
  key: string;
  before: number;
  after: number;
  source: string;
}

/** 把 label 压成指纹：去空白/标点/统一大小写，用于宽松匹配 */
function labelFingerprint(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/[\s·・\-_/／（）()、，,。.:：!！?？'"]/g, '');
}

/**
 * 把正则里的 label 做个转义，避免中文括号之类被当作元字符。
 */
function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 从一段文本里，按既有 customStats 的 label 尝试抽出数值变动。
 * 匹配顺序（一旦命中就不再尝试其它形态）：
 *   1. "LABEL X → Y" / "LABEL (X → Y)"   → 取 Y 作为 set
 *   2. "LABEL +N" / "+N LABEL"           → delta +N
 *   3. "LABEL -N" / "-N LABEL"           → delta -N
 *   4. "LABEL N/M"                      → set N
 */
function tryExtract(
  body: string,
  label: string
): { mode: 'set' | 'delta'; value: number } | null {
  const lbl = escapeRegex(label);
  // 1) 箭头：先抓 "→"/"->"/"变为"/"至"
  const arrow =
    body.match(
      new RegExp(
        `${lbl}[^\\d\\n]{0,6}\\d+\\s*(?:→|->|\\-＞|至|变为|变成|到)\\s*(\\d+)`
      )
    ) ||
    body.match(
      new RegExp(
        `${lbl}\\s*[（(]\\s*\\d+\\s*(?:→|->|至|变为|到)\\s*(\\d+)`
      )
    );
  if (arrow) return { mode: 'set', value: parseInt(arrow[1], 10) };

  // 2) + N  / +N LABEL
  const plusBefore = body.match(new RegExp(`(?:\\+|增加|提升|上升|累积|累加)\\s*(\\d+)[^\\n]{0,4}?${lbl}`));
  if (plusBefore) return { mode: 'delta', value: parseInt(plusBefore[1], 10) };
  const plusAfter = body.match(new RegExp(`${lbl}[^\\n]{0,4}?(?:\\+|增加|提升|上升|累积|累加)\\s*(\\d+)`));
  if (plusAfter) return { mode: 'delta', value: parseInt(plusAfter[1], 10) };

  // 3) - N
  const minusBefore = body.match(
    new RegExp(`(?:-|−|－|减少|下降|降低|扣除|消耗)\\s*(\\d+)[^\\n]{0,4}?${lbl}`)
  );
  if (minusBefore) return { mode: 'delta', value: -parseInt(minusBefore[1], 10) };
  const minusAfter = body.match(
    new RegExp(`${lbl}[^\\n]{0,4}?(?:-|−|－|减少|下降|降低|扣除|消耗)\\s*(\\d+)`)
  );
  if (minusAfter) return { mode: 'delta', value: -parseInt(minusAfter[1], 10) };

  // 4) 当前 N/M
  const slash = body.match(new RegExp(`${lbl}\\s*[:：]?\\s*(\\d+)\\s*\\/\\s*(\\d+)`));
  if (slash) return { mode: 'set', value: parseInt(slash[1], 10) };

  return null;
}

export function parseCustomStatChanges(
  text: string,
  campaign: Campaign,
  alreadyTouched: Set<string>
): CustomStatPatch[] {
  const out: CustomStatPatch[] = [];
  if (!text) return out;

  const segments = splitByCharacter(text, campaign.characters);

  for (const seg of segments) {
    const { character, body } = seg;
    const stats = character.customStats;
    if (!stats) continue;

    for (const [key, stat] of Object.entries(stats)) {
      const touchKey = `${character.id}:custom:${key}`;
      if (alreadyTouched.has(touchKey)) continue;

      // 用 label 的原文匹配一次；指纹匹配再兜底一次
      const patchByLabel = tryExtract(body, stat.label);
      let patch = patchByLabel;
      if (!patch) {
        const fp = labelFingerprint(stat.label);
        if (fp.length >= 3) {
          // 宽松：把 label 指纹切成 2-3 字 fragment 找；这里只做低风险尝试
          patch = tryExtract(body, fp);
        }
      }
      if (!patch) continue;

      const before = stat.current;
      const max = stat.max ?? 100;
      const nextRaw = patch.mode === 'set' ? patch.value : before + patch.value;
      const after = Math.max(0, Math.min(max, Math.round(nextRaw)));
      if (after === before) continue;

      out.push({
        character,
        key,
        before,
        after,
        source: patch.mode === 'set' ? `"${stat.label}" 叙事 set` : `"${stat.label}" 叙事 delta`,
      });
      alreadyTouched.add(touchKey);
    }
  }

  return out;
}

/**
 * 把一组 customStat 补丁真正写回角色。
 * 同一个 key 以 patches 里最后一条为准（极少出现）。
 */
export function applyCustomStatPatches(
  patches: CustomStatPatch[],
  updateCharacter: (id: string, fn: (c: Character) => void) => void
): CustomStatPatch[] {
  const applied: CustomStatPatch[] = [];
  for (const p of patches) {
    updateCharacter(p.character.id, (c) => {
      if (!c.customStats || !c.customStats[p.key]) return;
      c.customStats[p.key] = { ...c.customStats[p.key], current: p.after };
    });
    applied.push(p);
  }
  return applied;
}
