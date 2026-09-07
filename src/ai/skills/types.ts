// ============================================================
// 技能 / 工具调用相关类型
// ============================================================

import type { Campaign, Character } from '../../types';

export type ToolArguments = Record<string, unknown>;

export interface SkillTool {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, any>;
    required?: string[];
  };
  /** 执行函数，返回给 AI 下一轮的结构化结果 */
  execute: (args: ToolArguments, ctx: SkillContext) => Promise<ToolResult> | ToolResult;
  category:
    | 'dice'
    | 'character'
    | 'combat'
    | 'psychic'
    | 'generation'
    | 'narrative'
    | 'lore'
    | 'ui'
    | 'meta';
}

export interface SkillContext {
  campaign: Campaign;
  updateCampaign: (fn: (c: Campaign) => void) => void;
  updateCharacter: (id: string, fn: (c: Character) => void) => void;
  pushLog: (content: string, type?: string, metadata?: Record<string, unknown>) => void;
  uiEffects: UIEffectHandlers;
}

export interface UIEffectHandlers {
  shakeScreen: (intensity: number) => void;
  visualEffect: (effect: string) => void;
  playSound: (id: string) => void;
  switchTheme: (theme: string) => void;
}

export interface ToolResult {
  ok: boolean;
  data?: Record<string, unknown>;
  error?: string;
  publicDisplay?: string;
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: ToolArguments;
}

export interface AIResponse {
  content: string;
  toolCalls: ToolCall[];
  finishReason?: string;
}

export interface AIMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  name?: string;
  tool_call_id?: string;
  tool_calls?: Array<{
    id: string;
    type: 'function';
    function: { name: string; arguments: string };
  }>;
}

/** 在角色列表中根据 id 或中文名查找 */
export function findChar(ctx: SkillContext, idOrName: string): Character | undefined {
  return (
    ctx.campaign.characters.find((c) => c.id === idOrName) ||
    ctx.campaign.characters.find((c) => c.name === idOrName)
  );
}
