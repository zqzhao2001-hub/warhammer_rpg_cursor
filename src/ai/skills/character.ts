// ============================================================
// 角色属性修改：wounds / corruption / insanity / AP / rage /
// faith / command / infamy / influence / requisition / fate
// ----------------------------------------------------------
// 抽象：大多数 update_* 都是「拿当前值 → clamp(0..max) → 写回 +
// 记日志」。用 makeSimpleDelta 工厂去重。特殊的（腐蚀触发变异、
// 理智触发失常、血量触发音效）单独写。
// ============================================================

import type { SkillTool, SkillContext, ToolResult } from './types';
import { findChar } from './types';
import type { Character, Characteristics } from '../../types';
import { CHARACTERISTIC_NAMES } from '../../types';
import {
  CHARACTERISTIC_MAX,
  CHARACTERISTIC_MIN,
  rollMutation,
  rollMentalDisorder,
} from '../../systems/dice';

type StatPath = {
  /** 日志 icon */
  icon: string;
  /** 日志人类名 */
  label: string;
  /** 读取当前值；undefined 时由 defaultValue 补 */
  read: (c: Character) => number;
  /** 写回值（已 clamp） */
  write: (c: Character, v: number) => void;
  defaultValue?: number;
  min?: number;
  max?: number;
};

function makeSimpleDelta(
  name: string,
  description: string,
  category: SkillTool['category'],
  path: StatPath
): SkillTool {
  return {
    name,
    description,
    category,
    parameters: {
      type: 'object',
      properties: {
        character_id: { type: 'string' },
        delta: { type: 'number' },
        reason: { type: 'string' },
      },
      required: ['character_id', 'delta'],
    },
    execute: (args, ctx): ToolResult => {
      const char = findChar(ctx, String(args.character_id));
      if (!char) return { ok: false, error: 'character not found' };
      const delta = Number(args.delta);
      const before = path.read(char) ?? path.defaultValue ?? 0;
      const min = path.min ?? 0;
      const max = path.max ?? 100;
      const after = Math.max(min, Math.min(max, before + delta));
      ctx.updateCharacter(char.id, (c) => path.write(c, after));
      ctx.pushLog(
        `${path.icon} ${char.name} ${path.label} ${before} → ${after}${
          args.reason ? ` · ${args.reason}` : ''
        }`,
        'system_event'
      );
      return { ok: true, data: { before, after } };
    },
  };
}

// ---- 特殊：腐蚀（可能触发变异） ----
const update_corruption: SkillTool = {
  name: 'update_corruption',
  description: '修改角色腐蚀度。超过某阈值自动触发变异检定。',
  category: 'character',
  parameters: {
    type: 'object',
    properties: {
      character_id: { type: 'string' },
      delta: { type: 'number', description: '增减值（可为负）' },
      reason: { type: 'string' },
    },
    required: ['character_id', 'delta'],
  },
  execute: (args, ctx) => {
    const char = findChar(ctx, String(args.character_id));
    if (!char) return { ok: false, error: 'character not found' };
    const delta = Number(args.delta);
    const before = char.corruption;
    ctx.updateCharacter(char.id, (c) => {
      c.corruption = Math.max(0, Math.min(100, c.corruption + delta));
    });
    const after = Math.max(0, Math.min(100, before + delta));
    const crossedTen = Math.floor(after / 10) > Math.floor(before / 10);
    let mutationResult;
    if (crossedTen && after > before) {
      const mut = rollMutation(after >= 60 ? 'major' : 'minor');
      mutationResult = mut;
      ctx.updateCharacter(char.id, (c) => {
        c.mutations.push({
          id: `mut_${Date.now()}`,
          name: mut.name,
          severity: mut.severity,
          description: mut.effect,
          effect: mut.effect,
        });
      });
      ctx.uiEffects.visualEffect('warp_distortion');
    }
    ctx.pushLog(
      `💀 ${char.name} 腐蚀度 ${before} → ${after}${args.reason ? ` (${args.reason})` : ''}${
        mutationResult ? ` · 变异：${mutationResult.name}` : ''
      }`,
      'system_event'
    );
    return {
      ok: true,
      data: { before, after, mutation: mutationResult } as unknown as Record<string, unknown>,
    };
  },
};

// ---- 特殊：理智（可能触发精神失常） ----
const update_insanity: SkillTool = {
  name: 'update_insanity',
  description: '修改角色理智值（精神失常）。',
  category: 'character',
  parameters: {
    type: 'object',
    properties: {
      character_id: { type: 'string' },
      delta: { type: 'number' },
      reason: { type: 'string' },
    },
    required: ['character_id', 'delta'],
  },
  execute: (args, ctx) => {
    const char = findChar(ctx, String(args.character_id));
    if (!char) return { ok: false, error: 'character not found' };
    const delta = Number(args.delta);
    const before = char.insanity;
    ctx.updateCharacter(char.id, (c) => {
      c.insanity = Math.max(0, Math.min(100, c.insanity + delta));
    });
    const after = Math.max(0, Math.min(100, before + delta));
    const crossedTen = Math.floor(after / 10) > Math.floor(before / 10);
    let disorder;
    if (crossedTen && after > before) {
      disorder = rollMentalDisorder();
      ctx.updateCharacter(char.id, (c) => {
        c.disorders.push({
          id: `dis_${Date.now()}`,
          name: disorder!.name,
          type: 'trauma',
          description: disorder!.desc,
        });
      });
    }
    ctx.pushLog(
      `🧠 ${char.name} 理智 ${before} → ${after}${disorder ? ` · 新失常：${disorder.name}` : ''}`,
      'system_event'
    );
    return {
      ok: true,
      data: { before, after, disorder } as unknown as Record<string, unknown>,
    };
  },
};

