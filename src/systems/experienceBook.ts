// ============================================================
// 经验之书 (Tome of Legacy)
// ----------------------------------------------------------
// 角色彻底死亡时自动生成。下次开局可继承：
//   - 部分 XP（按原角色 XP 的 30%）
//   - 最多 2 件遗物
//   - 1 句称号（AI 生成的史诗 epitaph）
//   - 继承者会带上污染印记（Corruption Taint）与精神创伤（Insanity Scar）
// ============================================================

import type { Campaign, Character, TomeOfLegacy, VictorySnapshot } from '../types';

const LEGACY_STORAGE_KEY = 'throne_shadow_legacy_tomes';

export function createTomeOfLegacy(
  campaign: Campaign,
  deadCharacter: Character,
  overrides: Partial<TomeOfLegacy> = {}
): TomeOfLegacy {
  const deeds: string[] = [];
  // 从场景日志中提取该角色的 key 行动
  for (const entry of campaign.sceneLog.slice(-30)) {
    if (entry.speaker === deadCharacter.name || entry.content.includes(deadCharacter.name)) {
      if (entry.type === 'player_action' || entry.type === 'system_event') {
        deeds.push(entry.content.slice(0, 120));
      }
    }
  }

  const epitaphs = [
    '在亚空间的低语中，他终于听清了自己的名字。',
    '钢铁躯壳停摆的那一刻，她终于看清了帝皇的面孔。',
    '她死得比很多帝国英雄更好——带着笑。',
    '他曾是希望，最终成为警告。',
    '终末的尖叫被星火吞没，无人记得他曾为何而战。',
    '混沌索取了他的灵魂，却得到了一声冷笑。',
    '在烈焰中，她举起了最后一枚圣徽。',
  ];
  const titles = [
    '卡迪安之痕',
    '亚空间烙印者',
    '骨灰骑士',
    '不眠的哨兵',
    '最后的见证者',
    '审判庭的遗恨',
    '荣光之锚',
    '墓碑行者',
  ];

  const relics: string[] = [];
  for (const item of deadCharacter.equipment.slice(0, 2)) relics.push(item);

  return {
    id: `tome_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    characterName: deadCharacter.name,
    faction: deadCharacter.faction,
    career: deadCharacter.career,
    era: campaign.era,
    epitaph: overrides.epitaph ?? epitaphs[Math.floor(Math.random() * epitaphs.length)],
    deeds: overrides.deeds ?? deeds.slice(0, 5),
    mutations: deadCharacter.mutations,
    relics: overrides.relics ?? relics,
    xpBequeathed: Math.floor(deadCharacter.xp.total * 0.3),
    corruptionTaint: deadCharacter.corruption,
    insanityScar: deadCharacter.insanity,
    fateEpithet: overrides.fateEpithet ?? titles[Math.floor(Math.random() * titles.length)],
    createdAt: Date.now(),
    campaignId: campaign.id,
  };
}

/**
 * 持久化
 */
export function saveTome(tome: TomeOfLegacy): void {
  const tomes = loadAllTomes();
  tomes.unshift(tome);
  localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(tomes.slice(0, 50)));
}

export function loadAllTomes(): TomeOfLegacy[] {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as TomeOfLegacy[];
  } catch {
    return [];
  }
}

export function deleteTome(id: string): void {
  const tomes = loadAllTomes().filter((t) => t.id !== id);
  localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(tomes));
}

/**
 * 将经验之书应用到新角色（继承 XP / 遗物 / 污染印记）
 */
export function applyLegacyToCharacter(
  character: Character,
  tome: TomeOfLegacy
): Character {
  return {
    ...character,
    xp: {
      total: character.xp.total + tome.xpBequeathed,
      unspent: character.xp.unspent + tome.xpBequeathed,
    },
    equipment: [...character.equipment, ...tome.relics],
    // 污染印记：继承原角色一半的腐蚀度作为起始压力
    corruption: Math.min(100, character.corruption + Math.floor(tome.corruptionTaint / 2)),
    insanity: Math.min(100, character.insanity + Math.floor(tome.insanityScar / 2)),
    inheritedFrom: tome.id,
    background:
      (character.background ?? '') +
      `\n\n[继承自 ${tome.characterName}（${tome.fateEpithet}）]\n"${tome.epitaph}"`,
  };
}

// ============================================================
// 胜利归档
// ----------------------------------------------------------
// 任务圆满完成时，玩家可选择把某位角色封印进经验之书。
// 下次战役可"招募成名英雄"：
//   • 保留：属性、技能、天赋、变异/失常、XP、命运点、腐蚀/理智值
//   • 清空：背包、情报、任务进度
// ============================================================

const VICTORY_EPITAPHS = [
  '她在星辰之间留下了自己的印记。',
  '他的战吼至今仍在那颗世界的上空回响。',
  '帝皇的目光曾短暂地落在他肩上。',
  '混沌低吟了她的名字，却没有追上她。',
  '他退场的那一刻，战线终于稳住。',
  '她让一整颗星球重新学会了"希望"这个词。',
];

const VICTORY_TITLES = [
  '星痕之证', '亚空间归者', '帝皇所见证者', '第九纹章',
  '赎罪的回响', '不眠的圣约', '审判长的宠儿', '冷焰捍卫者',
];

export function createVictoryTome(
  campaign: Campaign,
  character: Character,
  overrides: Partial<TomeOfLegacy> = {}
): TomeOfLegacy {
  const deeds: string[] = [];
  for (const entry of campaign.sceneLog.slice(-40)) {
    if (entry.speaker === character.name || entry.content.includes(character.name)) {
      if (entry.type === 'player_action' || entry.type === 'system_event') {
        deeds.push(entry.content.slice(0, 120));
      }
    }
  }

  const snapshot: VictorySnapshot = {
    characterId: character.id,
    characteristics: JSON.parse(JSON.stringify(character.characteristics)),
    wounds: { ...character.wounds, current: character.wounds.max }, // 归档时回满
    fatePoints: { ...character.fatePoints, current: character.fatePoints.max },
    corruption: character.corruption,
    insanity: character.insanity,
    infamy: character.infamy ?? 0,
    influence: character.influence ?? 0,
    requisition: character.requisition ?? 0,
    xp: { ...character.xp },
    skills: { ...character.skills },
    talents: [...character.talents],
    equipment: [...character.equipment], // 特殊遗物仍带走（装备栏不算背包）
    psychicPowers: character.psychicPowers ? [...character.psychicPowers] : undefined,
    mutations: [...character.mutations],
    disorders: [...character.disorders],
    actionPoints: character.actionPoints ? { ...character.actionPoints } : undefined,
    rage: character.rage,
    psychicCharge: character.psychicCharge,
    faith: character.faith,
    command: character.command,
    customStats: character.customStats
      ? JSON.parse(JSON.stringify(character.customStats))
      : undefined,
    campaignName: campaign.name,
    missionLabel: campaign.missionProgress?.label ?? campaign.missionType,
    completedAt: Date.now(),
  };

  return {
    id: `tome_v_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    characterName: character.name,
    faction: character.faction,
    career: character.career,
    era: campaign.era,
    epitaph:
      overrides.epitaph ??
      VICTORY_EPITAPHS[Math.floor(Math.random() * VICTORY_EPITAPHS.length)],
    deeds: overrides.deeds ?? deeds.slice(0, 6),
    mutations: character.mutations,
    relics: overrides.relics ?? [...character.equipment.slice(0, 3)],
    xpBequeathed: character.xp.total, // 全部带走
    corruptionTaint: character.corruption,
    insanityScar: character.insanity,
    fateEpithet:
      overrides.fateEpithet ??
      VICTORY_TITLES[Math.floor(Math.random() * VICTORY_TITLES.length)],
    createdAt: Date.now(),
    campaignId: campaign.id,
    victorySnapshot: snapshot,
  };
}

