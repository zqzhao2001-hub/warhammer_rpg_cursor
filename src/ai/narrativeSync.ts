// ============================================================
// 兼容层：narrativeSync 已拆分到 ./narrativeSync/*
// 保留此文件以避免破坏旧的 import 路径。
//
// ⚠️ 重要：只要 narrativeSync/index.ts 新增导出，这里都得同步转发，
// 否则 Vite 会按 Node 解析规则优先吃这个 .ts 文件（而不是同名目录下的
// index.ts），导致运行时找不到新导出的符号，页面直接白屏。
// ============================================================

export {
  parseNarrativeChanges,
  applyPatches,
  parseCustomStatChanges,
  applyCustomStatPatches,
  parseLootFromNarrative,
  applyLootPatches,
} from './narrativeSync/index';
export type {
  AppliedChange,
  SyncResult,
  CustomStatPatch,
  LootPatch,
} from './narrativeSync/index';
