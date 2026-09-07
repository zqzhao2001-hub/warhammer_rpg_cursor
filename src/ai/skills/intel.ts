// ============================================================
// 情报工具：log_intel / remove_intel
// ============================================================

import type { SkillTool } from './types';
import { findChar } from './types';
import { addIntelTo, removeIntelFrom } from '../../systems/inventory';

const log_intel: SkillTool = {
  name: 'log_intel',
  description:
    '把一条情报/线索/发现记到该角色的情报栏（不占重量）。适用于：密码、坐标、嫌犯名单、古代知识片段等。',
  category: 'narrative',
  parameters: {
    type: 'object',
    properties: {
      character_id: { type: 'string' },
      title: { type: 'string', description: '10 字以内的短标题' },
      content: { type: 'string', description: '完整内容，可以长' },
      source: { type: 'string', description: '来源：NPC 名 / 地点 / 事件' },
      category: { type: 'string', enum: ['clue', 'coord', 'cipher', 'lore', 'contact', 'misc'] },
      importance: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
    },
    required: ['character_id', 'title', 'content'],
  },
  execute: (args, ctx) => {
    const char = findChar(ctx, String(args.character_id));
    if (!char) return { ok: false, error: 'character not found' };
    ctx.updateCharacter(char.id, (c) => {
      addIntelTo(c, {
        title: String(args.title),
        content: String(args.content),
        source: args.source as string | undefined,
        category: args.category as any,
        importance: args.importance as any,
      });
    });
    ctx.pushLog(`✎ 情报入档 · ${char.name}：${args.title}`, 'system_event');
    return { ok: true };
  },
};

const remove_intel: SkillTool = {
  name: 'remove_intel',
  description: '移除一条情报（因为它被证伪、过时或被遗忘）',
  category: 'narrative',
  parameters: {
    type: 'object',
    properties: {
      character_id: { type: 'string' },
      title: { type: 'string' },
      intel_id: { type: 'string' },
      reason: { type: 'string' },
    },
    required: ['character_id'],
  },
  execute: (args, ctx) => {
    const char = findChar(ctx, String(args.character_id));
    if (!char) return { ok: false, error: 'character not found' };
    let ok = false;
    ctx.updateCharacter(char.id, (c) => {
      ok = removeIntelFrom(c, {
        id: args.intel_id as string | undefined,
        title: args.title as string | undefined,
      });
    });
    if (ok) {
      ctx.pushLog(
        `✎ ${char.name} 的情报被移除：${args.title ?? args.intel_id}${
          args.reason ? ` · ${args.reason}` : ''
        }`,
        'system_event'
      );
    }
    return { ok };
  },
};

export const INTEL_SKILLS: SkillTool[] = [log_intel, remove_intel];
