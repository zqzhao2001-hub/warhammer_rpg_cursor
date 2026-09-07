// ============================================================
// 角色名别名池 + 歧义消除 + 基于提及的归属推断
// ============================================================

import type { Character } from '../../types';

/**
 * 为每个角色生成"名字别名池"：
 *  "Caeris Moonblade / 凯瑞斯·月刃"
 *    → ["Caeris Moonblade / 凯瑞斯·月刃", "Caeris Moonblade",
 *       "凯瑞斯·月刃", "Caeris", "Moonblade", "凯瑞斯", "月刃"]
 *
 * 只保留 ≥2 字/字符的片段，避免把"简"这种单字乱匹配。
 */
export function buildAliases(
  chars: Character[]
): Array<{ char: Character; aliases: string[] }> {
  return chars.map((c) => {
    const raw = c.name.trim();
    const set = new Set<string>();
    set.add(raw);

    const halves = raw.split(/[/／]/).map((s) => s.trim()).filter(Boolean);
    for (const h of halves) {
      set.add(h);
      // 英文：按空格切
      if (/[A-Za-z]/.test(h)) {
        for (const token of h.split(/\s+/)) {
          if (token.length >= 2) set.add(token);
        }
      }
      // 中文：按 '·' 或 ' ' 切
      if (/[\u4e00-\u9fa5]/.test(h)) {
        for (const token of h.split(/[·・\s]/)) {
          const t = token.trim();
          if (t.length >= 2) set.add(t);
        }
      }
    }

    return { char: c, aliases: Array.from(set) };
  });
}

/**
 * 消歧：如果一个别名同时属于多个角色，从所有人的别名池里剔除。
 * 至少保留每位角色的完整原名，避免完全失去识别能力。
 */
export function disambiguate(pool: Array<{ char: Character; aliases: string[] }>) {
  const count = new Map<string, number>();
  for (const { aliases } of pool)
    for (const a of aliases) count.set(a, (count.get(a) ?? 0) + 1);
  for (const item of pool) {
    item.aliases = item.aliases.filter((a) => (count.get(a) ?? 0) === 1);
    if (!item.aliases.includes(item.char.name)) item.aliases.unshift(item.char.name);
  }
}

/**
 * 一段没有明确冒号前缀时，如果正文里只提到某一位角色的任一别名，
 * 就把这段归到那位角色。若提到多位或一位都没，返回 null。
 */
export function inferCharacterByMention(
  body: string,
  pool: Array<{ char: Character; aliases: string[] }>
): Character | null {
  const hit: Character[] = [];
  for (const { char, aliases } of pool) {
    if (aliases.some((a) => body.includes(a))) hit.push(char);
  }
  if (hit.length === 1) return hit[0];
  return null;
}
