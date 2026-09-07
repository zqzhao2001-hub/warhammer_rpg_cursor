// ============================================================
// 把 AI 叙事按"**角色名**:" 切成段，每段归属一个角色
// ============================================================

import type { Character } from '../../types';
import { buildAliases, disambiguate, inferCharacterByMention } from './aliases';

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 切分规则：
 *   1. 按常见带冒号的角色标注 "**Name**:", "【Name】:", "Name：" 切段
 *   2. 每段被切出来后，先尝试用它前面的前缀 speaker 归属
 *   3. 无归属的段落再用正文中的别名提及推断
 *   4. 仍无归属的段落丢弃（宁可漏也不误伤）
 */
export function splitByCharacter(
  text: string,
  chars: Character[]
): Array<{ character: Character; body: string }> {
  if (chars.length === 0) return [];

  const pool = buildAliases(chars);
  disambiguate(pool);

  const aliasToChar = new Map<string, Character>();
  for (const { char, aliases } of pool) for (const a of aliases) aliasToChar.set(a, char);

  // 按长度降序排序，避免子串抢匹配
  const allAliases = Array.from(aliasToChar.keys()).sort((a, b) => b.length - a.length);
  if (allAliases.length === 0) return [];

  const aliasAlt = allAliases.map(escapeRegex).join('|');
  const splitter = new RegExp(
    `(?:\\*{1,2}|【|《)?(${aliasAlt})(?:\\*{1,2}|】|》)?\\s*[:：]`,
    'g'
  );

  const segments: Array<{ character: Character | null; body: string }> = [];
  let lastIdx = 0;
  let currentChar: Character | null = null;

  let m: RegExpExecArray | null;
  while ((m = splitter.exec(text)) !== null) {
    const body = text.slice(lastIdx, m.index);
    if (body.trim()) segments.push({ character: currentChar, body });
    currentChar = aliasToChar.get(m[1]) ?? null;
    lastIdx = splitter.lastIndex;
  }
  const tail = text.slice(lastIdx);
  if (tail.trim()) segments.push({ character: currentChar, body: tail });

  // 无归属段用提及推断补上
  for (const seg of segments) {
    if (seg.character) continue;
    const attributed = inferCharacterByMention(seg.body, pool);
    if (attributed) seg.character = attributed;
  }

  // 重要：不做"兜底全员归属"—— 宁可漏匹配也不能误伤他人
  return segments.filter((s): s is { character: Character; body: string } => !!s.character);
}
