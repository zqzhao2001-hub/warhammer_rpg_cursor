// ============================================================
// missionType / tone 中文显示标签
// ============================================================

export function getMissionLabel(m: string): string {
  const map: Record<string, string> = {
    investigation: '调查 (Investigation)',
    warzone: '战区 (Warzone)',
    exploration: '探索 (Exploration)',
    heist: '劫掠 (Heist)',
    diplomacy: '外交 (Diplomacy)',
    exterminatus: '灭绝令 (Exterminatus)',
    survival: '生存 (Survival)',
    rescue: '营救 (Rescue)',
    assassination: '暗杀 (Assassination)',
  };
  return map[m] ?? m;
}

export function getToneLabel(t: string): string {
  const map: Record<string, string> = {
    grimdark_horror: '严酷恐怖 (Grimdark Horror)',
    heroic: '英雄史诗 (Heroic)',
    political: '政治阴谋 (Political)',
    action: '硬核动作 (Action)',
    mystery: '神秘解谜 (Mystery)',
    pulp: '肉感冒险 (Pulp)',
  };
  return map[t] ?? t;
}
