// ============================================================
// 存档系统 (Save Slot System)
// ----------------------------------------------------------
// 独立于 Zustand 自动持久化的显式存档槽。
// 玩家可以手动创建多个存档，随时载入。
// 存储在 localStorage，无数量上限（实际上最多 50 个以防爆）。
// ============================================================

import type { Campaign } from '../types';

const SAVE_KEY = 'throne_shadow_saves_v1';
const MAX_SAVES = 50;

export interface SaveSlot {
  id: string;
  name: string; // 玩家可自定义
  createdAt: number;
  updatedAt: number;
  campaign: Campaign;
  /** 存档预览摘要 */
  summary: SaveSummary;
}

export interface SaveSummary {
  campaignName: string;
  eraName: string;
  sector: string;
  difficulty: string;
  currentScene: number;
  totalScenes: number;
  characterNames: string[];
  aliveCount: number;
  deadCount: number;
  rewindRemaining: number;
  status: Campaign['status'];
}

function buildSummary(campaign: Campaign): SaveSummary {
  return {
    campaignName: campaign.name,
    eraName: campaign.era,
    sector: campaign.sector,
    difficulty: campaign.difficulty,
    currentScene: campaign.currentSceneIndex,
    totalScenes: campaign.sceneLog.length,
    characterNames: campaign.characters.map((c) => c.name),
    aliveCount: campaign.characters.filter((c) => !c.deathLog).length,
    deadCount: campaign.characters.filter((c) => !!c.deathLog).length,
    rewindRemaining: campaign.rewindCharges - campaign.rewindUsed,
    status: campaign.status,
  };
}

export function listSaves(): SaveSlot[] {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as SaveSlot[];
  } catch {
    return [];
  }
}

function writeAll(saves: SaveSlot[]): void {
  localStorage.setItem(SAVE_KEY, JSON.stringify(saves.slice(0, MAX_SAVES)));
}

/**
 * 创建新存档槽。
 */
export function createSave(campaign: Campaign, name?: string): SaveSlot {
  const now = Date.now();
  const slot: SaveSlot = {
    id: `save_${now}_${Math.random().toString(36).slice(2, 8)}`,
    name: name || `${campaign.name} · 场景 ${campaign.currentSceneIndex + 1}`,
    createdAt: now,
    updatedAt: now,
    campaign: deepClone(campaign),
    summary: buildSummary(campaign),
  };
  const saves = listSaves();
  saves.unshift(slot);
  writeAll(saves);
  return slot;
}

/**
 * 覆盖已有存档。
 */
export function updateSave(id: string, campaign: Campaign, name?: string): SaveSlot | null {
  const saves = listSaves();
  const idx = saves.findIndex((s) => s.id === id);
  if (idx === -1) return null;
  saves[idx] = {
    ...saves[idx],
    name: name ?? saves[idx].name,
    updatedAt: Date.now(),
    campaign: deepClone(campaign),
    summary: buildSummary(campaign),
  };
  writeAll(saves);
  return saves[idx];
}

export function getSave(id: string): SaveSlot | null {
  return listSaves().find((s) => s.id === id) ?? null;
}

export function deleteSave(id: string): void {
  writeAll(listSaves().filter((s) => s.id !== id));
}

export function renameSave(id: string, newName: string): void {
  const saves = listSaves();
  const slot = saves.find((s) => s.id === id);
  if (!slot) return;
  slot.name = newName;
  slot.updatedAt = Date.now();
  writeAll(saves);
}

/** 导出存档为 JSON 字符串（玩家可下载备份） */
export function exportSave(id: string): string | null {
  const s = getSave(id);
  if (!s) return null;
  return JSON.stringify(s, null, 2);
}

/** 从 JSON 字符串导入存档 */
export function importSave(json: string): SaveSlot | null {
  try {
    const parsed = JSON.parse(json) as SaveSlot;
    if (!parsed.campaign || !parsed.id) return null;
    const saves = listSaves();
    // 去重：同 id 则替换
    const filtered = saves.filter((s) => s.id !== parsed.id);
    filtered.unshift({
      ...parsed,
      updatedAt: Date.now(),
      summary: buildSummary(parsed.campaign),
    });
    writeAll(filtered);
    return parsed;
  } catch {
    return null;
  }
}

function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}
