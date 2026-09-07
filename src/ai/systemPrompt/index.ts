// ============================================================
// AI GM System Prompt 生成器 · 总装入口
// ============================================================
//
// 拼装顺序：
//   1. 人设 & 核心准则
//   2. 当前战役上下文（队伍 / 世界状态 / Lore）
//   3. 工具说明
//   4. 数值同步硬规则
//   5. PARTY_STATE 协议
//   6. 固有属性映射表 + customStats 规则
//   7. 背包 / 情报 / 任务进度 各自的同步规则
//   8. 多人回合规则
//   9. 输出格式 & 开场指引
//
// 改规则文案时直接改对应的小模块，不要动这里的装配顺序。
// ============================================================

import type { Campaign } from '../../types';
import {
  PERSONA_HEADER,
  CORE_PRINCIPLES,
  OUTPUT_FORMAT,
  OPENING_GUIDELINES,
  MULTIPLAYER_RULES,
} from './persona';
import { buildCampaignContext } from './context';
import { TOOLS_SECTION } from './rules/tools';
import { NUMERIC_SYNC_RULES } from './rules/numericSync';
import { PARTY_STATE_BLOCK } from './rules/partyStateBlock';
import { CANONICAL_STAT_MAPPING, CUSTOM_STATS_RULES } from './rules/customStats';
import { INVENTORY_RULES } from './rules/inventory';
import { INTEL_RULES } from './rules/intel';
import { MISSION_RULES } from './rules/mission';
import { CHARACTERISTIC_GROWTH_RULES } from './rules/characteristicGrowth';

export function buildSystemPrompt(campaign: Campaign, loreContext: string = ''): string {
  return [
    PERSONA_HEADER,
    '',
    CORE_PRINCIPLES,
    '',
    buildCampaignContext(campaign, loreContext),
    '',
    TOOLS_SECTION,
    '',
    NUMERIC_SYNC_RULES,
    '',
    // 骰值每轮必须成长 —— 位置关键：紧跟数值同步硬规则，
    // 让 AI 在读到"哪些数字必须改"之后立刻看到"每轮一定要改哪些"。
    CHARACTERISTIC_GROWTH_RULES,
    '',
    PARTY_STATE_BLOCK,
    '',
    CANONICAL_STAT_MAPPING,
    '',
    CUSTOM_STATS_RULES,
    '',
    INVENTORY_RULES,
    '',
    INTEL_RULES,
    '',
    MISSION_RULES,
    '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━',
    '',
    MULTIPLAYER_RULES,
    '',
    OUTPUT_FORMAT,
    '',
    OPENING_GUIDELINES,
  ].join('\n');
}

export { getMissionLabel, getToneLabel } from './labels';
