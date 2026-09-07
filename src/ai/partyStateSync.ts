// ============================================================
// 兼容层：partyStateSync 已拆分到 ./partyStateSync/*
// 保留此文件以避免破坏旧的 import 路径。
// ============================================================

export {
  PARTY_STATE_BEGIN,
  PARTY_STATE_END,
  extractPartyState,
  stripPartyStateForStreaming,
  applyPartyState,
  applyMissionPatch,
  parseMissionProgressFromNarrative,
} from './partyStateSync/index';
export type {
  PartyStateEntry,
  MissionPatch,
  AppliedChange,
} from './partyStateSync/index';
