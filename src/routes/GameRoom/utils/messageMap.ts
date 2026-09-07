// ============================================================
// SceneEntry → AIMessage 的转换
// ----------------------------------------------------------
// 发给 AI 的上下文里，player_action / gm_reply / 其他各自有不同角色。
// ============================================================

import type { SceneEntry } from '../../../types';
import type { AIMessage } from '../../../ai/skills';

export function mapSceneToMessage(e: SceneEntry): AIMessage {
  if (e.type === 'player_action') {
    return {
      role: 'user',
      content: `[玩家${e.speaker ? ` ${e.speaker}` : ''}]: ${e.content}`,
    };
  }
  if (e.type === 'gm_reply') {
    return { role: 'assistant', content: e.content };
  }
  return { role: 'system', content: `[系统]: ${e.content}` };
}
