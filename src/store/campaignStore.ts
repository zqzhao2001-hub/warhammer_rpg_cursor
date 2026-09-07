import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { produce } from 'immer';
import type {
  Campaign,
  Character,
  InventoryItem,
  IntelEntry,
  SceneEntry,
  TomeOfLegacy,
  MissionProgress,
} from '../types';
import { pushSnapshot, rewindToSnapshot } from '../systems/rewind';
import {
  createTomeOfLegacy,
  createVictoryTome,
  saveTome,
} from '../systems/experienceBook';
import {
  addItemTo,
  removeItemFrom,
  addIntelTo,
  removeIntelFrom,
} from '../systems/inventory';

interface CampaignStore {
  currentCampaign: Campaign | null;
  campaignHistory: Campaign[];
  setCampaign: (c: Campaign) => void;
  updateCampaign: (fn: (draft: Campaign) => void) => void;
  addSceneEntry: (entry: SceneEntry) => void;
  takeSnapshot: (label: string) => void;
  rewind: (snapshotId: string) => { ok: boolean; message: string };
  updateCharacter: (id: string, fn: (draft: Character) => void) => void;
  killCharacter: (id: string, cause: string, killedBy: string, lastWords: string) => TomeOfLegacy | null;
  abandonCampaign: () => void;
  archiveCampaign: () => void;
  recordCharacterAction: (characterId: string) => void;
  advanceRound: () => void;

  // ── 背包 ──
  addItem: (characterId: string, item: Partial<InventoryItem> & { name: string }) => void;
  removeItem: (characterId: string, ref: { id?: string; name?: string }, qty?: number) => number;
  transferItem: (fromId: string, toId: string, ref: { id?: string; name?: string }, qty?: number) => number;

  // ── 情报 ──
  logIntel: (characterId: string, entry: Partial<IntelEntry> & { title: string; content: string }) => void;
  removeIntel: (characterId: string, ref: { id?: string; title?: string }) => boolean;

  // ── 任务进度 ──
  initMissionProgress: (p: MissionProgress) => void;
  advanceMissionProgress: (delta: number, reason?: string) => { current: number; max: number; justCompleted: boolean };
  completeMission: () => void;
  archiveCharacterAsVictory: (characterId: string) => TomeOfLegacy | null;
}

