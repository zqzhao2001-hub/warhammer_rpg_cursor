// ============================================================
// Party State Sync · 入口
// ----------------------------------------------------------
// 左侧角色面板的"权威同步通道"：
// 每次 GM 回复末尾会带一段 PARTY_STATE JSON，这里负责抽取、
// 解析、应用到角色，并把块从显示文本里剥离。
// 比纯叙事回扫（narrativeSync）更准确也更稳定。
// ============================================================

export { PARTY_STATE_BEGIN, PARTY_STATE_END } from './types';
export type {
  PartyStateEntry,
  MissionPatch,
  AppliedChange,
} from './types';

export { extractPartyState, stripPartyStateForStreaming } from './extract';
export { applyPartyState } from './applyCharacter';
export {
  applyMissionPatch,
  parseMissionProgressFromNarrative,
} from './applyMission';
