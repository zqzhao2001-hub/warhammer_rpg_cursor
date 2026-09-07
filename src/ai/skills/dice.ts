// ============================================================
// 掷骰类技能：roll_dice / skill_check / righteous_fury
// ============================================================

import type { SkillTool } from './types';
import { findChar } from './types';
import type { Characteristics } from '../../types';
import {
  CHARACTERISTIC_MAX,
  CHARACTERISTIC_MIN,
  rollCharacteristicDeltaForTier,
  rollFormula,
  skillCheck,
  righteousFury,
} from '../../systems/dice';
import { CHARACTERISTIC_NAMES } from '../../types';

const roll_dice: SkillTool = {
  name: 'roll_dice',
  description: '掷任意骰子公式（如 1d100、2d10、3d6+2）。用于基本骰点。',
  category: 'dice',
  parameters: {
    type: 'object',
    properties: {
      formula: { type: 'string', description: '骰公式，如 "1d100" "2d10+5"' },
      reason: { type: 'string', description: '骰点理由（显示给玩家）' },
    },
    required: ['formula'],
  },
  execute: ({ formula, reason }, ctx) => {
    const result = rollFormula(String(formula));
    ctx.pushLog(
      `🎲 掷骰 ${formula} (${reason ?? '未指明'}): [${result.rolls.join(', ')}]${
        result.modifier
          ? result.modifier >= 0
            ? ` +${result.modifier}`
            : ` ${result.modifier}`
          : ''
      } = ${result.final}`,
      'dice_roll',
      result as unknown as Record<string, unknown>
    );
    return {
      ok: true,
      data: result as unknown as Record<string, unknown>,
      publicDisplay: `🎲 ${formula} = ${result.final}`,
    };
  },
};

const skill_check: SkillTool = {
  name: 'skill_check',
  description:
    'Dark Heresy D100 技能检定。掷 1d100，≤ 属性值+技能+修正 = 成功。每 10 点差额为 1 个成功等级(DoS)。',
  category: 'dice',
  parameters: {
    type: 'object',
    properties: {
      character_id: { type: 'string' },
      characteristic: {
        type: 'string',
        enum: ['ws', 'bs', 's', 't', 'ag', 'int', 'per', 'wp', 'fel'],
      },
      skill: { type: 'string', description: '可选：技能名（用于叙事，不影响计算）' },
      modifier: {
        type: 'number',
        description: '难度修正：轻松 +40、寻常 +10、挑战 0、困难 -10、极难 -30',
      },
      reason: { type: 'string' },
    },
    required: ['character_id', 'characteristic', 'modifier'],
  },
  execute: (args, ctx) => {
    const char = findChar(ctx, String(args.character_id));
    if (!char) return { ok: false, error: 'character not found' };
    const characteristic = args.characteristic as keyof Characteristics;
    const target = char.characteristics[characteristic];
    const result = skillCheck(characteristic, target, {
      skill: args.skill as string | undefined,
      modifier: Number(args.modifier ?? 0),
      characterName: char.name,
    });

    // 五档文案 —— 和 types.CheckTier 一一对应
    const TIER_LABEL: Record<string, string> = {
      critical_success: '【大成功】',
      success: '成功',
      failure: '失败',
      critical_failure: '【大失败】',
      // tier=reroll 永远不会直接出现在结果里（内部已自动 reroll），
      // 这里只是防御性兜底
      reroll: '擦边·再掷',
    };
    const symbol =
      result.tier === 'critical_success'
        ? '★'
        : result.tier === 'critical_failure'
        ? '☠'
        : result.success
        ? '✓'
        : '✗';
    const modifierPart =
      result.target - target >= 0
        ? ` +${result.target - target}`
        : ` ${result.target - target}`;
    const rerollPart = result.wasRerolled
      ? `（擦边，初掷 ${result.initialRoll} → 复掷）`
      : '';
    const dosPart = result.success
      ? `DoS ${result.degreesOfSuccess}`
      : `DoF ${Math.abs(result.degreesOfSuccess)}`;
    ctx.pushLog(
      `${symbol} ${char.name} · ${characteristic.toUpperCase()}(${target})${modifierPart}` +
        `: 掷 ${result.roll}${rerollPart} · ${TIER_LABEL[result.tier]} · ${dosPart}`,
      'dice_roll',
      result as unknown as Record<string, unknown>
    );
    if (result.isCritical) ctx.uiEffects.visualEffect('golden_flash');
    if (result.isFumble) ctx.uiEffects.visualEffect('blood_splatter');

    // ── 自动骰值成长 / 衰退（概率池见 systems/dice.ts） ────────────
    // tier 只会是 critical_success / success / failure / critical_failure
    //（reroll 已在 skillCheck 内部自动复掷完毕，不会落到这里）。
    // 概率分布已经把"不是每次都变"、"失败大多没事"、"大成功必大涨"
    // 这些设计决策写进权重表，这里只负责应用。
    let growth = 0;
    let growthBefore = 0;
    let growthAfter = 0;
    if (
      result.tier === 'critical_success' ||
      result.tier === 'success' ||
      result.tier === 'failure' ||
      result.tier === 'critical_failure'
    ) {
      const raw = rollCharacteristicDeltaForTier(result.tier);
      growthBefore = char.characteristics[characteristic];
      growthAfter = Math.max(
        CHARACTERISTIC_MIN,
        Math.min(CHARACTERISTIC_MAX, growthBefore + raw)
      );
      growth = growthAfter - growthBefore;
      if (growth !== 0) {
        ctx.updateCharacter(char.id, (c) => {
          c.characteristics[characteristic] = growthAfter;
        });
        const meta = CHARACTERISTIC_NAMES[characteristic];
        const arrow = growth > 0 ? '↑' : '↓';
        ctx.pushLog(
          `🎯 ${char.name} ${meta.zh}(${characteristic.toUpperCase()}) ` +
            `${growthBefore} ${arrow} ${growthAfter}` +
            ` (${growth > 0 ? '+' : ''}${growth} · 源自${TIER_LABEL[result.tier]})`,
          'system_event'
        );
      }
    }

    // 把成长信息塞进返回值，让 AI 可以叙事里提一句
    const enriched = {
      ...(result as unknown as Record<string, unknown>),
      growth: {
        delta: growth,
        before: growthBefore,
        after: growthAfter,
        characteristic,
      },
    };
    return { ok: true, data: enriched };
  },
};

const righteous_fury: SkillTool = {
  name: 'righteous_fury',
  description: '义怒连击：骰出 10 时继续掷，累加伤害（暴击/自爆伤害计算）',
  category: 'dice',
  parameters: {
    type: 'object',
    properties: {
      dice_sides: { type: 'number', description: '骰面数（默认 10）' },
    },
  },
  execute: (args, ctx) => {
    const result = righteousFury(Number(args.dice_sides ?? 10));
    ctx.pushLog(`🔥 义怒连击: [${result.rolls.join(' → ')}] = ${result.total}`, 'dice_roll');
    return { ok: true, data: result as unknown as Record<string, unknown> };
  },
};

export const DICE_SKILLS: SkillTool[] = [roll_dice, skill_check, righteous_fury];
