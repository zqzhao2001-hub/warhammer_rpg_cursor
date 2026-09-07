// ============================================================
// 战利品 · 叙事兜底同步
// ----------------------------------------------------------
// 当 AI 在叙事里说"获得 X / 拾起 Y / 战利品：Z"却没调 give_item、
// 也没在 PARTY_STATE.inventory 里新增这个物品时，本模块负责
// 把物品名识别出来并写入对应角色的背包。
//
// 设计权衡：
//   - 我们**不**猜重量/类型——没调 give_item 的物品一律
//     kind='misc', weight=1, quantity=1, rarity='common'；
//     这样不会污染重要道具的分类，但至少不会让战利品"消失"。
//   - 命中概率有限：正则只抓明显的"获得/拾取/捡起/战利品"句式；
//     模糊描述仍依赖 PARTY_STATE。
//   - 只给**本轮发言的玩家**补物品，避免给战死/不在场的角色乱加。
// ============================================================

import type { Campaign, Character, InventoryItem } from '../../types';
import { splitByCharacter } from './attribution';

export interface LootPatch {
  character: Character;
  itemName: string;
  quantity: number;
  source: string;
}

// 常见"获得"句式的触发词 —— 用 | 连起来构造一个大正则
const VERB =
  '(?:获得|拾取|拾起|捡到|捡起|捡走|得到|拿到|搜到|取得|获取|收入背包|塞进背包|收入腰包|收进行囊)';

// 物品名的轻度限制：中文 + 英文 + 数字 + 常见标点，1-15 字
// 用"非句读"作为终止：避免抓到整段话
const ITEM_PATTERN = `([\\u4e00-\\u9fa5A-Za-z0-9\\·\\-\\s]{1,15}?)`;

// 抓 "X 个/件/把/双/颗/枚/块/条/瓶/张 Y"
const QTY_SUFFIX = '(?:[×x✕]\\s*(\\d+)|(\\d+)\\s*(?:个|件|把|双|颗|枚|块|条|瓶|张)|×(\\d+))?';

/**
 * 从文本里抽出"获得 X"样式的所有物品名。
 */
function extractLootFromText(text: string): Array<{ name: string; quantity: number }> {
  const hits: Array<{ name: string; quantity: number }> = [];

  // 1) 动词在前："获得 神鹰战斧"、"捡起 三颗信仰图腾"
  const reVerbItem = new RegExp(
    `${VERB}[\\s：:]*${ITEM_PATTERN}${QTY_SUFFIX}(?=[，。、,.\\s;；!！?？"'\\n]|$)`,
    'g'
  );
  for (const m of text.matchAll(reVerbItem)) {
    const name = cleanItemName(m[1]);
    if (!isPlausibleItemName(name)) continue;
    const qty = parseInt(m[2] || m[3] || m[4] || '1', 10);
    hits.push({ name, quantity: Math.max(1, qty) });
  }

  // 2) "战利品：X、Y、Z" 句式
  const reBooty = /战利品\s*[:：]\s*([^\n。]+)/g;
  for (const m of text.matchAll(reBooty)) {
    const parts = m[1].split(/[、,，]/).map((s) => cleanItemName(s));
    for (const p of parts) {
      if (isPlausibleItemName(p)) hits.push({ name: p, quantity: 1 });
    }
  }

  return hits;
}

function cleanItemName(s: string): string {
  return s
    .trim()
    .replace(/^[一二三四五六七八九十百]+\s*/, '') // 去掉开头的"一两三"数量词
    .replace(/[「」『』\[\]【】\<\>《》]/g, '')
    .replace(/^(了|的|个|件|把|双|颗|枚|块|条|瓶|张)\s*/, '')
    .trim();
}

/**
 * 名字看起来像不像一个合理物品 —— 排除"了/到/自己"之类的动词碎片，
 * 以及明显是描述而非物品名的长句。
 */
function isPlausibleItemName(s: string): boolean {
  if (!s) return false;
  if (s.length < 2 || s.length > 15) return false;
  // 纯粹语气/代词，排除
  const BLACKLIST = [
    '自己', '自身', '他人', '对方', '敌人', '我们', '你们', '他们',
    '这一', '那一', '一些', '一点', '一下', '一份', '一次',
    '经验', '信息', '情报', '线索', '消息', '时间', '机会',
    '胜利', '失败', '成功', '奖励', '代价', '信心',
  ];
  if (BLACKLIST.some((b) => s === b)) return false;
  // 含省略号/冒号等像描述：排除
  if (/[…：:—]/.test(s)) return false;
  // 太像一句话（有连续标点或空格）：排除
  if (/[ 　].*[ 　]/.test(s)) return false;
  return true;
}

/**
 * 解析整段叙事，按发言角色分片后抽取每段里的"获得物品"。
 * alreadyHeld 是一个 "charId:itemName 归一化"的集合，用于跳过本轮已经
 * 被 PARTY_STATE 或工具调用处理过的物品。
 */
export function parseLootFromNarrative(
  text: string,
  campaign: Campaign,
  alreadyHeld: Set<string>
): LootPatch[] {
  const out: LootPatch[] = [];
  if (!text) return out;

  const segments = splitByCharacter(text, campaign.characters);

  for (const seg of segments) {
    const { character, body } = seg;
    const loot = extractLootFromText(body);
    for (const l of loot) {
      const normalized = l.name.trim().toLowerCase();
      const touchKey = `${character.id}:loot:${normalized}`;
      if (alreadyHeld.has(touchKey)) continue;
      // 背包里已有同名物品也跳过——它可能是 PARTY_STATE 同步过来的
      const existing = character.inventory?.find(
        (it) => it.name.trim().toLowerCase() === normalized
      );
      if (existing) continue;
      out.push({
        character,
        itemName: l.name,
        quantity: l.quantity,
        source: `"${l.name}" 叙事拾取`,
      });
      alreadyHeld.add(touchKey);
    }
  }

  return out;
}

/**
 * 把 loot 补丁写回角色背包。物品字段一律使用"未分类"默认值：
 * 类型 misc / 重量 1 / 稀有度 common。
 * 需要更精确的信息时，AI 应该使用 give_item 或 PARTY_STATE.inventory。
 */
export function applyLootPatches(
  patches: LootPatch[],
  updateCharacter: (id: string, fn: (c: Character) => void) => void
): LootPatch[] {
  const applied: LootPatch[] = [];
  for (const p of patches) {
    updateCharacter(p.character.id, (c) => {
      if (!c.inventory) c.inventory = [];
      const normalized = p.itemName.trim().toLowerCase();
      const existing = c.inventory.find((it) => it.name.trim().toLowerCase() === normalized);
      if (existing) {
        existing.quantity += p.quantity;
        return;
      }
      const newItem: InventoryItem = {
        id: `it_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: p.itemName,
        quantity: p.quantity,
        weight: 1,
        kind: 'misc',
        rarity: 'common',
        description: '（叙事自动识别，如需精确分类请 AI 重新 give_item）',
        acquiredAt: Date.now(),
      };
      c.inventory.push(newItem);
    });
    applied.push(p);
  }
  return applied;
}
