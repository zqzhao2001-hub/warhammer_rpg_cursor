// ============================================================
// Party State Sync · 共用类型 & 常量
// ============================================================

import type { Characteristics, CustomStat, InventoryItem, IntelEntry } from '../../types';

export const PARTY_STATE_BEGIN = '<<<PARTY_STATE>>>';
export const PARTY_STATE_END = '<<<END_PARTY_STATE>>>';

export interface PartyStateEntry {
  id?: string;
  name?: string;
  wounds?: { current?: number; max?: number };
  corruption?: number;
  insanity?: number;
  actionPoints?: { current?: number; max?: number };
  rage?: number;
  psychicCharge?: number;
  faith?: number;
  command?: number;
  infamy?: number;
  influence?: number;
  requisition?: number;
  fate?: { current?: number; max?: number };
  /**
   * 九项骰值 (DH2e 扩展版 · max 200)。
   * 省略 = 本轮没变；传对象时逐字段 clamp 到 [1, 200]。
   * AI 应按角色成长节奏每轮仅微调（中位数 ±3）。
   */
  characteristics?: Partial<Characteristics>;
  /**
   * AI 自定义属性。键 = 唯一 id（英文 snake_case），值 = 属性描述。
   * 传空对象 {} 清空；传 null 保留原值。
   */
  customStats?: Record<string, Partial<CustomStat> | null> | null;
  /**
   * 背包完整快照。AI 传"这位角色此刻背包里有什么"。
   * null = 清空背包；省略 = 不改动。
   * 每一项至少要有 name 和 weight；id 可选（新物品会自动生成）。
   */
  inventory?: Array<Partial<InventoryItem> & { name: string; weight: number }> | null;
  /**
   * 情报完整快照。规则同 inventory。
   */
  intel?: Array<Partial<IntelEntry> & { title: string; content: string }> | null;
}

export interface MissionPatch {
  current?: number;
  max?: number;
  label?: string;
  labelEn?: string;
  victoryLine?: string;
  /** 若 AI 宣称任务达成，可在 JSON 里写 completed:true */
  completed?: boolean;
}

export interface AppliedChange {
  characterId: string;
  characterName: string;
  stat: string;
  before: number;
  after: number;
}