// ---- 特殊：血量（支持 location、音效） ----
const update_wounds: SkillTool = {
  name: 'update_wounds',
  description: '修改角色血量。降至 0 可能死亡。',
  category: 'character',
  parameters: {
    type: 'object',
    properties: {
      character_id: { type: 'string' },
      delta: { type: 'number' },
      location: { type: 'string', enum: ['head', 'arm', 'body', 'leg'] },
      reason: { type: 'string' },
    },
    required: ['character_id', 'delta'],
  },
  execute: (args, ctx) => {
    const char = findChar(ctx, String(args.character_id));
    if (!char) return { ok: false, error: 'character not found' };
    const delta = Number(args.delta);
    const before = char.wounds.current;
    ctx.updateCharacter(char.id, (c) => {
      c.wounds.current = Math.max(0, Math.min(c.wounds.max, c.wounds.current + delta));
    });
    const after = Math.max(0, Math.min(char.wounds.max, before + delta));
    if (delta < 0) {
      ctx.uiEffects.shakeScreen(Math.min(1, Math.abs(delta) / 10));
      ctx.uiEffects.visualEffect('blood_splatter');
    }
    ctx.pushLog(
      `❤️ ${char.name} 血量 ${before} → ${after}${args.location ? `（${args.location}）` : ''}${
        args.reason ? ` · ${args.reason}` : ''
      }${after === 0 ? ' · 【重伤昏迷 / 濒死】' : ''}`,
      'system_event'
    );
    return { ok: true, data: { before, after, dead: after === 0 } };
  },
};

// ---- 特殊：行动点（需要默认初始化 actionPoints 对象） ----
const update_action_points: SkillTool = {
  name: 'update_action_points',
  description: '修改角色行动点（AP）。耗尽则本轮无法再行动。',
  category: 'character',
  parameters: {
    type: 'object',
    properties: {
      character_id: { type: 'string' },
      delta: { type: 'number' },
      reason: { type: 'string' },
    },
    required: ['character_id', 'delta'],
  },
  execute: (args, ctx) => {
    const char = findChar(ctx, String(args.character_id));
    if (!char) return { ok: false, error: 'character not found' };
    const delta = Number(args.delta);
    const cur = char.actionPoints?.current ?? 3;
    const max = char.actionPoints?.max ?? 3;
    const after = Math.max(0, Math.min(max, cur + delta));
    ctx.updateCharacter(char.id, (c) => {
      if (!c.actionPoints) c.actionPoints = { current: after, max };
      else c.actionPoints.current = after;
    });
    ctx.pushLog(
      `⚡ ${char.name} 行动点 ${cur} → ${after}${args.reason ? ` · ${args.reason}` : ''}`,
      'system_event'
    );
    return { ok: true, data: { before: cur, after } };
  },
};

// ---- 特殊：燃烧命运点 ----
const burn_fate_point: SkillTool = {
  name: 'burn_fate_point',
  description: '消耗一点命运点以避免死亡或改变结局（Burn Fate = 永久消耗）',
  category: 'character',
  parameters: {
    type: 'object',
    properties: {
      character_id: { type: 'string' },
      permanent: { type: 'boolean' },
      reason: { type: 'string' },
    },
    required: ['character_id'],
  },
  execute: (args, ctx) => {
    const char = findChar(ctx, String(args.character_id));
    if (!char) return { ok: false, error: 'character not found' };
    if (char.fatePoints.current <= 0) return { ok: false, error: 'no fate points remaining' };
    const permanent = !!args.permanent;
    ctx.updateCharacter(char.id, (c) => {
      c.fatePoints.current -= 1;
      if (permanent) c.fatePoints.max -= 1;
    });
    ctx.pushLog(
      `✨ ${char.name} 消耗命运点${permanent ? '（永久燃烧）' : ''} · ${args.reason ?? '命运使然'}`,
      'system_event'
    );
    return { ok: true, data: { remaining: char.fatePoints.current - 1 } };
  },
};

// ---- 通用的简单 delta 工具 ----
const update_rage = makeSimpleDelta(
  'update_rage',
  '修改角色怒气/血怒/WAAAGH!/英勇心火值（视阵营而定）',
  'character',
  {
    icon: '🔥',
    label: '怒气',
    read: (c) => c.rage ?? 0,
    write: (c, v) => {
      c.rage = v;
    },
  }
);