/**
 * 用胜利归档恢复成一个可用于新战役的 Character。
 * 背包、情报、任务进度都被清空。
 */
export function applyVictorySnapshotToCharacter(
  character: Character,
  tome: TomeOfLegacy
): Character {
  const snap = tome.victorySnapshot;
  if (!snap) return applyLegacyToCharacter(character, tome);
  return {
    ...character,
    characteristics: JSON.parse(JSON.stringify(snap.characteristics)),
    wounds: { ...snap.wounds, current: snap.wounds.max },
    fatePoints: { ...snap.fatePoints, current: snap.fatePoints.max },
    corruption: snap.corruption,
    insanity: snap.insanity,
    infamy: snap.infamy,
    influence: snap.influence,
    requisition: snap.requisition,
    xp: { ...snap.xp },
    skills: { ...snap.skills },
    talents: [...snap.talents],
    equipment: [...snap.equipment],
    psychicPowers: snap.psychicPowers ? [...snap.psychicPowers] : character.psychicPowers,
    mutations: [...snap.mutations],
    disorders: [...snap.disorders],
    actionPoints: snap.actionPoints ? { ...snap.actionPoints } : character.actionPoints,
    rage: snap.rage,
    psychicCharge: snap.psychicCharge,
    faith: snap.faith,
    command: snap.command,
    customStats: snap.customStats ? JSON.parse(JSON.stringify(snap.customStats)) : undefined,
    // 明确清空
    inventory: [],
    intel: [],
    inheritedFrom: tome.id,
    background:
      (character.background ?? '') +
      `\n\n[成名英雄 · 归来]\n曾在战役《${snap.campaignName}》中完成「${snap.missionLabel}」。\n"${tome.epitaph}"`,
  };
}