export const useCampaignStore = create<CampaignStore>()(
  persist(
    (set, get) => ({
      currentCampaign: null,
      campaignHistory: [],

      setCampaign: (c) => set({ currentCampaign: c }),

      updateCampaign: (fn) => {
        set(
          produce((state: CampaignStore) => {
            if (state.currentCampaign) fn(state.currentCampaign);
            if (state.currentCampaign) state.currentCampaign.updatedAt = Date.now();
          })
        );
      },

      addSceneEntry: (entry) => {
        set(
          produce((state: CampaignStore) => {
            if (!state.currentCampaign) return;
            state.currentCampaign.sceneLog.push(entry);
            state.currentCampaign.updatedAt = Date.now();
          })
        );
      },

      takeSnapshot: (label) => {
        set(
          produce((state: CampaignStore) => {
            if (!state.currentCampaign) return;
            state.currentCampaign = pushSnapshot(state.currentCampaign, label);
          })
        );
      },

      rewind: (snapshotId) => {
        const camp = get().currentCampaign;
        if (!camp) return { ok: false, message: '没有进行中的战役。' };
        const result = rewindToSnapshot(camp, snapshotId);
        if (result.ok) {
          set({ currentCampaign: result.campaign });
        }
        return { ok: result.ok, message: result.message };
      },

      updateCharacter: (id, fn) => {
        set(
          produce((state: CampaignStore) => {
            if (!state.currentCampaign) return;
            const char = state.currentCampaign.characters.find((c) => c.id === id);
            if (char) fn(char);
          })
        );
      },

      killCharacter: (id, cause, killedBy, lastWords) => {
        const camp = get().currentCampaign;
        if (!camp) return null;
        const char = camp.characters.find((c) => c.id === id);
        if (!char) return null;
        const deathLog = {
          cause,
          killedBy,
          lastWords,
          timestamp: Date.now(),
          finalCorruption: char.corruption,
          finalInsanity: char.insanity,
          sceneIndex: camp.currentSceneIndex,
        };
        const tome = createTomeOfLegacy(camp, { ...char, deathLog });
        saveTome(tome);

        set(
          produce((state: CampaignStore) => {
            if (!state.currentCampaign) return;
            const c = state.currentCampaign.characters.find((c) => c.id === id);
            if (c) {
              c.deathLog = deathLog;
              c.wounds.current = 0;
            }
            // 如果全员阵亡，战役失败
            const allDead = state.currentCampaign.characters.every((c) => c.deathLog);
            if (allDead) state.currentCampaign.status = 'death';
          })
        );
        return tome;
      },

      abandonCampaign: () => {
        set(
          produce((state: CampaignStore) => {
            if (state.currentCampaign) {
              state.currentCampaign.status = 'abandoned';
              state.campaignHistory.unshift(state.currentCampaign);
              state.currentCampaign = null;
            }
          })
        );
      },

      archiveCampaign: () => {
        set(
          produce((state: CampaignStore) => {
            if (state.currentCampaign) {
              state.campaignHistory.unshift(state.currentCampaign);
              state.currentCampaign = null;
            }
          })
        );
      },

      recordCharacterAction: (characterId) => {
        set(
          produce((state: CampaignStore) => {
            const c = state.currentCampaign;
            if (!c) return;
            if (!c.actedThisRound) c.actedThisRound = [];
            if (!c.actedThisRound.includes(characterId)) {
              c.actedThisRound.push(characterId);
            }
            c.updatedAt = Date.now();
          })
        );
      },

      advanceRound: () => {
        set(
          produce((state: CampaignStore) => {
            const c = state.currentCampaign;
            if (!c) return;
            c.currentRound = (c.currentRound ?? 1) + 1;
            c.actedThisRound = [];
            c.updatedAt = Date.now();
          })
        );
      },

      // ── 背包 ──────────────────────────────────────
      addItem: (characterId, item) => {
        set(
          produce((state: CampaignStore) => {
            const c = state.currentCampaign;
            if (!c) return;
            const char = c.characters.find((x) => x.id === characterId);
            if (!char) return;
            addItemTo(char, item);
            c.updatedAt = Date.now();
          })
        );
      },

      removeItem: (characterId, ref, qty) => {
        let removed = 0;
        set(
          produce((state: CampaignStore) => {
            const c = state.currentCampaign;
            if (!c) return;
            const char = c.characters.find((x) => x.id === characterId);
            if (!char) return;
            removed = removeItemFrom(char, ref, qty);
            c.updatedAt = Date.now();
          })
        );
        return removed;
      },

      transferItem: (fromId, toId, ref, qty) => {
        let moved = 0;
        set(
          produce((state: CampaignStore) => {
            const c = state.currentCampaign;
            if (!c) return;
            const from = c.characters.find((x) => x.id === fromId);
            const to = c.characters.find((x) => x.id === toId);
            if (!from || !to) return;
            const source = from.inventory?.find(
              (it) =>
                (ref.id && it.id === ref.id) ||
                (ref.name && it.name.trim().toLowerCase() === ref.name.trim().toLowerCase())
            );
            if (!source) return;
            moved = removeItemFrom(from, ref, qty);
            if (moved > 0) {
              addItemTo(to, {
                ...source,
                id: undefined,
                quantity: moved,
                acquiredAt: Date.now(),
              });
            }
            c.updatedAt = Date.now();
          })
        );
        return moved;
      },

      // ── 情报 ──────────────────────────────────────
      logIntel: (characterId, entry) => {
        set(
          produce((state: CampaignStore) => {
            const c = state.currentCampaign;
            if (!c) return;
            const char = c.characters.find((x) => x.id === characterId);
            if (!char) return;
            addIntelTo(char, entry);
            c.updatedAt = Date.now();
          })
        );
      },

      removeIntel: (characterId, ref) => {
        let ok = false;
        set(
          produce((state: CampaignStore) => {
            const c = state.currentCampaign;
            if (!c) return;
            const char = c.characters.find((x) => x.id === characterId);
            if (!char) return;
            ok = removeIntelFrom(char, ref);
            c.updatedAt = Date.now();
          })
        );
        return ok;
      },

      // ── 任务进度 ──────────────────────────────────
      initMissionProgress: (p) => {
        set(
          produce((state: CampaignStore) => {
            const c = state.currentCampaign;
            if (!c) return;
            c.missionProgress = { current: p.current ?? 0, max: p.max ?? 100, label: p.label, labelEn: p.labelEn, victoryLine: p.victoryLine };
            c.updatedAt = Date.now();
          })
        );
      },

      advanceMissionProgress: (delta, _reason) => {
        let result = { current: 0, max: 100, justCompleted: false };
        set(
          produce((state: CampaignStore) => {
            const c = state.currentCampaign;
            if (!c) return;
            if (!c.missionProgress) {
              c.missionProgress = { current: 0, max: 100, label: '任务进度' };
            }
            const mp = c.missionProgress;
            const before = mp.current;
            mp.current = Math.max(0, Math.min(mp.max, mp.current + delta));
            const justCompleted = before < mp.max && mp.current >= mp.max;
            result = { current: mp.current, max: mp.max, justCompleted };
            c.updatedAt = Date.now();
          })
        );
        return result;
      },

      completeMission: () => {
        set(
          produce((state: CampaignStore) => {
            const c = state.currentCampaign;
            if (!c) return;
            c.status = 'victory';
            if (c.missionProgress) c.missionProgress.current = c.missionProgress.max;
            c.updatedAt = Date.now();
          })
        );
      },

      archiveCharacterAsVictory: (characterId) => {
        const camp = get().currentCampaign;
        if (!camp) return null;
        const char = camp.characters.find((c) => c.id === characterId);
        if (!char) return null;
        const tome = createVictoryTome(camp, char);
        saveTome(tome);
        return tome;
      },
    }),
    {
      name: 'throne_shadow_campaign_v1',
    }
  )
);
