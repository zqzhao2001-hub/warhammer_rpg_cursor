// ============================================================
// AI GM Skills 聚合入口
// ----------------------------------------------------------
// 想加新技能？在对应领域文件里新建一个 SkillTool，
// 然后把它 push 进那个领域的数组即可；这里不需要改。
// ============================================================

import type { SkillTool } from './types';
import { DICE_SKILLS } from './dice';
import { CHARACTER_SKILLS } from './character';
import { PSYCHIC_SKILLS } from './psychic';
import { INVENTORY_SKILLS } from './inventory';
import { INTEL_SKILLS } from './intel';
import { MISSION_SKILLS } from './mission';
import { NARRATIVE_SKILLS } from './narrative';
import { UI_SKILLS } from './ui';
import { META_SKILLS } from './meta';

export const SKILLS: SkillTool[] = [
  ...DICE_SKILLS,
  ...CHARACTER_SKILLS,
  ...PSYCHIC_SKILLS,
  ...NARRATIVE_SKILLS,
  ...UI_SKILLS,
  ...INVENTORY_SKILLS,
  ...INTEL_SKILLS,
  ...MISSION_SKILLS,
  ...META_SKILLS,
];

export function getToolDefinitions(): SkillTool[] {
  return SKILLS;
}

export function findSkill(name: string): SkillTool | undefined {
  return SKILLS.find((s) => s.name === name);
}

export type {
  SkillTool,
  SkillContext,
  UIEffectHandlers,
  ToolArguments,
  ToolResult,
  ToolCall,
  AIMessage,
  AIResponse,
} from './types';
