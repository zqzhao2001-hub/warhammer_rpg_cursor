// ============================================================
// 兼容层：技能集已拆分到 ./skills/*
// 保留此文件以避免破坏旧的 import 路径。
// ============================================================

export { SKILLS, getToolDefinitions, findSkill } from './skills/index';
export type {
  SkillTool,
  SkillContext,
  UIEffectHandlers,
  ToolArguments,
  ToolResult,
  ToolCall,
  AIMessage,
  AIResponse,
} from './skills/index';
