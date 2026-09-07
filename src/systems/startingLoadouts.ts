// ============================================================
// 按阵营返回 "可玩角色出生时背包里应该有什么"
// ----------------------------------------------------------
// 每位新角色至少一把武器 + 一套护甲；能装备的默认 100 耐久、常见稀有度；
// 特殊阵营额外带一件象征物或消耗品（弹药包/信仰圣物）。
//
// 返回的是**模板**：调用侧需要再为每条分配 `id` 与 `acquiredAt`。
// ============================================================

import type { FactionId, InventoryItem } from '../types';

type StartingItem = Omit<InventoryItem, 'id' | 'acquiredAt'>;

/**
 * 全局重量缩放因子：loadouts 表里的 raw weight 是按"DH2e 尺度"写的，
 * 这里统一乘以这个因子塞进物品。把 12（动力甲）压到 3，4（爆弹枪）压到 1，
 * 目标是**10~20 件普通物品就能塞满背包**（配合 defaultCarryCapacity 12/18）。
 *
 * 如果后续想给玩家更宽敞的背包，把这个因子调小就行，不必逐条改数据。
 */
export const WEIGHT_UNIT_FACTOR = 0.25;

function scaleWeight(raw: number): number {
  const scaled = raw * WEIGHT_UNIT_FACTOR;
  return Math.max(0.1, Math.round(scaled * 10) / 10);
}

/**
 * 按稀有度给"刚出厂/刚到手"的装备一个合理的耐久下限。
 * 越稀有的装备通常保养越好、传承越干净；常见制式装备多经征调流转，会旧一些。
 * 两次骰值取较大 → 略偏高端，避免太多破烂起步。
 */
const RARITY_DURABILITY_FLOOR: Record<NonNullable<InventoryItem['rarity']>, number> = {
  common: 60,
  uncommon: 70,
  rare: 78,
  very_rare: 84,
  legendary: 90,
  artefact: 93,
};

export function rollStartingDurability(
  rarity: InventoryItem['rarity'] = 'common'
): { current: number; max: number } {
  const max = 100;
  const floor = RARITY_DURABILITY_FLOOR[rarity ?? 'common'] ?? 65;
  // take the greater of two rolls → 往上偏，但不会死贴 100
  const rolls = [0, 1].map(() => floor + Math.floor(Math.random() * (max - floor + 1)));
  const current = Math.max(...rolls);
  return { current, max };
}

/**
 * 每个阵营的出生包。没有显式列出的阵营会走 `defaultImperialKit`。
 */
