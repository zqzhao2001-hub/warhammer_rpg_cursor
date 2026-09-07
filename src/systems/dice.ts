// ============================================================
// 骰子与判定系统 (Dark Heresy 2e D100 风格)
// ============================================================

import type { CheckTier, Characteristics, DiceRollResult, SkillCheckResult } from '../types';

// ============================================================
// 五档判定 & 骰值上限
// ----------------------------------------------------------
// 本作对 DH2e 原规则做了两处扩展：
//   1. 骰值最大 200（原版封 99）—— 允许 GM 通过 update_characteristic
//      将角色培养到 100+ 乃至接近神话的水准；超 100 后 roll > target
//      几乎不成立，于是只剩"大成功 / 大失败"两个极端。
//   2. 引入 "再掷一次"(reroll) 档 —— |roll − target| ≤ CHECK_REROLL_BAND
//      的擦边结果，会自动再掷一次，取二次结果（二次不再触发 reroll）。
// ============================================================
export const CHARACTERISTIC_MAX = 200;
export const CHARACTERISTIC_MIN = 1;
export const CHECK_REROLL_BAND = 5; // 擦边 ±5 触发再掷一次
export const CHECK_CRIT_BAND = 10; // ≤10 即 01-10 大成功区
export const CHECK_FUMBLE_BAND = 91; // ≥91 即 91-00 大失败区

// ============================================================
// 骰值成长 / 衰退概率池
// ----------------------------------------------------------
// 每次 skill_check 拿到 tier 后，系统按这里的分布再掷一次"成长骰"，
// 决定被检定的那项骰值本次 delta。特性：
//   - 成功大多轻微（+1 为主），也可能不变；
//   - 大成功必涨，中位 +5~+6，偶尔 +10；
//   - 失败大多不变，偶尔 -1~-3；
//   - 大失败必降，中位 -3。
// 这样玩家感受到的成长是"努力会带来回报，但不是必然"。
// 调整分布时只改下面的数组即可。
// ============================================================
export type CheckTierForDelta =
  | 'critical_success'
  | 'success'
  | 'failure'
  | 'critical_failure';

type DeltaWeight = { delta: number; weight: number };

const DELTA_DISTRIBUTION: Record<CheckTierForDelta, DeltaWeight[]> = {
  critical_success: [
    { delta: 3, weight: 5 },
    { delta: 4, weight: 15 },
    { delta: 5, weight: 25 },
    { delta: 6, weight: 25 },
    { delta: 7, weight: 15 },
    { delta: 8, weight: 10 },
    { delta: 9, weight: 3 },
    { delta: 10, weight: 2 },
  ],
  success: [
    // 约 75% 的成功会带来正向成长，让玩家"每次检定都能感到变强一点"
    { delta: 0, weight: 25 },
    { delta: 1, weight: 40 },
    { delta: 2, weight: 22 },
    { delta: 3, weight: 10 },
    { delta: 4, weight: 3 },
  ],
  failure: [
    // 失败多数无事，偶尔小挫折，不让玩家失败了就心态崩
    { delta: 0, weight: 55 },
    { delta: -1, weight: 30 },
    { delta: -2, weight: 12 },
    { delta: -3, weight: 3 },
  ],
  critical_failure: [
    { delta: -1, weight: 10 },
    { delta: -2, weight: 25 },
    { delta: -3, weight: 30 },
    { delta: -4, weight: 20 },
    { delta: -5, weight: 10 },
    { delta: -6, weight: 5 },
  ],
};

/**
 * 按 tier 在权重池里掷一颗"成长骰"。
 * 返回的 delta 尚未 clamp（调用方需再 clamp 到 [1, 200] 区间内）。
 */
export function rollCharacteristicDeltaForTier(tier: CheckTierForDelta): number {
  const pool = DELTA_DISTRIBUTION[tier];
  const total = pool.reduce((a, p) => a + p.weight, 0);
  let r = Math.random() * total;
  for (const entry of pool) {
    r -= entry.weight;
    if (r <= 0) return entry.delta;
  }
  return pool[pool.length - 1].delta;
}

