// ============================================================
// 从 AI 回复文本中抽取 PARTY_STATE JSON 块
// ----------------------------------------------------------
// 兼容多种写法（按优先级）：
//   ① 显式 <<<PARTY_STATE>>> ... <<<END_PARTY_STATE>>> 标记
//   ② ```json 围栏中包含 "party" / "state" / "characters" / "mission" 关键字
//   ③ 回复里裸露的平衡括号 JSON（对象或数组）
// 抽到后同时返回剥离这块后的 cleaned 文本，UI 用于显示。
// ============================================================

import {
  PARTY_STATE_BEGIN,
  PARTY_STATE_END,
  type MissionPatch,
  type PartyStateEntry,
} from './types';

type Parsed = {
  state: PartyStateEntry[] | null;
  mission: MissionPatch | null;
  cleaned: string;
};

export function extractPartyState(text: string): Parsed {
  if (!text) return { state: null, mission: null, cleaned: text };

  const markerResult = tryMarker(text);
  if (markerResult.state || markerResult.mission) {
    return { ...markerResult, cleaned: sanitizeNarrative(markerResult.cleaned) };
  }

  const fenceResult = tryFence(text);
  if (fenceResult.state || fenceResult.mission) {
    return { ...fenceResult, cleaned: sanitizeNarrative(fenceResult.cleaned) };
  }

  const nakedResult = tryNakedJson(text);
  if (nakedResult.state || nakedResult.mission) {
    return { ...nakedResult, cleaned: sanitizeNarrative(nakedResult.cleaned) };
  }

  // 即使三条路径都没抽到有效 state，也要把任何疑似 JSON/同步块/代码围栏
  // 从叙事文本里擦掉——宁可丢同步，也不让用户看到原始 JSON。
  return { state: null, mission: null, cleaned: sanitizeNarrative(text) };
}

/**
 * 把一段 AI 回复里所有"不该被用户看到"的技术性块都擦掉。
 * 用于 extractPartyState 的最终兜底，保证存进场景日志的 cleaned
 * 不会出现 `<<<PARTY_STATE>>>` 标记、```json 围栏或裸露的同步 JSON。
 *
 * 规则：
 *   ① 移除 `<<<PARTY_STATE>>>...(<<<END_PARTY_STATE>>>)` 区间（END 可选）
 *   ② 移除 ```...``` 代码围栏（叙事正文不应含代码块）
 *   ③ 移除裸 JSON 对象/数组：开头是 `{` 或 `[` 且靠前 60 字符内含
 *      "party"/"state"/"mission"/"characters"/"id"/"name" 关键字
 */
