// ============================================================
// 角色状态面板：根据角色阵营/职业动态选择要显示的 4-6 项属性
// ============================================================

import type { Character, FactionId } from '../types';
import { FACTIONS } from '../data/factions';

export interface StatDisplay {
  id: string;
  label: string;
  labelEn: string;
  value: number;
  max: number;
  color: string;
  /** 数值越高越危险 */
  inverse?: boolean;
  icon?: string;
  description?: string;
}

/** 每位角色侧栏最多展示的属性条数（固有 + AI 自定义合计） */
export const MAX_VISIBLE_STATS = 10;

/**
 * 为给定角色挑最相关的属性条。
 * 固有属性（最多 ~7-8 条）优先，之后追加 AI 的 customStats，
 * 整体上限 MAX_VISIBLE_STATS。
 */
export function getVisibleStats(char: Character): StatDisplay[] {
  const faction = FACTIONS.find((f) => f.id === char.faction);
  const alignment = faction?.alignment ?? 'neutral';
  const role = detectRole(char);

  // 所有人都显示的基础两项
  const stats: StatDisplay[] = [
    {
      id: 'wounds',
      label: '生命值',
      labelEn: 'Wounds',
      value: char.wounds.current,
      max: char.wounds.max,
      color: '#c0392b',
      icon: '♥',
      description: '受到的伤害。归零即倒下或死亡。',
    },
    {
      id: 'actionPoints',
      label: '行动点',
      labelEn: 'Action Points',
      value: char.actionPoints?.current ?? deriveActionPointsMax(char),
      max: char.actionPoints?.max ?? deriveActionPointsMax(char),
      color: '#d4a017',
      icon: '⚡',
      description: '每轮可执行的行动数。',
    },
  ];

  // 理智值（逆向：insanity 越高越危险，显示为 100-insanity 的理智条）
  stats.push({
    id: 'sanity',
    label: '理智值',
    labelEn: 'Sanity',
    value: 100 - char.insanity,
    max: 100,
    color: '#4a5d2c',
    icon: '✦',
    description: `精神失常 ${char.insanity}/100。归零即精神崩溃。`,
  });

  // 按角色类型添加 2-4 项特色属性
  const extras = pickExtraStats(char, alignment, role);
  stats.push(...extras);

  // 去重（同 id 保留第一个）
  const seen = new Set<string>();
  const unique = stats.filter((s) => {
    if (seen.has(s.id)) return false;
    seen.add(s.id);
    return true;
  });

  // 追加 AI 自定义属性
  const custom = char.customStats ?? {};
  const customPalette = ['#8a6cc9', '#5a9a8a', '#b07545', '#7a9a4a', '#9a4a7a', '#4a7a9a'];
  let paletteIdx = 0;
  for (const [key, c] of Object.entries(custom)) {
    if (unique.length >= MAX_VISIBLE_STATS) break;
    if (seen.has(`custom:${key}`)) continue;
    seen.add(`custom:${key}`);
    unique.push({
      id: `custom:${key}`,
      label: c.label || key,
      labelEn: c.labelEn ?? key,
      value: c.current,
      max: c.max || 100,
      color: c.color ?? customPalette[paletteIdx++ % customPalette.length],
      icon: c.icon ?? '◆',
      inverse: c.inverse,
      description: c.description ?? `潜力属性 · ${c.label || key}（剧情衍生的特殊计数）`,
    });
  }

  return unique.slice(0, MAX_VISIBLE_STATS);
}

// ─────────────────────────── 内部逻辑 ───────────────────────────

function detectRole(char: Character): 'warrior' | 'psyker' | 'social' | 'tech' | 'leader' | 'fanatic' {
  // 基于已知属性推断
  if (char.psychicPowers && char.psychicPowers.length > 0) return 'psyker';
  if (typeof char.psychicCharge === 'number') return 'psyker';

  const career = (char.career || '').toString().toLowerCase();
  if (/psyk|librari|sorcer|seer|oracle|diviner/.test(career)) return 'psyker';
  if (/priest|sister|canoness|preacher/.test(career)) return 'fanatic';
  if (/command|captain|lord|warlord|rogue[- ]?trader|chapter[- ]?master/.test(career)) return 'leader';
  if (/tech|mechanic|servitor|skitarii|magos/.test(career)) return 'tech';
  if (/scribe|interrogator|diplomat|noble|adept/.test(career)) return 'social';

  // 默认按阵营兜底
  const f = char.faction;
  if (
    f === 'adeptus_astartes' ||
    f === 'chaos_space_marines' ||
    f === 'astra_militarum' ||
    f === 'orks' ||
    f === 'adeptus_custodes' ||
    f === 'grey_knights' ||
    f === 'deathwatch' ||
    f === 'solar_auxilia' ||
    f === 'thunder_warriors'
  ) {
    return 'warrior';
  }
  return 'warrior';
}