export function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function rollDie(sides: number): number {
  return randInt(1, sides);
}

/**
 * 解析骰公式: "1d100", "2d10", "3d6+2", "1d10-1"
 */
export function rollFormula(formula: string): DiceRollResult {
  const match = formula.replace(/\s/g, '').match(/^(\d+)d(\d+)([+-]\d+)?$/i);
  if (!match) throw new Error(`骰公式无效: ${formula}`);
  const count = parseInt(match[1], 10);
  const sides = parseInt(match[2], 10);
  const modifier = match[3] ? parseInt(match[3], 10) : 0;
  const rolls: number[] = [];
  for (let i = 0; i < count; i++) rolls.push(rollDie(sides));
  const total = rolls.reduce((a, b) => a + b, 0);
  return {
    formula,
    rolls,
    total,
    modifier,
    final: total + modifier,
    timestamp: Date.now(),
  };
}

export function rollD100(): number {
  return rollDie(100);
}

export function rollD10(): number {
  return rollDie(10);
}

/**
 * 给一颗掷出的 d100 + 目标值定档。
 *   - allowReroll=false 时禁用"再掷一次"档（二次检定使用），
 *     擦边结果会退化为普通成功/失败。
 */
export function classifyCheck(
  roll: number,
  target: number,
  allowReroll: boolean
): CheckTier {
  const success = roll <= target;
  if (success && roll <= CHECK_CRIT_BAND) return 'critical_success';
  if (!success && roll >= CHECK_FUMBLE_BAND) return 'critical_failure';
  if (allowReroll && Math.abs(roll - target) <= CHECK_REROLL_BAND) return 'reroll';
  return success ? 'success' : 'failure';
}

/**
 * Dark Heresy 2e 风格技能检定（五档扩展版）
 * 目标值 = 属性值 + 技能等级 + 修正（允许上限 200，便于高阶角色培养）
 * 掷 d100：
 *   - ≤10 且 ≤ target  ⇒ 大成功 (critical_success)
 *   - ≥91 且 > target   ⇒ 大失败 (critical_failure)
 *   - |roll−target| ≤5  ⇒ 再掷一次 (reroll) —— 系统立即自动补一掷
 *                         第二掷的 tier 会覆盖到 final；不再触发 reroll
 *   - 其它 ≤target      ⇒ 成功
 *   - 其它 >target      ⇒ 失败
 * 每 10 点差额 = 1 个成功等级 (Degrees of Success)。
 */
export function skillCheck(
  characteristic: keyof Characteristics,
  target: number,
  options: {
    skill?: string;
    modifier?: number;
    characterName?: string;
  } = {}
): SkillCheckResult {
  const { skill, modifier = 0, characterName = 'Unknown' } = options;
  // 目标值允许 1-200，超 100 后 d100 几乎必过（仅剩大成功/大失败两极）
  const adjustedTarget = Math.max(
    CHARACTERISTIC_MIN,
    Math.min(CHARACTERISTIC_MAX, target + modifier)
  );
  const firstRoll = rollD100();
  let tier = classifyCheck(firstRoll, adjustedTarget, true);

  let roll = firstRoll;
  let initialRoll: number | undefined;
  let wasRerolled = false;
  if (tier === 'reroll') {
    // 擦边：自动补一掷，二次结果定档（不再触发 reroll）
    initialRoll = firstRoll;
    roll = rollD100();
    tier = classifyCheck(roll, adjustedTarget, false);
    wasRerolled = true;
  }

  const success =
    tier === 'critical_success' || tier === 'success';
  let degreesOfSuccess: number;
  if (success) {
    degreesOfSuccess = Math.floor((adjustedTarget - roll) / 10) + 1;
  } else {
    degreesOfSuccess = -(Math.floor((roll - adjustedTarget) / 10) + 1);
  }

  const isCritical = tier === 'critical_success';
  const isFumble = tier === 'critical_failure';

  return {
    character: characterName,
    characteristic,
    skill,
    target: adjustedTarget,
    roll,
    success,
    degreesOfSuccess,
    isCritical,
    isFumble,
    tier,
    initialRoll,
    wasRerolled,
  };
}

