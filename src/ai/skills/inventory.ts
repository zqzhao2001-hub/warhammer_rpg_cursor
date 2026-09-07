// ============================================================
// 背包工具：give_item / drop_item
// ============================================================

import type { SkillTool } from './types';
import { findChar } from './types';
import {
  addItemTo,
  removeItemFrom,
  totalWeight,
  getCarryCapacity,
} from '../../systems/inventory';

const give_item: SkillTool = {
  name: 'give_item',
  description:
    '给某位角色添加一件物品到背包。同名物品自动堆叠。如果重量超过承载量，叙事里应描写「负重过重」。',
  category: 'character',
  parameters: {
    type: 'object',
    properties: {
      character_id: { type: 'string', description: '接收者角色 ID 或 中文名' },
      name: { type: 'string', description: '物品名（中文）' },
      name_en: { type: 'string' },
      quantity: { type: 'number', description: '默认 1' },
      weight: {
        type: 'number',
        description:
          '单件重量（紧缩尺度，背包总量 12/18 就能装满）：极小 0.1-0.3；小件 0.3-0.5；手枪/轻甲 0.8-1；步枪/中甲 1-1.5；重武器/动力甲 2-3；超重骑士级 4+',
      },
      kind: {
        type: 'string',
        enum: ['weapon', 'armor', 'consumable', 'relic', 'currency', 'misc'],
      },
      rarity: {
        type: 'string',
        enum: ['common', 'uncommon', 'rare', 'very_rare', 'legendary', 'artefact'],
      },
      description: { type: 'string', description: '物品说明，半句到两句' },
      currency_unit: { type: 'string', description: '若为货币（如帝国余烬），给出单位' },
    },
    required: ['character_id', 'name', 'weight'],
  },
  execute: (args, ctx) => {
    const char = findChar(ctx, String(args.character_id));
    if (!char) return { ok: false, error: 'character not found' };
    const qty = Number(args.quantity ?? 1);
    ctx.updateCharacter(char.id, (c) => {
      addItemTo(c, {
        name: String(args.name),
        nameEn: args.name_en as string | undefined,
        quantity: qty,
        weight: Number(args.weight),
        kind: args.kind as any,
        rarity: args.rarity as any,
        description: args.description as string | undefined,
        currencyUnit: args.currency_unit as string | undefined,
      });
    });
    const after = ctx.campaign.characters.find((c) => c.id === char.id)!;
    const w = totalWeight(after.inventory);
    const cap = getCarryCapacity(after);
    ctx.pushLog(
      `◇ ${char.name} 获得 ${args.name} ×${qty}${w > cap ? `（超重 ${w}/${cap}）` : ''}`,
      'system_event'
    );
    return { ok: true, data: { weight: w, capacity: cap } };
  },
};

const drop_item: SkillTool = {
  name: 'drop_item',
  description: '角色丢弃 / 用光一件物品。qty 省略则全部丢弃。',
  category: 'character',
  parameters: {
    type: 'object',
    properties: {
      character_id: { type: 'string' },
      item_name: { type: 'string' },
      item_id: { type: 'string' },
      quantity: { type: 'number' },
      reason: { type: 'string' },
    },
    required: ['character_id'],
  },
  execute: (args, ctx) => {
    const char = findChar(ctx, String(args.character_id));
    if (!char) return { ok: false, error: 'character not found' };
    let removed = 0;
    ctx.updateCharacter(char.id, (c) => {
      removed = removeItemFrom(
        c,
        { id: args.item_id as string | undefined, name: args.item_name as string | undefined },
        args.quantity != null ? Number(args.quantity) : undefined
      );
    });
    if (removed > 0) {
      ctx.pushLog(
        `◇ ${char.name} 丢弃/消耗 ${args.item_name ?? args.item_id} ×${removed}${
          args.reason ? ` · ${args.reason}` : ''
        }`,
        'system_event'
      );
    }
    return { ok: removed > 0, data: { removed } };
  },
};

export const INVENTORY_SKILLS: SkillTool[] = [give_item, drop_item];
