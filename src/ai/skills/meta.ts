// ============================================================
// 元工具：lookup_lore（真正的 RAG 在 rag.ts）
// ============================================================

import type { SkillTool } from './types';

const lookup_lore: SkillTool = {
  name: 'lookup_lore',
  description: '查询 Lore Bible。返回相关背景片段供 AI 在叙事中引用。',
  category: 'lore',
  parameters: {
    type: 'object',
    properties: {
      topic: {
        type: 'string',
        description: '查询主题，如 "Calixis Sector" "Black Legion" "Adeptus Mechanicus"',
      },
    },
    required: ['topic'],
  },
  execute: () => {
    return { ok: true, data: { info: 'see Lore Bible' } };
  },
};

export const META_SKILLS: SkillTool[] = [lookup_lore];
