// ============================================================
// 核心类型定义
// ============================================================

// ---------- 时代 ----------
export type EraId =
  | 'war_in_heaven'
  | 'age_of_strife'
  | 'great_crusade'
  | 'horus_heresy'
  | 'scouring'
  | 'nova_terra'
  | 'age_of_apostasy'
  | 'age_of_imperium'
  | 'thirteenth_black_crusade'
  | 'era_indomitus'
  | 'dark_imperium_late'
  | 'sandbox';

export interface Era {
  id: EraId;
  name: string;
  nameEn: string;
  year: string;
  tagline: string;
  description: string;
  mood: 'mythic' | 'survival' | 'heroic' | 'tragic' | 'political' | 'gothic' | 'classic' | 'apocalyptic' | 'dark';
  availableFactions: FactionId[];
  themeColor: 'gold' | 'blood' | 'warp' | 'void';
}

// ---------- 阵营 ----------
export type FactionId =
  // Imperium
  | 'adeptus_astartes'
  | 'astra_militarum'
  | 'adeptus_mechanicus'
  | 'inquisition'
  | 'adepta_sororitas'
  | 'adeptus_custodes'
  | 'sisters_of_silence'
  | 'officio_assassinorum'
  | 'grey_knights'
  | 'deathwatch'
  | 'scholastica_psykana'
  | 'ecclesiarchy'
  | 'adeptus_arbites'
  | 'rogue_traders'
  // Chaos
  | 'chaos_space_marines'
  | 'chaos_daemons'
  | 'lost_and_the_damned'
  | 'chaos_knights'
  // Xenos
  | 'asuryani'
  | 'drukhari'
  | 'harlequins'
  | 'ynnari'
  | 'orks'
  | 'necrons'
  | 'tau_empire'
  | 'tyranids'
  | 'genestealer_cults'
  | 'leagues_of_votann'
  // Special
  | 'necrontyr'
  | 'old_ones'
  | 'thunder_warriors'
  | 'solar_auxilia'
  | 'human_federation';

export interface Faction {
  id: FactionId;
  name: string;
  nameEn: string;
  alignment: 'imperium' | 'chaos' | 'xenos' | 'neutral';
  tagline: string;
  description: string;
  availableEras: EraId[];
  subfactions?: string[];
  careers: CareerId[];
  themeColor: string;
  speechStyle: string;
}

// ---------- 职业 ----------
export type CareerId = string;

export interface Career {
  id: CareerId;
  name: string;
  nameEn: string;
  faction: FactionId;
  role: 'warrior' | 'psyker' | 'tech' | 'social' | 'stealth' | 'leader' | 'fanatic' | 'pilot';
  description: string;
  startingSkills: string[];
  startingTalents: string[];
  startingEquipment: string[];
  characteristicBonuses: Partial<Characteristics>;
  isPsyker?: boolean;
}

// ---------- 属性 (Dark Heresy 2e 九大属性) ----------
export interface Characteristics {
  ws: number; // Weapon Skill 武器技能
  bs: number; // Ballistic Skill 弹道技能
  s: number; // Strength 力量
  t: number; // Toughness 韧性
  ag: number; // Agility 敏捷
  int: number; // Intelligence 智力
  per: number; // Perception 感知
  wp: number; // Willpower 意志
  fel: number; // Fellowship 魅力
}

export const CHARACTERISTIC_NAMES: Record<keyof Characteristics, { zh: string; en: string }> = {
  ws: { zh: '武器技能', en: 'Weapon Skill' },
  bs: { zh: '弹道技能', en: 'Ballistic Skill' },
  s: { zh: '力量', en: 'Strength' },
  t: { zh: '韧性', en: 'Toughness' },
  ag: { zh: '敏捷', en: 'Agility' },
  int: { zh: '智力', en: 'Intelligence' },
  per: { zh: '感知', en: 'Perception' },
  wp: { zh: '意志', en: 'Willpower' },
  fel: { zh: '魅力', en: 'Fellowship' },
};

// ---------- 难度 ----------
export type DifficultyId = 'easy' | 'normal' | 'hard' | 'lethal';

export interface Difficulty {
  id: DifficultyId;
  name: string;
  nameEn: string;
  tagline: string;
  rewindCharges: number;
  description: string;
  enemyMultiplier: number;
  corruptionMultiplier: number;
  xpMultiplier: number;
}

