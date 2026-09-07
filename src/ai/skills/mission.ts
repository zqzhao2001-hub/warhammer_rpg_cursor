// ============================================================
// 任务进度：set / advance / complete
// ============================================================

import type { SkillTool } from './types';

const set_mission_progress: SkillTool = {
  name: 'set_mission_progress',
  description:
    '初始化或重置任务进度条（战役开局时调用一次）。label 会显示在顶栏，例如"探索值""歼灭度""调查强度"。max 默认 100。',
  category: 'meta',
  parameters: {
    type: 'object',
    properties: {
      label: { type: 'string' },
      label_en: { type: 'string' },
      current: { type: 'number' },
      max: { type: 'number' },
      victory_line: { type: 'string', description: '达成时显示的祝词' },
    },
    required: ['label'],
  },
  execute: (args, ctx) => {
    ctx.updateCampaign((c) => {
      c.missionProgress = {
        label: String(args.label),
        labelEn: args.label_en as string | undefined,
        current: Number(args.current ?? 0),
        max: Number(args.max ?? 100),
        victoryLine: args.victory_line as string | undefined,
      };
    });
    ctx.pushLog(`◈ 任务目标：${args.label}（0 / ${args.max ?? 100}）`, 'system_event');
    return { ok: true };
  },
};

const advance_mission_progress: SkillTool = {
  name: 'advance_mission_progress',
  description:
    '推进任务进度。玩家完成有意义的探索/线索/歼灭等行动时调用。delta 为正推进、为负表示倒退（例如线索被毁）。',
  category: 'meta',
  parameters: {
    type: 'object',
    properties: {
      delta: { type: 'number', description: '常见 +5 / +10 / +15' },
      reason: { type: 'string' },
    },
    required: ['delta'],
  },
  execute: (args, ctx) => {
    const delta = Number(args.delta);
    let after = 0;
    let max = 100;
    let justCompleted = false;
    ctx.updateCampaign((c) => {
      if (!c.missionProgress) {
        c.missionProgress = { current: 0, max: 100, label: '任务进度' };
      }
      const mp = c.missionProgress;
      const before = mp.current;
      mp.current = Math.max(0, Math.min(mp.max, mp.current + delta));
      after = mp.current;
      max = mp.max;
      justCompleted = before < mp.max && mp.current >= mp.max;
    });
    ctx.pushLog(
      `◈ 任务进度 ${delta >= 0 ? '+' : ''}${delta} → ${after}/${max}${
        args.reason ? ` · ${args.reason}` : ''
      }`,
      'system_event'
    );
    return { ok: true, data: { current: after, max, justCompleted } };
  },
};

const complete_mission: SkillTool = {
  name: 'complete_mission',
  description:
    '宣告任务圆满完成。会弹出「归档英雄」窗口，玩家可选择把某些角色封印进经验之书，下次战役可继承其属性。',
  category: 'meta',
  parameters: {
    type: 'object',
    properties: {
      summary: { type: 'string', description: '一句总结，给玩家看的胜利词' },
    },
  },
  execute: (args, ctx) => {
    ctx.updateCampaign((c) => {
      c.status = 'victory';
      if (c.missionProgress) c.missionProgress.current = c.missionProgress.max;
    });
    ctx.pushLog(`✪ 任务达成 · ${args.summary ?? '圆满完成'}`, 'system_event');
    ctx.uiEffects.visualEffect('golden_flash');
    return { ok: true, publicDisplay: '任务达成' };
  },
};

export const MISSION_SKILLS: SkillTool[] = [
  set_mission_progress,
  advance_mission_progress,
  complete_mission,
];