const update_psychic_charge = makeSimpleDelta(
  'update_psychic_charge',
  '修改灵能充能。过载可能触发亚空间危险。',
  'psychic',
  {
    icon: 'ψ',
    label: '灵能充能',
    read: (c) => c.psychicCharge ?? 0,
    write: (c, v) => {
      c.psychicCharge = v;
    },
  }
);

const update_faith = makeSimpleDelta(
  'update_faith',
  '修改角色信仰值（牧师/修女）。高信仰可触发圣光显化。',
  'character',
  {
    icon: '✝',
    label: '信仰',
    read: (c) => c.faith ?? 50,
    write: (c, v) => {
      c.faith = v;
    },
  }
);

const update_command = makeSimpleDelta(
  'update_command',
  '修改角色指挥点（指挥型角色）。',
  'character',
  {
    icon: '☉',
    label: '指挥点',
    read: (c) => c.command ?? 50,
    write: (c, v) => {
      c.command = v;
    },
  }
);

const update_infamy = makeSimpleDelta(
  'update_infamy',
  '修改混沌追随者的恶名值。',
  'character',
  {
    icon: '✗',
    label: '恶名',
    read: (c) => c.infamy,
    write: (c, v) => {
      c.infamy = v;
    },
  }
);

const update_influence = makeSimpleDelta(
  'update_influence',
  '修改帝国影响力（帝国角色可用）',
  'character',
  {
    icon: '✦',
    label: '影响力',
    read: (c) => c.influence,
    write: (c, v) => {
      c.influence = v;
    },
  }
);

const update_requisition = makeSimpleDelta(
  'update_requisition',
  '修改军需征调额度',
  'character',
  {
    icon: '☗',
    label: '军需',
    read: (c) => c.requisition,
    write: (c, v) => {
      c.requisition = v;
    },
  }
);

// ---- 特殊：九大骰值 (Characteristics) ----
// 直接写入 character.characteristics[key]，clamp 1-200。
// 和其它 update_* 不同的是：
//   - max 是 CHARACTERISTIC_MAX (200) 而非 100
//   - 每轮 delta 建议 ±1..±10（中位数 3），单点 delta 过大也会被 clamp
//   - 任何变动都会刷新 skillCheck 的目标值，直接影响后续骰检
const update_characteristic: SkillTool = {
  name: 'update_characteristic',
  description:
    '修改角色 9 项骰值之一（DH2e: ws/bs/s/t/ag/int/per/wp/fel）。' +
    '单次 delta 建议 1-10（中位数 3），特殊剧情突破最多 ±10。' +
    'clamp 在 [1, 200]。骰值越高 skill_check 越容易通过。',
  category: 'character',
  parameters: {
    type: 'object',
    properties: {
      character_id: { type: 'string' },
      characteristic: {
        type: 'string',
        enum: ['ws', 'bs', 's', 't', 'ag', 'int', 'per', 'wp', 'fel'],
        description:
          'ws=武器技能 · bs=弹道技能 · s=力量 · t=韧性 · ag=敏捷 · ' +
          'int=智力 · per=感知 · wp=意志 · fel=魅力',
      },
      delta: {
        type: 'number',
        description: '增减值，正负均可，单次幅度控制在 ±10 以内',
      },
      reason: { type: 'string', description: '成长 / 衰退原因（会记入日志）' },
    },
    required: ['character_id', 'characteristic', 'delta'],
  },
  execute: (args, ctx): ToolResult => {
    const char = findChar(ctx, String(args.character_id));
    if (!char) return { ok: false, error: 'character not found' };
    const key = String(args.characteristic) as keyof Characteristics;
    if (!(key in char.characteristics)) return { ok: false, error: 'invalid characteristic' };
    const rawDelta = Number(args.delta);
    // 额外保险：把越界 delta 夹到 ±10，防止 AI 一次跳 +50 把游戏搞崩
    const delta = Math.max(-10, Math.min(10, Math.round(rawDelta)));
    const before = char.characteristics[key];
    const after = Math.max(CHARACTERISTIC_MIN, Math.min(CHARACTERISTIC_MAX, before + delta));
    if (after === before) {
      return { ok: true, data: { before, after, unchanged: true } };
    }
    ctx.updateCharacter(char.id, (c) => {
      c.characteristics[key] = after;
    });
    const meta = CHARACTERISTIC_NAMES[key];
    const arrow = after > before ? '↑' : '↓';
    ctx.pushLog(
      `🎯 ${char.name} ${meta.zh}(${key.toUpperCase()}) ${before} ${arrow} ${after}${
        args.reason ? ` · ${args.reason}` : ''
      }`,
      'system_event'
    );
    return { ok: true, data: { before, after, characteristic: key } };
  },
};

export const CHARACTER_SKILLS: SkillTool[] = [
  update_corruption,
  update_insanity,
  update_wounds,
  update_action_points,
  update_rage,
  update_psychic_charge,
  update_faith,
  update_command,
  update_infamy,
  update_influence,
  update_requisition,
  update_characteristic,
  burn_fate_point,
];

// suppress unused var warning in some TS configs (SkillContext kept for typing only)
export type { SkillContext };
