// ============================================================
// 剧情推进 & 世界生成：
//   advance_scene / trigger_warp_event / generate_npc / generate_location
// ============================================================

import type { SkillTool } from './types';

const generate_npc: SkillTool = {
  name: 'generate_npc',
  description: '生成一个临时 NPC（AI 自行填充描述后调用此工具把结果注入世界状态）',
  category: 'generation',
  parameters: {
    type: 'object',
    properties: {
      name: { type: 'string' },
      faction: { type: 'string' },
      role: { type: 'string' },
      disposition: { type: 'string', enum: ['ally', 'neutral', 'hostile', 'unknown'] },
      description: { type: 'string' },
    },
    required: ['name', 'faction', 'role'],
  },
  execute: (args, ctx) => {
    const npc = {
      id: `npc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: String(args.name),
      faction: args.faction as any,
      role: String(args.role),
      disposition: (args.disposition ?? 'neutral') as any,
      description: String(args.description ?? ''),
      alive: true,
    };
    ctx.updateCampaign((c) => {
      c.worldState.knownNpcs.push(npc);
    });
    ctx.pushLog(`👤 遭遇：${npc.name}（${npc.role}，${npc.faction}）`, 'narration');
    return { ok: true, data: npc as unknown as Record<string, unknown> };
  },
};

const generate_location: SkillTool = {
  name: 'generate_location',
  description: '生成一个地点（AI 负责描述，调用此函数把地点注入世界）',
  category: 'generation',
  parameters: {
    type: 'object',
    properties: {
      name: { type: 'string' },
      type: { type: 'string', description: '如 "ruins", "hive_city", "temple", "starship"' },
      description: { type: 'string' },
    },
    required: ['name', 'type', 'description'],
  },
  execute: (args, ctx) => {
    const loc = {
      id: `loc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: String(args.name),
      type: String(args.type),
      description: String(args.description),
    };
    ctx.updateCampaign((c) => {
      c.worldState.discoveredLocations.push(loc);
    });
    ctx.pushLog(`🌍 新地点：${loc.name}（${loc.type}）`, 'narration');
    return { ok: true, data: loc as unknown as Record<string, unknown> };
  },
};

const advance_scene: SkillTool = {
  name: 'advance_scene',
  description: '推进场景。为新场景创建一个自动快照（玩家可回溯到此点）。',
  category: 'narrative',
  parameters: {
    type: 'object',
    properties: {
      scene_title: { type: 'string', description: '新场景标题（如"第二幕：血井深处"）' },
      narration: { type: 'string', description: '场景开场旁白（可选）' },
    },
    required: ['scene_title'],
  },
  execute: (args, ctx) => {
    ctx.updateCampaign((c) => {
      c.currentSceneIndex += 1;
    });
    ctx.pushLog(`▶ ${args.scene_title}\n${args.narration ?? ''}`, 'narration');
    return {
      ok: true,
      data: { newSceneIndex: ctx.campaign.currentSceneIndex + 1 },
      publicDisplay: `进入新场景：${args.scene_title}`,
    };
  },
};

const trigger_warp_event: SkillTool = {
  name: 'trigger_warp_event',
  description: '按权重触发亚空间随机事件：帝皇显灵 / 亚空间回响 / 红色最快 等',
  category: 'narrative',
  parameters: {
    type: 'object',
    properties: {
      event_id: {
        type: 'string',
        enum: [
          'emperors_grace',
          'warp_echoes',
          'red_ones_faster',
          'astronomican_flare',
          'daemonic_whisper',
          'genestealer_twitch',
        ],
      },
    },
    required: ['event_id'],
  },
  execute: (args, ctx) => {
    const eventMap: Record<string, string> = {
      emperors_grace: '⚜ 帝皇的恩惠！全队下一次掷骰视为成功。',
      warp_echoes: '🌀 亚空间回响！所有角色属性随机错位 1 轮。',
      red_ones_faster: '🟥 "红色最快"！红色载具行动速度加倍。',
      astronomican_flare: '✦ 天文照灯闪光！灵能者获得 +20 施法加成一轮。',
      daemonic_whisper: '👁 恶魔低语……全员腐蚀度 +1。',
      genestealer_twitch: '🦂 基因窃取者的共感抽搐传来……',
    };
    const msg = eventMap[String(args.event_id)] ?? '未知亚空间事件';
    ctx.pushLog(msg, 'system_event');
    ctx.uiEffects.visualEffect('warp_flash');
    return { ok: true, data: { event: args.event_id }, publicDisplay: msg };
  },
};

export const NARRATIVE_SKILLS: SkillTool[] = [
  generate_npc,
  generate_location,
  advance_scene,
  trigger_warp_event,
];