export const DIFFICULTIES: Difficulty[] = [
  {
    id: 'easy',
    name: '巢都平民',
    nameEn: 'Hive Worlder',
    tagline: '亚空间很仁慈',
    rewindCharges: 10,
    description: '10 次回溯机会。适合初次接触跑团的新兵。敌人较弱，腐蚀度积累缓慢。',
    enemyMultiplier: 0.75,
    corruptionMultiplier: 0.5,
    xpMultiplier: 0.8,
  },
  {
    id: 'normal',
    name: '帝国卫队',
    nameEn: 'Imperial Guard',
    tagline: '为了帝皇与金星',
    rewindCharges: 5,
    description: '5 次回溯机会。标准跑团体验，平衡难度。',
    enemyMultiplier: 1.0,
    corruptionMultiplier: 1.0,
    xpMultiplier: 1.0,
  },
  {
    id: 'hard',
    name: '阿斯塔特',
    nameEn: 'Astartes',
    tagline: '死亡即是解脱',
    rewindCharges: 3,
    description: '3 次回溯机会。英雄难度。敌人强大，腐蚀度迅速积累，但奖励翻倍。',
    enemyMultiplier: 1.5,
    corruptionMultiplier: 1.5,
    xpMultiplier: 1.5,
  },
  {
    id: 'lethal',
    name: '禁卫军',
    nameEn: 'Custodes',
    tagline: '金色的孤独',
    rewindCharges: 1,
    description: '仅 1 次回溯机会。无双模式。面对毁天灭地的威胁，大多数人会死在第一幕。',
    enemyMultiplier: 2.0,
    corruptionMultiplier: 2.0,
    xpMultiplier: 2.0,
  },
];

// ---------- 角色 ----------
export interface Character {
  id: string;
  name: string;
  faction: FactionId;
  career: CareerId;
  era: EraId;
  characteristics: Characteristics;
  wounds: { current: number; max: number };
  fatePoints: { current: number; max: number };
  corruption: number; // 0-100, 每 10 触发变异检定
  insanity: number; // 0-100, 每 10 触发恐惧检定
  influence: number; // 审判庭人脉
  requisition: number; // 军需征调
  infamy: number; // 混沌恶名
  xp: { total: number; unspent: number };
  skills: Record<string, number>;
  talents: string[];
  equipment: string[];
  psychicPowers?: string[];
  mutations: Mutation[];
  disorders: MentalDisorder[];
  /** 行动点，每回合消耗行动 */
  actionPoints?: { current: number; max: number };
  /** 怒气值 0-100（战士、WAAAGH!、混沌战士）*/
  rage?: number;
  /** 灵能充能 0-100（灵能者、天使、混沌术士）*/
  psychicCharge?: number;
  /** 信仰值 0-100（战斗修女、教会执法官）*/
  faith?: number;
  /** 指挥点 0-100（指挥官、船长、大君）*/
  command?: number;
  /**
   * AI 在剧情中临时赋予的自定义属性。键名由 AI 生成（英文 snake_case 优先），
   * 会在左侧面板作为额外条目显示。
   * 整个角色（固有 + 自定义）最多展示 10 条。
   */
  customStats?: Record<string, CustomStat>;
  /** 背包物品列表 */
  inventory?: InventoryItem[];
  /** 承载上限（重量单位任意，与物品 weight 对齐） */
  carryCapacity?: number;
  /**
   * 获得的情报/线索。独立于物品栏，不占重量，数量不设硬限（显示上限 20 条）。
   */
  intel?: IntelEntry[];
  background?: string;
  portraitUrl?: string;
  deathLog?: DeathLog;
  inheritedFrom?: string; // 经验之书的 id
}

/**
 * 自定义属性条。键名（如 "infection_level"）做唯一 id，
 * label 是给玩家看的中文标签。
 */
export interface CustomStat {
  /** 给玩家看的中文名，例如"沼泽感染度" */
  label: string;
  /** 英文对应（可选，用作外语对照） */
  labelEn?: string;
  /** 当前值 */
  current: number;
  /** 上限（通常 100，自由设定） */
  max: number;
  /** 单字符图标（emoji 或符号），可选 */
  icon?: string;
  /** 条的颜色（CSS），可选 */
  color?: string;
  /** 鼠标悬停时显示的说明 */
  description?: string;
  /** 若为 true，数值越高越危险（反向显示） */
  inverse?: boolean;
}

/**
 * 背包物品。不存在"自动堆叠"——同名物品通过 quantity 累积。
 * weight 为单件重量；总占用 = weight * quantity。
 */
export interface InventoryItem {
  id: string;
  /** 玩家可读的中文名，例如"精工锁子甲" */
  name: string;
  nameEn?: string;
  /** 数量 */
  quantity: number;
  /** 单件重量（抽象单位：小物品 1、武器 3、铠甲 8、重装备 15+） */
  weight: number;
  /** 种类：武器/护甲/消耗/信物/货币/杂物 */
  kind?: 'weapon' | 'armor' | 'consumable' | 'relic' | 'currency' | 'misc';
  /** 稀有度 */
  rarity?: 'common' | 'uncommon' | 'rare' | 'very_rare' | 'legendary' | 'artefact';
  /** 说明（鼠标悬停/点击展开） */
  description?: string;
  /** 持有者：'party' 表示公用，或指定角色 id */
  holder?: string;
  icon?: string;
  /** 添加时刻（用于 FIFO 排序或显示） */
  acquiredAt: number;
  /** 若是货币，枚举：帝国余烬（Throne Gelt）/ 混沌荣誉币 等 */
  currencyUnit?: string;