const LOADOUTS: Partial<Record<FactionId, StartingItem[]>> = {
  // ── Astartes 家族：动力甲 + 爆弹枪 + 链锯剑 ─────────────────
  adeptus_astartes: astartesKit('爆弹枪', '链锯剑', '动力甲', '医护徽章'),
  deathwatch: astartesKit('死亡守望爆弹枪', '克劳剑', '动力甲', '异形狩猎日志'),
  grey_knights: astartesKit('神力爆弹枪', '神力力剑', '光环铠甲', '净化圣盐'),
  adeptus_custodes: astartesKit('卫士刃爆弹枪', '卫士长枪', '奥拉克铠甲', '王座徽章'),
  chaos_space_marines: [
    weapon('混沌爆弹枪', '1d10+5', 'explosive', 4, '60m', ['撕裂', '可怕'], 'uncommon', 4),
    weapon('混沌链锯剑', '1d10+3', 'rending', 3, '近战', ['撕裂', '诅咒'], 'uncommon', 4),
    armor('腐化动力甲', 7, ['全身'], 'uncommon', 10,
      '被混沌神祇触摸过的陶钢；偶尔低语。'),
    misc('八芒星护符', 1, 'relic', 'rare',
      '刻有混沌八芒星的黑铁坠，佩戴者抗干扰灵能意志。'),
  ],
  thunder_warriors: astartesKit('MkI 爆弹枪', '雷鸣战锤', '雷电铠甲', '王座印记'),

  // ── 星界军 & 古代同位 ────────────────────────────────────
  astra_militarum: [
    weapon('激光步枪', '1d10+3', 'energy', 0, '100m', ['可靠'], 'common', 3),
    weapon('作战匕首', '1d5+1', 'rending', 0, '近战', [], 'common', 0.5),
    armor('防爆装甲', 4, ['胸腹', '手臂'], 'common', 6),
    consumable('弹匣（激光）', 3, 0.3, '激光步枪可更换电池，每块 30 发充能。'),
  ],
  solar_auxilia: [
    weapon('太阳辅助队步枪', '1d10+2', 'energy', 1, '120m', ['可靠', '精准'], 'uncommon', 3.5),
    weapon('作战匕首', '1d5+1', 'rending', 0, '近战', [], 'common', 0.5),
    armor('太阳辅助队板甲', 5, ['胸腹', '手臂', '腿部'], 'uncommon', 8),
  ],
  human_federation: [
    weapon('脉冲突击步枪', '1d10+3', 'energy', 2, '80m', ['连发'], 'common', 3),
    armor('联邦防护服', 3, ['全身'], 'common', 4),
  ],

  // ── 机械教 ───────────────────────────────────────────
  adeptus_mechanicus: [
    weapon('电弧手枪', '1d10+2', 'energy', 2, '15m', ['对机械 +3'], 'uncommon', 1.5),
    weapon('动力伺服爪', '1d10+6', 'rending', 4, '近战', ['动力'], 'uncommon', 4),
    armor('机械僧袍与整合装甲', 5, ['全身'], 'common', 7,
      '机械支撑外骨骼；兼顾神学职务。'),
    misc('数据盘', 1, 'misc', 'common', '存储万机神默示录片段。'),
  ],

  // ── 审判庭 / 特工 ────────────────────────────────────
  inquisition: [
    weapon('热熔手枪', '1d10+4', 'energy', 7, '10m', ['融毁'], 'rare', 3),
    weapon('动力剑', '1d10+5', 'energy', 6, '近战', ['动力', '均衡'], 'rare', 3),
    armor('精工角质甲', 6, ['全身'], 'rare', 8, '审判庭定制甲；轻便、护全身。'),
    misc('审判玫瑰徽记', 1, 'relic', 'very_rare',
      '审判官权杖上的标志；向帝国臣民出示时可调动一切资源。'),
  ],
  rogue_traders: [
    weapon('定制自动手枪', '1d10+2', 'impact', 0, '30m', ['精准'], 'uncommon', 1),
    weapon('祖传动力剑', '1d10+5', 'energy', 6, '近战', ['动力'], 'rare', 3),
    armor('华丽角质甲', 6, ['胸腹', '手臂'], 'uncommon', 7),
    misc('纹章契印', 1, 'relic', 'rare', '授权状在手，一界合法。'),
  ],
  officio_assassinorum: [
    weapon('精确狙击枪', '1d10+3', 'energy', 3, '250m', ['精准', '静音'], 'very_rare', 4),
    weapon('单子刀', '1d10+2', 'rending', 2, '近战', ['精准'], 'rare', 1),
    armor('合成面料', 4, ['全身'], 'rare', 3,
      '暗杀局特制潜行服；贴身柔韧、吸音。'),
  ],
  adeptus_arbites: [
    weapon('执法霰弹枪', '1d10+4', 'impact', 0, '30m', ['惊怖'], 'uncommon', 4),
    weapon('冲击警棍', '1d10+3', 'impact', 0, '近战', ['震晕'], 'common', 2),
    armor('治安铠甲', 5, ['全身'], 'common', 7),
  ],

  // ── 修女 / 教会 ─────────────────────────────────────
  adepta_sororitas: [
    weapon('战地爆弹枪', '1d10+5', 'explosive', 4, '60m', ['神圣'], 'uncommon', 4),
    weapon('链锯剑', '1d10+3', 'rending', 3, '近战', ['撕裂'], 'common', 4),
    armor('修会动力甲', 7, ['全身'], 'uncommon', 10),
    misc('圣油瓶', 1, 'consumable', 'common', '战前以涂抹武器祈圣。'),
  ],
  ecclesiarchy: [
    weapon('激光手枪', '1d10+2', 'energy', 0, '30m', ['可靠'], 'common', 1),
    weapon('巨型链锯剑', '2d10+4', 'rending', 5, '近战', ['撕裂', '必须双手'], 'uncommon', 8),
    armor('教士圣袍', 3, ['全身'], 'common', 4),
    misc('皇帝肖像徽', 1, 'relic', 'uncommon', '持之可在临终前加 1 点信仰。'),
  ],
  scholastica_psykana: [
    weapon('自动手枪', '1d10+2', 'impact', 0, '20m', [], 'common', 1),
    armor('灵能院袍服', 3, ['全身'], 'common', 3),
    misc('灵能聚焦水晶', 1, 'relic', 'rare', '让所有灵能检定 +10。'),
  ],
  sisters_of_silence: [
    weapon('缄默爆弹枪', '1d10+5', 'explosive', 4, '60m', ['反灵能'], 'rare', 4),
    weapon('处决巨剑', '2d10+4', 'rending', 4, '近战', ['双手'], 'rare', 7),
    armor('缄默姐妹甲', 6, ['全身'], 'rare', 9, '女性拒绝灵能沾染的铠甲。'),
  ],

  // ── 混沌（低阶） ─────────────────────────────────────
  chaos_daemons: [
    weapon('恶魔爪', '1d10+4', 'warp', 4, '近战', ['诅咒'], 'rare', 0,
      '恶魔之躯生出的天然武器——无需携带。'),
    armor('恶魔之躯', 5, ['全身'], 'rare', 0, '实体由亚空间能量凝成；无重量。'),
  ],
  lost_and_the_damned: [
    weapon('简陋自动步枪', '1d10+3', 'impact', 0, '60m', ['卡壳倾向'], 'common', 3),
    weapon('劣质斩刀', '1d10+1', 'rending', 0, '近战', [], 'common', 2),
    armor('破旧防弹服', 2, ['胸腹'], 'common', 3),
    misc('混沌符文石', 1, 'relic', 'common', '刻着模糊的八芒星；持续散发不安气息。'),
  ],
  chaos_knights: [
    weapon('骑士级巨炮', '3d10+6', 'explosive', 8, '250m', ['巨型', '爆炸'], 'rare', 0),
    weapon('骑士级近战链锯', '3d10+8', 'rending', 6, '近战', ['巨型'], 'rare', 0),
    armor('堕化骑士机甲', 10, ['全身'], 'rare', 0, '驾驶席与骑士机甲融为一体。'),
  ],

  // ── 艾尔达系 ────────────────────────────────────────
  asuryani: [
    weapon('羽刃步枪', '1d10+2', 'rending', 3, '80m', ['精准', '扇形扫射'], 'uncommon', 1.5),
    weapon('能量剑', '1d10+4', 'energy', 6, '近战', ['动力', '均衡'], 'uncommon', 2),
    armor('灵魂石甲', 6, ['全身'], 'uncommon', 5, '轻质外骨骼，内嵌灵魂石。'),
    misc('灵魂石', 1, 'relic', 'very_rare', '承载战死同胞的灵魂，必须归还灵族。'),
  ],
  drukhari: [
    weapon('碎片步枪', '1d10+2', 'rending', 2, '60m', ['剧毒'], 'uncommon', 2),
    weapon('苦痛刀', '1d10+3', 'rending', 3, '近战', ['剧毒', '精准'], 'rare', 1),
    armor('卡巴拉战装', 4, ['全身'], 'uncommon', 3),
  ],
  harlequins: [
    weapon('哈莱昆之吻', '1d10+5', 'rending', 5, '近战', ['血吸', '精准'], 'very_rare', 1,
      '指尖装置，刺穿目标抽取脑髓。'),
    weapon('修里根手枪', '1d10+2', 'rending', 2, '20m', ['精准'], 'uncommon', 1),
    armor('宇宙跑者服', 5, ['全身'], 'rare', 3, '彩色全息幕甲，刺激时会模糊轮廓。'),
  ],
  ynnari: [
    weapon('死神步枪', '1d10+3', 'rending', 3, '100m', ['精准'], 'rare', 2),
    weapon('死神剑', '1d10+5', 'energy', 6, '近战', ['动力', '虚空'], 'rare', 3),
    armor('伊尼亚德甲', 6, ['全身'], 'rare', 5),
  ],

  // ── 绿皮 ───────────────────────────────────────────
  orks: [
    weapon('爆矢枪', '2d10+2', 'impact', 1, '20m', ['粗暴', '爆炸'], 'common', 4),
    weapon('劈砍斧', '1d10+5', 'rending', 2, '近战', ['撕裂', '粗暴'], 'common', 3),
    armor('厚甲', 4, ['胸腹'], 'common', 6, '随手铆在身上的金属片。'),
    misc('战吼哨', 1, 'misc', 'common', '一吹全场都开战——包括盟友。'),
  ],

  // ── 死灵 / 太阳 ──────────────────────────────────────
  necrons: [
    weapon('高斯剥离枪', '1d10+4', 'energy', 4, '60m', ['剥离'], 'rare', 3),
    weapon('逐战巨镰', '2d10+5', 'energy', 8, '近战', ['双手', '动力'], 'rare', 6),
    armor('活体金属', 8, ['全身'], 'rare', 0, '不死之躯自我修复；无独立耐久。'),
  ],
  necrontyr: [
    weapon('古塔霄炎枪', '1d10+3', 'energy', 3, '60m', [], 'rare', 3),
    weapon('塔霄战斧', '1d10+4', 'rending', 3, '近战', [], 'rare', 3),
    armor('血肉与陶钢', 5, ['全身'], 'rare', 6),
  ],
  tau_empire: [
    weapon('脉冲步枪', '1d10+3', 'energy', 2, '120m', ['精准'], 'common', 3),
    armor('泰族作战装甲', 5, ['全身'], 'common', 6),
    misc('翻译徽章', 1, 'misc', 'common', '能把哥特语即时翻译为泰语。'),
  ],
  tyranids: [
    weapon('生体尖爪', '1d10+5', 'rending', 4, '近战', ['撕裂', '自生'], 'rare', 0),
    armor('几丁质硬壳', 6, ['全身'], 'rare', 0, '天然生成的硬壳；无独立耐久。'),
  ],
  genestealer_cults: [
    weapon('矿用自动步枪', '1d10+3', 'impact', 0, '80m', [], 'common', 3),
    weapon('第三臂刺钳', '1d10+4', 'rending', 2, '近战', ['撕裂', '突袭'], 'uncommon', 0),
    armor('矿工连体服', 2, ['胸腹', '腿部'], 'common', 3),
  ],
  leagues_of_votann: [
    weapon('爆矢霰弹枪', '1d10+4', 'explosive', 3, '30m', ['惊怖'], 'uncommon', 4),
    weapon('能量战锤', '1d10+6', 'impact', 5, '近战', ['动力', '双手'], 'uncommon', 6),
    armor('沃坦重甲', 7, ['全身'], 'uncommon', 10),
  ],

  // ── 神话阵营 ────────────────────────────────────────
  old_ones: [
    weapon('星舞之杖', '1d10+6', 'warp', 5, '近战', ['动力', '超验'], 'legendary', 2),
    armor('星纹长袍', 6, ['全身'], 'legendary', 3, '星辰的纹路随心跳流转。'),
  ],
};

