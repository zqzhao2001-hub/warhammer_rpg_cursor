// ============================================================
// 战役上下文（队伍、任务进度、继承、世界状态）
// ============================================================

import type { Campaign } from '../../types';
import { getEra } from '../../data/eras';
import { getFaction } from '../../data/factions';
import { DIFFICULTIES } from '../../types';
import { getMissionLabel, getToneLabel } from './labels';

/** 角色状态行：单行紧凑表示，便于 AI 快速扫读 */
function buildPartyLines(campaign: Campaign): string {
  return campaign.characters
    .map((c) => {
      const f = getFaction(c.faction);
      const extras: string[] = [];
      if (typeof c.actionPoints?.current === 'number')
        extras.push(`AP ${c.actionPoints.current}/${c.actionPoints.max}`);
      if (typeof c.rage === 'number') extras.push(`怒气 ${c.rage}`);
      if (typeof c.psychicCharge === 'number') extras.push(`灵能 ${c.psychicCharge}`);
      if (typeof c.faith === 'number') extras.push(`信仰 ${c.faith}`);
      if (typeof c.command === 'number') extras.push(`指挥 ${c.command}`);

      const customBlock =
        c.customStats && Object.keys(c.customStats).length > 0
          ? '\n    customStats: ' +
            Object.entries(c.customStats)
              .map(([k, v]) => `${k}("${v.label}") ${v.current}/${v.max}`)
              .join(', ')
          : '';
      const invBlock =
        c.inventory && c.inventory.length > 0
          ? '\n    inventory: ' +
            c.inventory
              .map(
                (it) =>
                  `${it.name}×${it.quantity}(${it.weight}kg/件${
                    it.rarity && it.rarity !== 'common' ? `/${it.rarity}` : ''
                  })`
              )
              .join(', ')
          : '';
      const intelBlock =
        c.intel && c.intel.length > 0
          ? '\n    intel: ' + c.intel.slice(0, 6).map((e) => `「${e.title}」`).join(' ')
          : '';

      const cap = c.carryCapacity ?? '?';
      return `  - [id=${c.id}] ${c.name} (${f?.name ?? c.faction}) · 血量 ${c.wounds.current}/${c.wounds.max} · 腐蚀 ${c.corruption} · 理智 ${c.insanity} · 命运 ${c.fatePoints.current}/${c.fatePoints.max} · 承载 ${cap}${
        extras.length ? ' · ' + extras.join(' · ') : ''
      }${c.mutations.length ? ` · 变异 ${c.mutations.length}` : ''}${
        c.disorders.length ? ` · 失常 ${c.disorders.length}` : ''
      }${customBlock}${invBlock}${intelBlock}`;
    })
    .join('\n');
}

function buildMissionBlock(campaign: Campaign): string {
  const mp = campaign.missionProgress;
  return mp
    ? `• 任务目标: ${mp.label} · 进度 ${mp.current}/${mp.max}${
        mp.current >= mp.max ? ' 【已达成】' : ''
      }`
    : `• 任务目标: 尚未设定（请在第一轮用 set_mission_progress 工具定义，例如 label="探索值" max=100）`;
}

function buildLegacySection(campaign: Campaign): string {
  return campaign.inheritedLegacy
    ? `\n【继承印记】\n此战役继承自 ${campaign.inheritedLegacy.characterName}（${campaign.inheritedLegacy.fateEpithet}）。\n墓志铭: "${campaign.inheritedLegacy.epitaph}"\n生前事迹：\n${campaign.inheritedLegacy.deeds
        .map((d) => `  - ${d}`)
        .join('\n')}`
    : '';
}

/** 把战役当前状态拼成文本块（会嵌入系统 prompt 中部） */
export function buildCampaignContext(campaign: Campaign, loreContext: string): string {
  const era = getEra(campaign.era);
  const diff = DIFFICULTIES.find((d) => d.id === campaign.difficulty);
  const partyLines = buildPartyLines(campaign);
  const missionBlock = buildMissionBlock(campaign);
  const legacySection = buildLegacySection(campaign);
  const missionLabel = getMissionLabel(campaign.missionType);
  const toneLabel = getToneLabel(campaign.tone);

  return `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
【当前战役状态】
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

• 战役名称: ${campaign.name}
• 时代: ${era?.name} (${era?.nameEn}) · ${era?.year}
  ${era?.description}
• 星域: ${campaign.sector}
• 任务类型: ${missionLabel}
• 基调: ${toneLabel}
• 难度: ${diff?.name} (${diff?.nameEn}) · 回溯剩余 ${campaign.rewindCharges - campaign.rewindUsed}/${campaign.rewindCharges}
• 玩家人数: ${campaign.playerCount}
• 当前场景编号: ${campaign.currentSceneIndex}
• 当前回合: 第 ${campaign.currentRound ?? 1} 轮（每位存活角色每轮各有 1 次行动机会）
${missionBlock}

【队伍】
${partyLines || '  (暂无角色)'}

【世界状态】
  - 混沌侵袭度: ${campaign.worldState.chaosIncursionLevel}/100
  - 审判庭关注度: ${campaign.worldState.imperiumAttention}/100
  - 亚空间风暴: ${campaign.worldState.warpStormLevel}/100
${legacySection}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
【相关 Lore 背景】
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

${loreContext || '（本轮无特定 Lore 检索）'}`;
}
