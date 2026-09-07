// ============================================================
// 任务进度应用 + 叙事兜底解析
// ----------------------------------------------------------
// 设计要点：
//   - 每回合 AI 报上来的任务进度涨幅 > max × 5% 会被截断
//     （50~200 回合走完一局的节奏）
//   - 叙事里漏写 PARTY_STATE.mission 时，从文本里抓取关键字
// ============================================================

import type { MissionProgress } from '../../types';
import type { MissionPatch } from './types';
import { clamp, escapeRegex } from './helpers';

/** 单回合任务进度最大涨幅（百分比） */
const MISSION_GAIN_CAP_PCT = 5;

/**
 * 把 mission patch 应用到当前 missionProgress。
 * 若请求的 current 超过 5% 封顶，返回 clampedFrom 表明被截断了。
 */
export function applyMissionPatch(
  patch: MissionPatch,
  current: MissionProgress | undefined,
  setProgress: (mp: MissionProgress) => void,
  markCompleted: () => void
): { current: number; max: number; justCompleted: boolean; clampedFrom?: number } {
  const base: MissionProgress = current ?? { current: 0, max: 100, label: '任务进度' };
  const before = base.current;
  const next: MissionProgress = {
    label: patch.label ?? base.label,
    labelEn: patch.labelEn ?? base.labelEn,
    max: typeof patch.max === 'number' ? Math.max(1, Math.round(patch.max)) : base.max,
    current: base.current,
    victoryLine: patch.victoryLine ?? base.victoryLine,
  };

  let clampedFrom: number | undefined;
  if (typeof patch.current === 'number') {
    const requested = clamp(Math.round(patch.current), 0, next.max);
    // 只对上涨做封顶；扣分不限制
    const cap = Math.max(1, Math.round((next.max * MISSION_GAIN_CAP_PCT) / 100));
    if (requested > before + cap) {
      clampedFrom = requested;
      next.current = before + cap;
    } else if (requested < 0) {
      next.current = 0;
    } else {
      next.current = requested;
    }
  }

  const justCompleted =
    (patch.completed === true && before < next.max && next.current >= next.max) ||
    (before < next.max && next.current >= next.max);

  if (justCompleted) {
    next.current = next.max;
    markCompleted();
  }

  setProgress(next);
  return { current: next.current, max: next.max, justCompleted, clampedFrom };
}

/**
 * AI 没在 PARTY_STATE.mission 里回写进度时，从叙事文本里抓。
 * 支持的写法：
 *   "探索值 +15"
 *   "**任务进度** +25"
 *   "当前探索值: 40/100"
 *   "调查强度推进到 30%"
 *   "营救进度: 60"
 */
export function parseMissionProgressFromNarrative(
  text: string,
  current: MissionProgress | undefined
): MissionPatch | null {
  if (!text || !current) return null;

  const labels = [
    current.label,
    '探索值',
    '调查强度',
    '调查度',
    '歼灭进度',
    '净化进度',
    '撑过时间',
    '营救进度',
    '刺杀准备',
    '赃物到手',
    '政治筹码',
    '任务进度',
    '主线进度',
  ]
    .filter((s): s is string => typeof s === 'string' && s.length > 0)
    .map((s) => s.replace(/[*_`]/g, ''));

  const labelGroup = Array.from(new Set(labels)).map(escapeRegex).join('|');
  if (!labelGroup) return null;

  const stripped = text.replace(/[*_`]/g, '');

  // 1) "label: 40/100" 或 "label 40/100"
  const reAbsolute = new RegExp(
    `(?:${labelGroup})[^\\d+%/-]{0,8}(\\d{1,4})\\s*/\\s*(\\d{1,4})`,
    'i'
  );
  const m1 = stripped.match(reAbsolute);
  if (m1) {
    const cur = parseInt(m1[1], 10);
    const max = parseInt(m1[2], 10);
    if (Number.isFinite(cur) && Number.isFinite(max) && max > 0) {
      return { current: cur, max };
    }
  }

  // 2) "label +15" / "label 推进 15" / "label 增加 15"
  const rePlus = new RegExp(
    `(?:${labelGroup})[^\\d+%-]{0,8}(?:\\+|加|增加|提升|推进|上涨|进展)\\s*(\\d{1,3})`,
    'i'
  );
  const m2 = stripped.match(rePlus);
  if (m2) {
    const delta = parseInt(m2[1], 10);
    if (Number.isFinite(delta) && delta > 0) {
      return { current: current.current + delta };
    }
  }

  // 3) "label X%"
  const rePct = new RegExp(`(?:${labelGroup})[^\\d%]{0,8}(\\d{1,3})\\s*%`, 'i');
  const m3 = stripped.match(rePct);
  if (m3) {
    const pct = parseInt(m3[1], 10);
    if (Number.isFinite(pct)) {
      return { current: Math.round((pct / 100) * current.max) };
    }
  }

  return null;
}