  // ─── 武器字段（kind==='weapon' 时使用） ─────────────────────────
  /** 伤害骰式，如 "1d10+2"、"2d10+4" */
  damage?: string;
  /** 伤害类型：冲击 / 撕裂 / 爆破 / 能量 / 激光 / 亚空间 */
  damageType?: 'impact' | 'rending' | 'explosive' | 'energy' | 'las' | 'warp';
  /** 穿甲值 */
  penetration?: number;
  /** 射程：近战填"近战"，远程如"30m" */
  range?: string;
  /**
   * 武器特性（Dark Heresy Qualities），每项一字描述。
   * 例：["撕裂", "精准"]、["劈砍", "动力"]
   */
  qualities?: string[];

  // ─── 护甲字段（kind==='armor' 时使用） ─────────────────────────
  /** 护甲值 AP */
  armorPoints?: number;
  /** 覆盖部位，如 ["全身"]、["胸腹", "手臂"] */
  armorLocations?: string[];

  // ─── 耐久（通用于 weapon / armor / relic） ────────────────────
  /**
   * 耐久（抽象 0-100；0 时不再提供伤害/防御加成，需要修复）。
   * 武器大战后 -5~-15；护甲挨打后 -1~-10；未参战不掉耐久。
   */
  durability?: { current: number; max: number };
}

/**
 * 情报/线索/发现。不占重量，数量不设硬限。
 * 胜利归档时会被清空（玩家从零开始下一局的线索）。
 */
export interface IntelEntry {
  id: string;
  /** 简短标题，一眼能看懂 */
  title: string;
  /** 完整内容/线索说明 */
  content: string;
  /** 来源：NPC 名 / 地点 / 事件 */
  source?: string;
  /** 标签分类：线索/坐标/密码/知识/名单/其它 */
  category?: 'clue' | 'coord' | 'cipher' | 'lore' | 'contact' | 'misc';
  /** 重要度 */
  importance?: 'low' | 'medium' | 'high' | 'critical';
  recordedAt: number;
}

export interface Mutation {
  id: string;
  name: string;
  severity: 'minor' | 'major' | 'gift' | 'spawn';
  description: string;
  effect: string;
  chaosGod?: 'khorne' | 'tzeentch' | 'nurgle' | 'slaanesh' | 'undivided';
}

export interface MentalDisorder {
  id: string;
  name: string;
  type: string;
  description: string;
}

// ---------- 战役 ----------
export interface Campaign {
  id: string;
  name: string;
  era: EraId;
  sector: string;
  difficulty: DifficultyId;
  playerCount: number;
  missionType: MissionType;
  hostileFaction: FactionId[];
  tone: CampaignTone;
  createdAt: number;
  updatedAt: number;
  characters: Character[];
  sceneLog: SceneEntry[];
  currentSceneIndex: number;
  rewindCharges: number;
  rewindUsed: number;
  snapshots: Snapshot[];
  worldState: WorldState;
  inheritedLegacy?: TomeOfLegacy;
  status: 'active' | 'victory' | 'death' | 'abandoned';
  /** 当前回合编号，从 1 开始。每位存活角色每轮各有 1 次行动机会。 */
  currentRound?: number;
  /** 本轮已行动的角色 ID 列表。全员行动后 GM 结算并进入下一轮。 */
  actedThisRound?: string[];
  /**
   * 任务进度：玩家行动推进 current，直到达到 max 判定"任务圆满"。
   * 通常 max = 100。不同 missionType 的 max 与目标名称不同，但面板上统一显示。
   */
  missionProgress?: MissionProgress;
}

export interface MissionProgress {
  /** 当前数值 */
  current: number;
  /** 完成阈值，默认 100 */
  max: number;
  /** 面板上显示的标签。如"探索值""歼灭进度""调查强度"等 */
  label: string;
  labelEn?: string;
  /** 任务完成时给玩家看的一句祝词 */
  victoryLine?: string;
}

export type MissionType =
  | 'investigation'
  | 'warzone'
  | 'exploration'
  | 'heist'
  | 'diplomacy'
  | 'exterminatus'
  | 'survival'
  | 'rescue'
  | 'assassination';

export type CampaignTone = 'grimdark_horror' | 'heroic' | 'political' | 'action' | 'mystery' | 'pulp';

