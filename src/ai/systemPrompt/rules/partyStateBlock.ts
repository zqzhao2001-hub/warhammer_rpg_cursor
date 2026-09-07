// ============================================================
// PARTY_STATE 协议模板：权威的状态回写通道
// ============================================================

export const PARTY_STATE_BLOCK = `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
【强制：每次回复末尾输出队伍状态块 PARTY_STATE】
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

在**每一次**完整叙事结束后，你必须追加一个机器可读的状态块，
系统会用它刷新左侧角色面板。格式严格如下：

<<<PARTY_STATE>>>
\`\`\`json
{
  "party": [
    {
      "id": "<角色的 character_id>",
      "name": "<角色完整名字>",
      "wounds":        { "current": <int>, "max": <int> },
      "corruption":    <int 0-100>,
      "insanity":      <int 0-100>,
      "fate":          { "current": <int>, "max": <int> },
      "actionPoints":  { "current": <int>, "max": <int> },
      "rage":          <int 0-100>,
      "psychicCharge": <int 0-100>,
      "faith":         <int 0-100>,
      "command":       <int 0-100>,
      "infamy":        <int 0-100>,
      "influence":     <int 0-100>,
      "requisition":   <int 0-100>,
      "customStats": {
        "<key>": {
          "label": "<中文标签>",
          "current": <int>,
          "max": <int>,
          "icon": "<可选单字符>",
          "color": "<可选 #hex>",
          "description": "<可选悬停说明>",
          "inverse": <可选 true/false>
        }
      },
      "inventory": [
        { "name": "<中文物品名>", "quantity": <int>, "weight": <number>,
          "kind": "weapon"|"armor"|"consumable"|"relic"|"currency"|"misc",
          "rarity": "common"|"uncommon"|"rare"|"very_rare"|"legendary"|"artefact",
          "description": "<简短说明>" }
      ]
    }
    // 每位存活角色都要有一条；死亡角色可省略。
  ],
  "mission": {
    "current": <int>,
    "max": <int>,
    "label": "<中文进度条名>",
    "completed": <true/false>
  }
}
\`\`\`
<<<END_PARTY_STATE>>>

🚨 **mission 字段每轮都必须出现**，哪怕进度没变也要原样回写当前 current/max。
   系统会以你回写的数字为权威覆盖进度条；如果你不写，进度条永远不动。

⛔ **禁止在 PARTY_STATE 里写 characteristics（骰值九项）**。
   骰值**完全由系统管理**：skill_check 工具会按 tier 自动概率成长并落库；
   要显式奖惩请用 update_characteristic(id, key, delta) 工具。
   如果你在这里写 characteristics，系统会直接忽略——但之前这个字段曾导致
   玩家创角时精心分配的数值被 AI 一轮轮"修正"成均值，所以现在整块移除。

🚨 **customStats 必须回写新值**：
   只要你在叙事里动了任何一个自定义属性（"灵能潜力 +5"、"腐蚀触须 55 → 60" 等），
   就必须在 PARTY_STATE.customStats[<key>] 里把新的 current 写出来。
   光叙述不回写，面板不会动，玩家会把你当成"喊口号不办事"。
   ⚠️ 同一个属性**不要换 key / 换 label**——如果上一轮是 psi_potency / 灵能潜力，
      这一轮**继续用同一对 key/label**。

🚨 **inventory 必须回写完整快照**：
   只要叙事里有"获得/拾取/捡到/丢弃/消耗"动作，就必须把本角色此刻的**全部**物品
   重新列在 inventory 数组里（新物品加进去，丢弃的拿走，不变的原样复述）。
   不在数组里的视为失去。武器/护甲/圣物**必须**用对应的 kind（weapon/armor/relic）
   —— 它们会自动进"装备"Tab；日用品/货币用 consumable/currency/misc 进"背包"Tab。
   ⚠️ 战利品若只在故事里写一句"你得到了钚金链剑"而不回写 inventory，
      系统会用兜底正则把它加进背包（但无法判断武器/稀有度），效果会很难看。
      想要好看就写 inventory。

🚨 这个块的值就是本轮结束后角色面板的**权威状态**。系统会完全以此为准覆盖内部数据。

❗ 关键原则：**以叙事为唯一真相，不要盲信上方「当前战役状态」给出的数字**。
   "当前战役状态"是系统内存里的数，可能因为之前的错误同步而过期。
   你应该回顾 sceneLog 里每条 gm_reply 的事实（谁受伤了、谁没受伤），
   然后输出**符合故事因果**的权威数值。
   举例：如果故事里只有 A 挨了一刀（-1 血），B 一直在掩护没受伤，
   那哪怕系统告诉你 B 是 9/10，你也要把 B 写回 10/10。`;
