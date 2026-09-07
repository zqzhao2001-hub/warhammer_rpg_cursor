// ============================================================
// 情报（intel）同步规则
// ============================================================

export const INTEL_RULES = `━━ 情报（intel）同步规则 ━━
同理，"intel" 是该角色当前已掌握的情报完整快照：
"intel": [
  { "title": "黑港坐标", "content": "…", "source": "NPC · 老爬墙", "category": "coord", "importance": "high" }
]
• title 10 字以内；content 用于详情面板；category ∈ {clue|coord|cipher|lore|contact|misc}。
• 情报被证伪就从数组里去掉；整体清空传 null。`;