export interface DifficultyModifier {
  label: string;
  modifier: number;
}

export const DIFFICULTY_TABLE: DifficultyModifier[] = [
  { label: '小孩子都会 (Trivial)', modifier: 60 },
  { label: '简单 (Easy)', modifier: 40 },
  { label: '例行 (Routine)', modifier: 20 },
  { label: '寻常 (Ordinary)', modifier: 10 },
  { label: '挑战 (Challenging)', modifier: 0 },
  { label: '困难 (Difficult)', modifier: -10 },
  { label: '艰难 (Hard)', modifier: -20 },
  { label: '极难 (Very Hard)', modifier: -30 },
  { label: '神迹 (Hellish)', modifier: -60 },
];

/**
 * 义怒 (Righteous Fury)：近战/射击掷出 10 时继续掷一次，可叠加。
 */
export function righteousFury(sides = 10): { rolls: number[]; total: number } {
  const rolls: number[] = [];
  let current = rollDie(sides);
  rolls.push(current);
  while (current === sides) {
    current = rollDie(sides);
    rolls.push(current);
  }
  return { rolls, total: rolls.reduce((a, b) => a + b, 0) };
}

/**
 * 亚空间危险表 (Perils of the Warp) - 精简版 D100 表
 */
export interface PerilEntry {
  range: [number, number];
  name: string;
  effect: string;
  severity: 1 | 2 | 3 | 4 | 5;
}

export const PERILS_TABLE: PerilEntry[] = [
  { range: [1, 10], name: '亚空间闪烁', effect: '灵能者灵光闪烁，暂无实际效果。', severity: 1 },
  { range: [11, 20], name: '低语', effect: '灵能者听到远方低语，获得 1 点腐蚀度。', severity: 1 },
  { range: [21, 30], name: '感情溢出', effect: '附近所有人有 50% 概率被激发情绪（愤怒/恐惧/渴望）。', severity: 2 },
  { range: [31, 40], name: '电气风暴', effect: '附近电子设备全部短路 1d10 轮。', severity: 2 },
  { range: [41, 50], name: '腐蚀光环', effect: '灵能者及 5 米内获得 1d5 点腐蚀度。', severity: 3 },
  { range: [51, 60], name: '反射伤害', effect: '灵能者自身承受施法力量等级×2 的伤害。', severity: 3 },
  { range: [61, 70], name: '灵能盲', effect: '灵能者失去灵能 1d10 小时。', severity: 3 },
  { range: [71, 80], name: '恶魔眼', effect: '灵能者长出第三只眼（小变异），看得见亚空间。', severity: 4 },
  { range: [81, 85], name: '低阶恶魔具现', effect: '立即召唤 1 只 Lesser Daemon，敌对态度。', severity: 4 },
  { range: [86, 90], name: '亚空间喷发', effect: '灵能者自爆，10 米内所有生物承受严重伤害。', severity: 4 },
  { range: [91, 95], name: '恶魔附体', effect: '灵能者被恶魔附身（WP 检定 -30）。', severity: 5 },
  { range: [96, 98], name: '亚空间裂口', effect: '场景附近形成一个小型亚空间裂口，持续 1d10 轮。', severity: 5 },
  { range: [99, 99], name: 'Gellar 场崩溃', effect: '如果在星舰上，整艘船的 Gellar 力场受损。', severity: 5 },
  { range: [100, 100], name: '众神注视', effect: '四位混沌神之一（GM 决定）亲自注视灵能者，永久赐予印记。', severity: 5 },
];