/**
 * 获取某阵营的默认出生包。未登记的阵营退到帝国普通士兵包。
 */
export function getStartingLoadout(faction: FactionId): InventoryItem[] {
  const tpl = LOADOUTS[faction] ?? defaultImperialKit();
  const now = Date.now();
  return tpl.map((it, i) => ({
    ...it,
    id: `start_${now}_${i}_${Math.random().toString(36).slice(2, 6)}`,
    acquiredAt: now,
  }));
}

// ───────── Helpers：快捷构造 InventoryItem 模板 ──────────

function weapon(
  name: string,
  damage: string,
  damageType: NonNullable<InventoryItem['damageType']>,
  penetration: number,
  range: string,
  qualities: string[],
  rarity: NonNullable<InventoryItem['rarity']>,
  weight: number,
  description?: string
): StartingItem {
  return {
    name,
    quantity: 1,
    weight: scaleWeight(weight),
    kind: 'weapon',
    rarity,
    damage,
    damageType,
    penetration,
    range,
    qualities,
    durability: rollStartingDurability(rarity),
    description,
  };
}

function armor(
  name: string,
  armorPoints: number,
  armorLocations: string[],
  rarity: NonNullable<InventoryItem['rarity']>,
  weight: number,
  description?: string
): StartingItem {
  return {
    name,
    quantity: 1,
    weight: scaleWeight(weight),
    kind: 'armor',
    rarity,
    armorPoints,
    armorLocations,
    durability: rollStartingDurability(rarity),
    description,
  };
}