export function sanitizeNarrative(text: string): string {
  if (!text) return text;
  let out = text;

  // ① 显式标记区间（支持无 END 情况）
  const mBegin = out.indexOf(PARTY_STATE_BEGIN);
  if (mBegin !== -1) {
    const mEnd = out.indexOf(PARTY_STATE_END, mBegin + PARTY_STATE_BEGIN.length);
    if (mEnd !== -1) {
      out = out.slice(0, mBegin) + out.slice(mEnd + PARTY_STATE_END.length);
    } else {
      out = out.slice(0, mBegin);
    }
  }

  // ② 所有代码围栏（```xxx ... ```），包含未闭合的情况
  out = out.replace(/```[\s\S]*?```/g, '');
  // 未闭合围栏：从 ``` 开始到末尾全砍
  const unclosedFence = out.indexOf('```');
  if (unclosedFence !== -1) out = out.slice(0, unclosedFence);

  // ③ 裸 JSON 对象/数组。用 extractBalanced 找到所有平衡块，
  // 凡是前 80 字符内含同步关键字的都删掉。
  const balancedObjs: Array<{ start: number; end: number; body: string }> = [];
  extractBalanced(out, '{', '}', balancedObjs);
  extractBalanced(out, '[', ']', balancedObjs);
  // 按位置倒序删除，避免影响后续索引
  balancedObjs.sort((a, b) => b.start - a.start);
  for (const b of balancedObjs) {
    const head = b.body.slice(0, 80);
    if (/"(?:party|state|mission|characters|id|name|wounds|characteristics|inventory|customStats)"/.test(head)) {
      out = out.slice(0, b.start) + out.slice(b.end + 1);
    }
  }

  // ④ 处理断尾的裸 JSON（流式断在中途，没配对到 `}`）：
  // 若剩余文本里有 `\n{` 或 `\n[` 后接同步关键字，但找不到对应闭合括号，
  // 直接从该 `{`/`[` 砍到末尾。
  const tailObj = /(?:^|\n)\s*[{\[]\s*\n?\s*"(?:party|state|mission|characters|id|name)"/m.exec(out);
  if (tailObj && typeof tailObj.index === 'number') {
    const braceIdx = Math.min(
      out.indexOf('{', tailObj.index) === -1 ? Infinity : out.indexOf('{', tailObj.index),
      out.indexOf('[', tailObj.index) === -1 ? Infinity : out.indexOf('[', tailObj.index)
    );
    if (Number.isFinite(braceIdx)) out = out.slice(0, braceIdx);
  }

  return out.trim();
}

/**
 * 流式渲染时截掉 PARTY_STATE 块（还没写完也要先遮住开头）。
 *
 * AI 有时会忘记包 `<<<PARTY_STATE>>>` 标记，直接吐 ```json 围栏或裸 JSON。
 * 为了避免用户看到一大段原始 JSON，凡是疑似"同步块/代码块开头"的结构
 * 都从该位置起截断——真实叙事部分应当是纯自然语言，不应含代码块或花括号大段。
 *
 * 检测下列任一起始标记，取最早出现的位置：
 *   ① `<<<PARTY_STATE>>>`                  ——官方同步标记
 *   ② ` ``` `                              ——任何代码围栏（```json / ``` / ```ts）
 *   ③ 裸 JSON 对象：`\n{` 后紧邻 "party|state|mission|characters|id|name"
 *   ④ 裸 JSON 数组 `[\n  {` + 同上关键字
 */
export function stripPartyStateForStreaming(buffer: string): string {
  if (!buffer) return buffer;
  const candidates: number[] = [];

  const markerIdx = buffer.indexOf(PARTY_STATE_BEGIN);
  if (markerIdx !== -1) candidates.push(markerIdx);

  const fenceIdx = buffer.indexOf('```');
  if (fenceIdx !== -1) candidates.push(fenceIdx);

  // 裸 JSON 对象/数组：找首个符合 "大 JSON 起始" 模式的位置。
  // 关键字 party|state|mission|characters + id|name 组合，
  // 避免误杀叙事里偶尔出现的 `{ word }` 小片段。
  const nakedObj = /(?:^|\n)\s*\{\s*\n?\s*"(?:party|state|mission|characters|id|name)"/m.exec(
    buffer
  );
  if (nakedObj && typeof nakedObj.index === 'number') {
    // index 指向匹配的换行或起始；把它向右推到真正的 `{` 之前
    const braceIdx = buffer.indexOf('{', nakedObj.index);
    if (braceIdx !== -1) candidates.push(braceIdx);
  }

  const nakedArr = /(?:^|\n)\s*\[\s*\n?\s*\{\s*\n?\s*"(?:party|state|mission|characters|id|name)"/m.exec(
    buffer
  );
  if (nakedArr && typeof nakedArr.index === 'number') {
    const bracketIdx = buffer.indexOf('[', nakedArr.index);
    if (bracketIdx !== -1) candidates.push(bracketIdx);
  }

  if (candidates.length === 0) return buffer;
  const cut = Math.min(...candidates);
  return buffer.slice(0, cut);
}

// ─────────────────────────── internals ───────────────────────────

function tryMarker(text: string): Parsed {
  const beginIdx = text.indexOf(PARTY_STATE_BEGIN);
  if (beginIdx === -1) return { state: null, mission: null, cleaned: text };
  const afterBegin = beginIdx + PARTY_STATE_BEGIN.length;
  const endIdx = text.indexOf(PARTY_STATE_END, afterBegin);
  const rawBlock = endIdx === -1 ? text.slice(afterBegin) : text.slice(afterBegin, endIdx);
  // cleaned 永远剥掉标记区间——哪怕解析失败，也不能让 marker+JSON 进入叙事。
  const cleaned = (
    text.slice(0, beginIdx) +
    (endIdx === -1 ? '' : text.slice(endIdx + PARTY_STATE_END.length))
  ).trim();
  const body = stripFence(rawBlock);
  const parsed = safeParseParsed(body);
  return { ...parsed, cleaned };
}

function tryFence(text: string): Parsed {
  const re = /```(?:json)?\s*([\s\S]*?)```/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const body = m[1].trim();
    if (!/\b(party|state|characters|mission)\b/i.test(body) && !body.trim().startsWith('['))
      continue;
    const parsed = safeParseParsed(body);
    if (parsed.state || parsed.mission) {
      const cleaned = (text.slice(0, m.index) + text.slice(m.index + m[0].length)).trim();
      return { ...parsed, cleaned };
    }
  }
  return { state: null, mission: null, cleaned: text };
}

function tryNakedJson(text: string): Parsed {
  const candidates: Array<{ start: number; end: number; body: string }> = [];
  extractBalanced(text, '{', '}', candidates);
  extractBalanced(text, '[', ']', candidates);
  // 优先尝试更大的块（通常是完整的 party 对象）
  candidates.sort((a, b) => b.body.length - a.body.length);
  for (const c of candidates) {
    const parsed = safeParseParsed(c.body);
    if (parsed.state || parsed.mission) {
      const cleaned = (text.slice(0, c.start) + text.slice(c.end + 1)).trim();
      return { ...parsed, cleaned };
    }
  }
  return { state: null, mission: null, cleaned: text };
}

/** 扫描出所有成对的平衡 {} 或 [] 子串 */
function extractBalanced(
  text: string,
  open: string,
  close: string,
  out: Array<{ start: number; end: number; body: string }>
) {
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== open) continue;
    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let j = i; j < text.length; j++) {
      const ch = text[j];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') {
        inStr = true;
        continue;
      }
      if (ch === open) depth++;
      else if (ch === close) {
        depth--;
        if (depth === 0) {
          out.push({ start: i, end: j, body: text.slice(i, j + 1) });
          break;
        }
      }
    }
  }
}