export function rollPerilOfWarp(modifier = 0): PerilEntry {
  const roll = Math.max(1, Math.min(100, rollD100() + modifier));
  return (
    PERILS_TABLE.find((p) => roll >= p.range[0] && roll <= p.range[1]) ||
    PERILS_TABLE[0]
  );
}

/**
 * 变异检定（简化版）
 */
export interface MutationEntry {
  severity: 'minor' | 'major' | 'gift' | 'spawn';
  name: string;
  effect: string;
}

export const MUTATION_TABLE: MutationEntry[] = [
  { severity: 'minor', name: '金属手指', effect: '一只手变成金属，永久 +1 武器技能但失去精细触觉。' },
  { severity: 'minor', name: '额外眼睛', effect: '额头或颈后长出小眼睛，Per +5，但 Fel -10。' },
  { severity: 'minor', name: '颜色变异', effect: '皮肤或头发变成不自然的颜色。' },
  { severity: 'minor', name: '尖牙', effect: '获得天然近战武器（咬击 1d5 伤害）。' },
  { severity: 'minor', name: '鳞片', effect: '皮肤覆盖鳞片，Toughness +3。' },
  { severity: 'major', name: '触手替换', effect: '一条手臂被触手替换，S +5 但无法使用工具。' },
  { severity: 'major', name: '双头', effect: '长出第二颗头，可能有独立人格（触发精神失常）。' },
  { severity: 'major', name: '蹄足', effect: '双腿变成兽蹄，Ag +5 但无法穿普通靴子。' },
  { severity: 'major', name: '翅膀', effect: '背部长出可飞行的翅膀。' },
  { severity: 'gift', name: '恐虐赠礼：血怒', effect: '陷入战斗狂热时免疫恐惧，但不能撤退。' },
  { severity: 'gift', name: '奸奇赠礼：预知', effect: '每日一次，可重投任意检定。' },
  { severity: 'gift', name: '纳垢赠礼：疫疠之体', effect: '免疫疾病与毒素，对他人散发腐臭。' },
  { severity: 'gift', name: '色孽赠礼：诱惑之声', effect: 'Fel +10，但所有对话被亚空间窥视。' },
  { severity: 'spawn', name: '混沌卵化', effect: '角色永久丧失理智，变成血肉畸形的混沌卵。游戏对该角色终结。' },
];

export function rollMutation(severity?: MutationEntry['severity']): MutationEntry {
  const pool = severity ? MUTATION_TABLE.filter((m) => m.severity === severity) : MUTATION_TABLE;
  return pool[randInt(0, pool.length - 1)];
}

/**
 * 精神失常表（部分）
 */
export const MENTAL_DISORDERS = [
  { name: '偏执狂 (Paranoia)', desc: '对所有人都持怀疑态度，Fel -10。' },
  { name: '恐惧症 (Phobia)', desc: '对某种事物极度恐惧（GM 指定）。' },
  { name: '夸大妄想 (Megalomania)', desc: '过度自信，常常低估风险。' },
  { name: '多重人格 (Multiple Personality)', desc: '战斗中可能切换人格。' },
  { name: '僵直症 (Catatonia)', desc: '极端压力下完全僵住。' },
  { name: '解离 (Dissociation)', desc: '偶尔失忆，GM 可夺取角色 1 轮控制权。' },
  { name: '妄想 (Delusions)', desc: '相信某些不存在的事实。' },
  { name: '幻觉 (Hallucinations)', desc: '看到不存在的事物。' },
  { name: '嗜血 (Bloodlust)', desc: '战斗后需要 WP 检定才能停手。' },
  { name: '异教冲动 (Heretical Urges)', desc: '偶尔渴望尝试禁忌。' },
];

export function rollMentalDisorder() {
  return MENTAL_DISORDERS[randInt(0, MENTAL_DISORDERS.length - 1)];
}