function misc(
  name: string,
  quantity: number,
  kind: NonNullable<InventoryItem['kind']>,
  rarity: NonNullable<InventoryItem['rarity']>,
  description?: string
): StartingItem {
  return {
    name,
    quantity,
    weight: scaleWeight(0.2),
    kind,
    rarity,
    description,
  };
}

function consumable(
  name: string,
  quantity: number,
  weight: number,
  description?: string
): StartingItem {
  return {
    name,
    quantity,
    weight: scaleWeight(weight),
    kind: 'consumable',
    rarity: 'common',
    description,
  };
}

/**
 * 星际战士通用套件（爆弹枪 + 近战 + 动力甲 + 一个可选配件）。
 * 各分章的名字不同，但数值一致；稀有度按动力甲存世推高一档。
 */
function astartesKit(
  boltName: string,
  meleeName: string,
  armorName: string,
  accessory: string
): StartingItem[] {
  return [
    weapon(boltName, '1d10+5', 'explosive', 4, '60m', ['惊怖'], 'uncommon', 4,
      '阿斯塔特制式爆弹枪；自主击发弹。'),
    weapon(meleeName, '1d10+3', 'rending', 3, '近战', ['撕裂'], 'uncommon', 4),
    armor(armorName, 8, ['全身'], 'rare', 12,
      '陶钢动力甲；持续供能，大战后需要由技术军医重新校准。'),
    misc(accessory, 1, 'relic', 'uncommon'),
  ];
}

/**
 * 当一个阵营没有显式登记时的兜底：帝国普通凡人士兵。
 */
function defaultImperialKit(): StartingItem[] {
  return [
    weapon('激光手枪', '1d10+2', 'energy', 0, '30m', ['可靠'], 'common', 1),
    weapon('作战匕首', '1d5+1', 'rending', 0, '近战', [], 'common', 0.5),
    armor('防爆马甲', 3, ['胸腹'], 'common', 4),
  ];
}