function pickExtraStats(
  char: Character,
  alignment: 'imperium' | 'chaos' | 'xenos' | 'neutral',
  role: ReturnType<typeof detectRole>
): StatDisplay[] {
  const out: StatDisplay[] = [];

  // ── 1) 按职业角色 ──
  if (role === 'psyker') {
    out.push(psychicChargeStat(char));
    out.push(corruptionStat(char, alignment)); // 灵能者几乎总有腐蚀风险
  } else if (role === 'warrior') {
    out.push(rageStat(char, char.faction, alignment));
  } else if (role === 'leader') {
    out.push(commandStat(char));
  } else if (role === 'fanatic') {
    out.push(faithStat(char));
  }

  // ── 2) 按阵营追加 1-2 项 ──
  if (alignment === 'chaos') {
    // 混沌：恶名 + 腐蚀（如果还没有）
    out.push(infamyStat(char));
    if (!out.find((s) => s.id === 'corruption')) {
      out.push(corruptionStat(char, alignment));
    }
  } else if (alignment === 'imperium') {
    out.push(fateStat(char));
    // 如果是社交/科技/审判型，再加影响力或军需
    if (role === 'social' || char.influence > 20) {
      out.push(influenceStat(char));
    } else if (role === 'tech' || char.requisition > 20) {
      out.push(requisitionStat(char));
    } else if (char.corruption > 0) {
      out.push(corruptionStat(char, alignment));
    }
  } else if (alignment === 'xenos') {
    // 异形：用命运充当"灵魂回响"
    out.push(fateStat(char, { label: '灵魂回响', labelEn: 'Soul Echo' }));
    if (char.corruption > 0) {
      out.push(corruptionStat(char, alignment));
    }
  } else {
    // 中立
    out.push(fateStat(char));
  }

  return out;
}

// ─────────────────────────── 各类属性生成器 ───────────────────────────

function deriveActionPointsMax(char: Character): number {
  // 基于 AG 敏捷推算；AG 30 = 3 AP，AG 50 = 4 AP，AG 70+ = 5 AP
  const ag = char.characteristics.ag ?? 30;
  return Math.max(2, Math.min(5, Math.floor(ag / 15) + 1));
}

function rageStat(char: Character, faction: FactionId, alignment: string): StatDisplay {
  let label = '怒气值';
  let labelEn = 'Fury';
  let color = '#8b0000';
  let icon = '🔥';

  if (faction === 'orks') {
    label = 'WAAAGH!';
    labelEn = 'Waaagh Energy';
    color = '#2f5f1f';
    icon = 'WA';
  } else if (alignment === 'chaos') {
    label = '血怒';
    labelEn = 'Blood Rage';
    color = '#6b0a0a';
  } else if (faction === 'adeptus_astartes' || faction === 'deathwatch' || faction === 'grey_knights') {
    label = '英勇心火';
    labelEn = 'Angelic Fury';
    color = '#c9a14a';
  }

  return {
    id: 'rage',
    label,
    labelEn,
    value: char.rage ?? 0,
    max: 100,
    color,
    icon,
    description: '越战越勇的内在力量。满值可触发狂暴或不死状态。',
  };
}

function psychicChargeStat(char: Character): StatDisplay {
  return {
    id: 'psychic',
    label: '灵能充能',
    labelEn: 'Psychic Charge',
    value: char.psychicCharge ?? 0,
    max: 100,
    color: '#7a2a7a',
    icon: 'ψ',
    description: '亚空间能量。释放灵能消耗它，过载则触发灵能反噬。',
  };
}

function corruptionStat(char: Character, alignment: string): StatDisplay {
  return {
    id: 'corruption',
    label: alignment === 'chaos' ? '混沌荣光' : '腐蚀度',
    labelEn: 'Corruption',
    value: char.corruption,
    max: 100,
    color: '#6b0a8a',
    inverse: alignment !== 'chaos',
    icon: '☒',
    description:
      alignment === 'chaos'
        ? '混沌神的青睐。越高越强，但可能变异。'
        : '亚空间污染。过高会触发变异并吸引审判庭。',
  };
}

function fateStat(char: Character, override?: { label?: string; labelEn?: string }): StatDisplay {
  return {
    id: 'fate',
    label: override?.label ?? '命运点',
    labelEn: override?.labelEn ?? 'Fate Points',
    value: char.fatePoints.current,
    max: char.fatePoints.max,
    color: '#d4a017',
    icon: '⚜',
    description: '燃烧命运点可免死或重掷一次骰。',
  };
}

function infamyStat(char: Character): StatDisplay {
  return {
    id: 'infamy',
    label: '恶名',
    labelEn: 'Infamy',
    value: char.infamy,
    max: 100,
    color: '#4a0a2a',
    icon: '✗',
    description: '混沌追随者的地位。影响混沌神与其他堕落者的态度。',
  };
}

function influenceStat(char: Character): StatDisplay {
  return {
    id: 'influence',
    label: '影响力',
    labelEn: 'Influence',
    value: char.influence,
    max: 100,
    color: '#c9a14a',
    icon: '✦',
    description: '帝国人脉。用于获取情报、装备或请求高位介入。',
  };
}

function requisitionStat(char: Character): StatDisplay {
  return {
    id: 'requisition',
    label: '军需征调',
    labelEn: 'Requisition',
    value: char.requisition,
    max: 100,
    color: '#5a6b3a',
    icon: '☗',
    description: '从帝国物资部门征调装备的额度。',
  };
}

function faithStat(char: Character): StatDisplay {
  return {
    id: 'faith',
    label: '信仰',
    labelEn: 'Faith',
    value: char.faith ?? 50,
    max: 100,
    color: '#e0b445',
    icon: '✝',
    description: '帝皇的神迹之源。高信仰可触发"圣光显化"。',
  };
}

function commandStat(char: Character): StatDisplay {
  return {
    id: 'command',
    label: '指挥点',
    labelEn: 'Command',
    value: char.command ?? 50,
    max: 100,
    color: '#4a6b8a',
    icon: '☉',
    description: '战术指挥权限。可命令下属、呼叫支援。',
  };
}