export interface WorldState {
  chaosIncursionLevel: number; // 0-100
  imperiumAttention: number; // 0-100 审判庭关注度
  warpStormLevel: number; // 0-100 亚空间风暴
  flags: Record<string, boolean | number | string>;
  knownNpcs: Npc[];
  discoveredLocations: Location[];
  heresyWatchCount: number; // 彩蛋用
  easterEggsTriggered: string[];
}

export interface Npc {
  id: string;
  name: string;
  faction: FactionId;
  role: string;
  disposition: 'ally' | 'neutral' | 'hostile' | 'unknown';
  description: string;
  alive: boolean;
}

export interface Location {
  id: string;
  name: string;
  type: string;
  description: string;
  sector?: string;
}

// ---------- 场景 & 回溯 ----------
export interface SceneEntry {
  id: string;
  timestamp: number;
  type: 'narration' | 'player_action' | 'system_event' | 'dice_roll' | 'gm_reply' | 'skill_use';
  speaker?: string;
  content: string;
  metadata?: Record<string, unknown>;
}

export interface Snapshot {
  id: string;
  sceneIndex: number;
  timestamp: number;
  label: string; // 玩家可读的时间点名
  campaignState: string; // 序列化后的 campaign（不含 snapshots 自身）
}

// ---------- 骰子 & 判定 ----------
export interface DiceRollResult {
  formula: string;
  rolls: number[];
  total: number;
  modifier: number;
  final: number;
  timestamp: number;
}

/**
 * 检定结果的五档分类。
 *   - critical_success 大成功：roll ≤ 10 且 ≤ 目标值
 *   - success         成功：   roll ≤ 目标值（非大成功/非擦边）
 *   - reroll          再掷一次：|roll − 目标值| ≤ 5 的擦边档；系统自动再掷一次
 *                              取第二次的结果，二次结果不再触发 reroll
 *   - failure         失败：   roll > 目标值（非大失败/非擦边）
 *   - critical_failure 大失败：roll ≥ 91 且 > 目标值
 * 大成功给额外奖励，大失败给额外惩罚，AI 应当在叙事里显式区分五档反馈。
 */
export type CheckTier =
  | 'critical_success'
  | 'success'
  | 'reroll'
  | 'failure'
  | 'critical_failure';

export interface SkillCheckResult {
  character: string;
  characteristic: keyof Characteristics;
  skill?: string;
  target: number;
  roll: number;
  success: boolean;
  degreesOfSuccess: number; // 正数成功等级，负数失败等级
  isCritical: boolean; // 01-10 大成功, 91-00 大失败
  isFumble: boolean;
  tier: CheckTier;
  /** 擦边档被自动 reroll 时，第一掷的点数会记录到这里（供叙事） */
  initialRoll?: number;
  /** 是否已经历过一次 reroll（避免嵌套重试） */
  wasRerolled?: boolean;
  narration?: string;
}

// ---------- 死亡 & 经验之书 ----------
export interface DeathLog {
  cause: string;
  killedBy: string;
  lastWords: string;
  timestamp: number;
  finalCorruption: number;
  finalInsanity: number;
  sceneIndex: number;
}

export interface TomeOfLegacy {
  id: string;
  characterName: string;
  faction: FactionId;
  career: CareerId;
  era: EraId;
  epitaph: string; // AI 生成的墓志铭
  deeds: string[]; // 生前事迹
  mutations: Mutation[]; // 终末时的变异
  relics: string[]; // 保留的遗物
  xpBequeathed: number; // 遗留 XP
  corruptionTaint: number; // 污染印记（影响继承）
  insanityScar: number; // 精神创伤
  fateEpithet: string; // AI 生成的称号
  createdAt: number;
  campaignId: string;
  /**
   * 胜利归档条目（而不是死亡）。包含完整快照，可供下一场战役"招募已成名英雄"。
   * 如果为 undefined 就是普通死亡条目（旧行为）。
   */
  victorySnapshot?: VictorySnapshot;
}

/**
 * 胜利归档：完整保留角色属性、技能、天赋、变异（荣光而非诅咒）、失常（战斗痕迹）、
 * 经验、命运点。**清空**背包/情报——下一场战役从零开始搜集装备。
 */
export interface VictorySnapshot {
  characterId: string;
  characteristics: Characteristics;
  wounds: { current: number; max: number };
  fatePoints: { current: number; max: number };
  corruption: number;
  insanity: number;
  infamy: number;
  influence: number;
  requisition: number;
  xp: { total: number; unspent: number };
  skills: Record<string, number>;
  talents: string[];
  equipment: string[];
  psychicPowers?: string[];
  mutations: Mutation[];
  disorders: MentalDisorder[];
  actionPoints?: { current: number; max: number };
  rage?: number;
  psychicCharge?: number;
  faith?: number;
  command?: number;
  customStats?: Record<string, CustomStat>;
  /** 完成时的战役名，用于"功勋栏"展示 */
  campaignName: string;
  missionLabel: string;
  completedAt: number;
}
