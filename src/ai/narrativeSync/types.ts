// ============================================================
// Narrative Sync · 类型
// ============================================================

import type { Character } from '../../types';

export interface AppliedChange {
  characterId: string;
  characterName: string;
  stat: string;
  before: number;
  after: number;
  source: string;
}

export interface SyncResult {
  applied: AppliedChange[];
}

export type StatKey =
  | 'wounds'
  | 'corruption'
  | 'insanity'
  | 'rage'
  | 'psychic'
  | 'fate'
  | 'actionPoints';

export interface Patch {
  stat: StatKey;
  /** 目标值或 delta */
  value: number;
  mode: 'set' | 'delta';
  source: string;
}

export type StatSetter = (
  c: Character,
  mode: 'set' | 'delta',
  v: number
) => { before: number; after: number };

export type StatSetters = Record<StatKey, StatSetter>;

export interface PatternRule {
  name: string;
  stat: StatKey;
  match: (text: string) => Omit<Patch, 'source'> | null;
}
