// ============================================================
// 灵能相关：perils_of_warp / roll_mutation
// ============================================================

import type { SkillTool } from './types';
import { findChar } from './types';
import { rollPerilOfWarp, rollMutation } from '../../systems/dice';

const perils_of_warp: SkillTool = {
  name: 'perils_of_warp',
  description: '灵能者施法失败或双 9，触发亚空间危险表（D100）',
  category: 'psychic',
  parameters: {
    type: 'object',
    properties: {
      psyker_id: { type: 'string' },
      modifier: { type: 'number' },
    },
    required: ['psyker_id'],
  },
  execute: (args, ctx) => {
    const char = findChar(ctx, String(args.psyker_id));
    const peril = rollPerilOfWarp(Number(args.modifier ?? 0));
    ctx.pushLog(
      `🌀 亚空间危险 · ${char?.name ?? '灵能者'}：${peril.name}\n   ${peril.effect}`,
      'system_event'
    );
    ctx.uiEffects.visualEffect('warp_distortion');
    ctx.uiEffects.playSound('warp_hum');
    return { ok: true, data: peril as unknown as Record<string, unknown> };
  },
};

const roll_mutation: SkillTool = {
  name: 'roll_mutation',
  description: '掷变异表，生成一次变异',
  category: 'psychic',
  parameters: {
    type: 'object',
    properties: {
      severity: { type: 'string', enum: ['minor', 'major', 'gift', 'spawn'] },
    },
  },
  execute: (args, ctx) => {
    const mut = rollMutation(args.severity as any);
    ctx.pushLog(`🧬 变异：${mut.name} · ${mut.effect}`, 'system_event');
    return { ok: true, data: mut as unknown as Record<string, unknown> };
  },
};

export const PSYCHIC_SKILLS: SkillTool[] = [perils_of_warp, roll_mutation];
