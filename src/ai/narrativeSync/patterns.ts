// ============================================================
// 从叙事文字中抽取数值变化的正则规则集合
// ----------------------------------------------------------
// 每条规则只负责一个 stat，不同写法可以多条并列。
// 同一角色同一 stat 只采用第一个命中的 patch（在 index.ts 里去重）。
// ============================================================

import type { PatternRule } from './types';

export const PATTERNS: PatternRule[] = [
  // ── WOUNDS ──
  {
    name: '剩余 N/M 血量',
    stat: 'wounds',
    match: (t) => {
      // "剩余 9/10" / "(剩余 9/10)" / "9/10 血量" / "血量 9/10"
      const m =
        t.match(/(?:剩余|余下|还剩|现在|当前)[^0-9\n]{0,6}(\d+)\s*\/\s*(\d+)(?![.\d])/) ||
        t.match(/血量\s*[:：]?\s*(\d+)\s*\/\s*(\d+)(?![.\d])/) ||
        t.match(/hp\s*[:：]?\s*(\d+)\s*\/\s*(\d+)/i);
      if (m) return { stat: 'wounds', value: parseInt(m[1], 10), mode: 'set' };
      return null;
    },
  },
  {
    name: '血量 X → Y',
    stat: 'wounds',
    match: (t) => {
      const m = t.match(/血量\s*\d+\s*(?:→|->|至|变为|到)\s*(\d+)/);
      if (m) return { stat: 'wounds', value: parseInt(m[1], 10), mode: 'set' };
      return null;
    },
  },
  {
    name: '损失/受到 N 点血量/伤害',
    stat: 'wounds',
    match: (t) => {
      const m =
        t.match(/(?:损失|失去|扣除|扣掉|丢失)\s*(\d+)\s*(?:点)?\s*(?:血量|生命|HP)/i) ||
        t.match(/(?:受到|承受|吃了?)\s*(\d+)\s*(?:点)?\s*(?:伤害|创伤|重创)/) ||
        t.match(/(?:-|－|−)\s*(\d+)\s*(?:点)?\s*血量/);
      if (m) return { stat: 'wounds', value: -Math.abs(parseInt(m[1], 10)), mode: 'delta' };
      return null;
    },
  },
  {
    name: '恢复 N 点血量',
    stat: 'wounds',
    match: (t) => {
      const m =
        t.match(/(?:恢复|回复|治愈|修复)\s*(\d+)\s*(?:点)?\s*(?:血量|生命|HP)/i) ||
        t.match(/血量\s*\+\s*(\d+)/);
      if (m) return { stat: 'wounds', value: Math.abs(parseInt(m[1], 10)), mode: 'delta' };
      return null;
    },
  },

  // ── CORRUPTION ──
  {
    name: '腐蚀 +/-',
    stat: 'corruption',
    match: (t) => {
      const m =
        t.match(/腐蚀(?:度)?\s*(?:\+|加上?|增加|提升|上升)\s*(\d+)/) ||
        t.match(/腐蚀(?:度)?\s*[:：]?\s*\+(\d+)/) ||
        t.match(/染上\s*(\d+)\s*点?\s*腐蚀/);
      if (m) return { stat: 'corruption', value: Math.abs(parseInt(m[1], 10)), mode: 'delta' };
      const n =
        t.match(/腐蚀(?:度)?\s*(?:-|减去?|下降|降低)\s*(\d+)/) ||
        t.match(/腐蚀(?:度)?\s*[:：]?\s*-(\d+)/);
      if (n) return { stat: 'corruption', value: -Math.abs(parseInt(n[1], 10)), mode: 'delta' };
      return null;
    },
  },
  {
    name: '腐蚀 X → Y',
    stat: 'corruption',
    match: (t) => {
      const m = t.match(/腐蚀(?:度)?\s*\d+\s*(?:→|->|至|变为|到)\s*(\d+)/);
      if (m) return { stat: 'corruption', value: parseInt(m[1], 10), mode: 'set' };
      return null;
    },
  },

  // ── INSANITY ──
  {
    name: '理智/SAN -N / 疯狂 +N',
    stat: 'insanity',
    match: (t) => {
      // 理智下降 => insanity +
      const down =
        t.match(/理智(?:值)?\s*(?:-|减去?|下降|降低|削弱)\s*(\d+)/) ||
        t.match(/SAN\s*[-−]\s*(\d+)/i);
      if (down) return { stat: 'insanity', value: Math.abs(parseInt(down[1], 10)), mode: 'delta' };
      // 理智恢复 => insanity -
      const up = t.match(/理智(?:值)?\s*(?:\+|加上?|恢复|回复|提升|上升)\s*(\d+)/);
      if (up) return { stat: 'insanity', value: -Math.abs(parseInt(up[1], 10)), mode: 'delta' };
      // 疯狂/失常 +
      const mad = t.match(
        /(?:疯狂|失常|精神失常|精神污染|insanity)\s*(?:\+|加上?|增加)\s*(\d+)/i
      );
      if (mad) return { stat: 'insanity', value: Math.abs(parseInt(mad[1], 10)), mode: 'delta' };
      return null;
    },
  },

  // ── RAGE ──
  {
    name: '怒气/血怒 +/-',
    stat: 'rage',
    match: (t) => {
      const up = t.match(
        /(?:怒气|血怒|WAAAGH!?|英勇心火)\s*(?:值)?\s*(?:\+|加上?|增加|提升|上升|燃起)\s*(\d+)/i
      );
      if (up) return { stat: 'rage', value: Math.abs(parseInt(up[1], 10)), mode: 'delta' };
      const down = t.match(
        /(?:怒气|血怒|WAAAGH!?|英勇心火)\s*(?:值)?\s*(?:-|减去?|下降|降低|平复)\s*(\d+)/i
      );
      if (down) return { stat: 'rage', value: -Math.abs(parseInt(down[1], 10)), mode: 'delta' };
      return null;
    },
  },

  // ── PSYCHIC CHARGE ──
  {
    name: '灵能充能 +/-',
    stat: 'psychic',
    match: (t) => {
      const up = t.match(
        /(?:灵能|灵能充能|灵能值|灵能力量|灵力)\s*(?:\+|加上?|增加|充能|提升|上升)\s*(\d+)/
      );
      if (up) return { stat: 'psychic', value: Math.abs(parseInt(up[1], 10)), mode: 'delta' };
      const down = t.match(
        /(?:灵能|灵能充能|灵能值|灵能力量|灵力)\s*(?:-|减去?|消耗|下降|降低)\s*(\d+)/
      );
      if (down) return { stat: 'psychic', value: -Math.abs(parseInt(down[1], 10)), mode: 'delta' };
      return null;
    },
  },

  // ── FATE ──
  {
    name: '命运点 +/-',
    stat: 'fate',
    match: (t) => {
      const down =
        t.match(/(?:消耗|燃烧|花费|用掉)\s*(\d+)\s*点?\s*命运/) ||
        t.match(/命运点\s*(?:-|减去?|下降)\s*(\d+)/);
      if (down) return { stat: 'fate', value: -Math.abs(parseInt(down[1], 10)), mode: 'delta' };
      const up =
        t.match(/命运点\s*(?:\+|加上?|增加|获得)\s*(\d+)/) ||
        t.match(/获得\s*(\d+)\s*点?\s*命运/);
      if (up) return { stat: 'fate', value: Math.abs(parseInt(up[1], 10)), mode: 'delta' };
      return null;
    },
  },

  // ── ACTION POINTS ──
  {
    name: '行动点 +/-',
    stat: 'actionPoints',
    match: (t) => {
      const down =
        t.match(/(?:消耗|花费|用掉)\s*(\d+)\s*点?\s*行动/) ||
        t.match(/行动点\s*(?:-|减去?)\s*(\d+)/);
      if (down) return { stat: 'actionPoints', value: -Math.abs(parseInt(down[1], 10)), mode: 'delta' };
      const m = t.match(/行动点\s*[:：]?\s*(\d+)\s*\/\s*(\d+)/);
      if (m) return { stat: 'actionPoints', value: parseInt(m[1], 10), mode: 'set' };
      return null;
    },
  },
];
