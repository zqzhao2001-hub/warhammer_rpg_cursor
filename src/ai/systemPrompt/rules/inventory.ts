// ============================================================
// 背包（inventory）同步规则
// ============================================================

export const INVENTORY_RULES = `━━ 背包（inventory）同步规则 ━━
PARTY_STATE 的每个角色可以追加 "inventory" 字段，**值是该角色此刻全部物品的完整快照**。

【武器 / 护甲 / 圣物 必须带数值】（决定面板"装备"Tab 显示的战斗信息）：

"inventory": [
  // ▶ 武器：damage 必填；damageType 选 impact/rending/explosive/energy/las/warp；
  //        penetration 为穿甲；range 远程填 "80m" 近战填 "近战"；
  //        qualities 是中文 1-2 字词条（"撕裂" "动力" "精准" 等）；
  //        durability 是 { current, max }（磨损 -5~-15/大战后）。
  { "name": "爆弹枪", "quantity": 1, "weight": 4, "kind": "weapon", "rarity": "uncommon",
    "damage": "1d10+5", "damageType": "explosive", "penetration": 4, "range": "60m",
    "qualities": ["撕裂", "惊怖"],
    "durability": { "current": 92, "max": 100 },
    "description": "阿斯塔特制式爆弹枪；自主击发弹。" },

  // ▶ 护甲：armorPoints 为 AP，armorLocations 列出覆盖部位；
  //        durability 同上，挨打后 -1~-10。
  { "name": "动力甲", "quantity": 1, "weight": 12, "kind": "armor", "rarity": "rare",
    "armorPoints": 8, "armorLocations": ["全身"],
    "durability": { "current": 85, "max": 100 } },

  // ▶ 圣物/杂物/消耗品/货币按原简化格式即可
  { "name": "蒲福干粮", "quantity": 3, "weight": 0.5, "kind": "consumable", "rarity": "common" },
  { "name": "帝国余烬", "quantity": 120, "weight": 0, "kind": "currency",
    "currencyUnit": "throne gelt" }
]

🚨 【角色隔离绝不破坏】：
   每位角色的 inventory 是**私人物品**，绝对不要把角色 A 的武器/护甲写进角色 B 的 inventory！
   你可以叙事里写"A 把枪抛给 B"，但必须在 PARTY_STATE 里同时：
   - 从 A 的 inventory 移除该物品
   - 在 B 的 inventory 新增该物品（若有耐久就一起复制过来）
   千万不要让同一把武器同时出现在两人的清单里。负重也因此相互隔离。

🚨 【耐久必须动态维护】：
   - 出生装备的耐久**并非 100/100**——系统按稀有度已随机了一个偏高的起始值
     （常见 60-100，传奇 90-100）。读本角色当前 durability.current 为准。
   - 第一次叙事时，你也可以根据角色背景微调耐久（±10）来凸显个性：
     例如"这把链锯剑传了三代、齿口崩了一块 (durability.current=65)"，
     或"这套动力甲刚翻修完，咆哮着出厂 (durability.current=98)"。
     修改方式：把新值写进 PARTY_STATE.inventory[*].durability.current 即可。
   - 激烈战斗后：武器 -5~-15，护甲 -1~-10
   - 没参战 / 只是威吓：不掉耐久
   - 被冠军级目标击打 / 近接格挡：额外 -5~-10
   - 修复 / 保养：+10~+30；机械僧或技术军医专业修复可一次恢复到 100
   - 耐久 0 时，叙事里该武器"卡壳/刃崩"，战斗数值视为无效，直到修好
   不要一直维持 100/100——那会让"装备保养"这件事彻底失去意义。

🚨 【数值与叙事对齐】：
   - 当叙事描述"动力剑劈开陶钢"时 → 武器 qualities 应含"动力"，damage ≥ 1d10+4
   - 当叙事描述"子弹打不穿他的护甲"时 → armorPoints 应大于敌方 penetration
   - 数值模糊时以阵营制式武器为参照（Astartes 爆弹枪 1d10+5 爆破 / 动力甲 AP8）

• 规则：PARTY_STATE.inventory 不出现的旧物品视为"已丢失/已消耗"被移除。
• **重量规格（按 "10-20 件物品装满背包" 的紧缩尺度）**：
  - 极小（护符/弹匣/钱币/数据碎片）：**0.1-0.3**
  - 小件（手枪/匕首/圣油瓶/干粮）：**0.3-0.5**
  - 中件（步枪/近战剑/轻甲/长袍）：**0.8-1.2**
  - 大件（爆弹枪/链锯剑/中甲/动力剑）：**1.0-1.5**
  - 重装（动力甲/重武器/双手巨剑）：**2.0-3.0**
  - 超重（骑士级/机甲部件）：**4+**
  背包承载量：凡人 ≈ 12，动力甲级 ≈ 18。按上面的尺度，10-20 件普通物品会塞满。
• **不要再用 DH2e 原版重量（动力甲 12、爆弹枪 4...）**，那套数字对应旧版本、过大。
• 允许叙事里获得物品而只通过 PARTY_STATE 同步（不必总调 give_item）；但获得 / 丢弃
  关键装备时建议同时调工具以产生系统日志。
• 若整个背包应清空，传 "inventory": null。
• 角色 carryCapacity（承载量）固定；超重时描写「移动迟缓」并/或 update_action_points delta=-1。`;
