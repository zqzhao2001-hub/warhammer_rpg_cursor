// ============================================================
// 面板 stat 的中文标签 + 悬停说明
// ----------------------------------------------------------
// 供日志里打印友好名（humanizeStatKey），以及 StatBar 悬停气泡（statHint）。
// ============================================================

/** stat key → 用户可见中文名 */
export const STAT_LABEL: Record<string, string> = {
  wounds: '血量',
  corruption: '腐蚀度',
  insanity: '理智（精神失常）',
  rage: '怒气',
  psychic: '灵能充能',
  psychicCharge: '灵能充能',
  fate: '命运点',
  actionPoints: '行动点',
  faith: '信仰',
  command: '指挥点',
  infamy: '恶名',
  influence: '影响力',
  requisition: '军需',
};

/** 把日志里随便起的 stat key 转成人类看得懂的中文 */
export function humanizeStatKey(stat: string): string {
  if (STAT_LABEL[stat]) return STAT_LABEL[stat];
  if (stat.startsWith('custom:')) {
    const rest = stat.slice('custom:'.length);
    if (rest === 'trim') return '自定义属性精简';
    if (rest.endsWith(':removed'))
      return `自定义属性[${rest.slice(0, -':removed'.length)}]移除`;
    return `自定义·${rest}`;
  }
  if (stat === 'customStats:cleared') return '自定义属性清空';
  return stat;
}

/** 兜底说明，当 StatDisplay 没自带 description 时给一份 */
export function statHint(id: string): string {
  const HINTS: Record<string, string> = {
    wounds: '生命值。归零即昏迷或濒死，长时间得不到救治会触发死亡判定。',
    actionPoints:
      '行动点数。每回合刷新，决定本回合可执行的复杂动作上限（移动、攻击、施法等）。',
    insanity: '理智值。受亚空间扭曲、目睹异端景象会上升；高位会触发心智失常和恐惧反应。',
    psychicCharge:
      '灵能充能。施展超能力的能量储备，过度抽取会引发亚空间反噬（Perils of the Warp）。',
    rage: '怒气。近战伤害与狂暴判定的来源；过高时可能进入失控状态。',
    faith: '信仰。神授奇迹与帝皇加护的判定基础，圣职/姐妹会角色尤其依赖。',
    command: '指挥力。下达战术指令、激励队友、动员 NPC 时使用的资源。',
    corruption: '混沌侵蚀。每点都让你离变异和叛教更近一步；触发突变表的概率随之上升。',
    infamy: '恶名。在异端社会中的影响力，越高越能调动叛逆资源；同时审判庭关注度也上升。',
    fate: '命运点。可消耗以重投关键检定、避免死亡，或在生死关头改写结局。',
    influence: '人脉影响力。调用帝国官僚体系、获取情报、招募 NPC 援军时使用。',
    requisition: '征用配额。可向上级申请装备、运输、增援的预算。',
  };
  return HINTS[id] || '';
}