function stripFence(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
}

/** 智能引号 / 全角引号 → ASCII 双引号，容忍 AI 偶尔吐 "foo" 这种非法 JSON。 */
function normalizeQuotes(body: string): string {
  return body
    .replace(/[\u201C\u201D\u201E\u201F\u2033\u2036]/g, '"') // 各种弯引号
    .replace(/[\u2018\u2019\u201A\u201B\u2032\u2035]/g, "'"); // 单引号变体
}

function safeParseParsed(body: string): {
  state: PartyStateEntry[] | null;
  mission: MissionPatch | null;
} {
  if (!body) return { state: null, mission: null };
  try {
    const parsed = JSON.parse(normalizeQuotes(body));
    // 数组 = 直接就是 party 列表
    if (Array.isArray(parsed)) {
      const ok = parsed.some(
        (e) => e && (typeof e.id === 'string' || typeof e.name === 'string')
      );
      return { state: ok ? parsed : null, mission: null };
    }
    const list: PartyStateEntry[] | undefined =
      parsed.party ?? parsed.state ?? parsed.characters;
    const validList =
      Array.isArray(list) &&
      list.length > 0 &&
      list.some((e) => e && (typeof e.id === 'string' || typeof e.name === 'string'))
        ? list
        : null;
    const mission: MissionPatch | null =
      parsed.mission && typeof parsed.mission === 'object' ? parsed.mission : null;
    return { state: validList, mission };
  } catch {
    return { state: null, mission: null };
  }
}
