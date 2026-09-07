// ============================================================
// 情报快照应用（规则与背包相同，但不做数量/重量处理）
// ============================================================

import type { Character, IntelEntry } from '../../types';
import type { AppliedChange } from './types';
import { change } from './helpers';

export function applyIntelSnapshot(
  c: Character,
  target: Character,
  incoming: Array<Partial<IntelEntry> & { title: string; content: string }> | null | undefined,
  applied: AppliedChange[]
) {
  if (incoming === null) {
    if (c.intel && c.intel.length > 0) {
      applied.push(change(target, 'intel:cleared', c.intel.length, 0));
    }
    c.intel = [];
    return;
  }
  if (!Array.isArray(incoming)) return;

  const prev = c.intel ?? [];
  const next: IntelEntry[] = [];
  for (const raw of incoming) {
    if (!raw || typeof raw.title !== 'string' || typeof raw.content !== 'string') continue;
    const existing = prev.find((e) => e.id === raw.id || e.title.trim() === raw.title.trim());
    next.push({
      id:
        existing?.id ??
        raw.id ??
        `intel_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: raw.title,
      content: raw.content,
      source: raw.source ?? existing?.source,
      category: (raw.category ?? existing?.category ?? 'clue') as IntelEntry['category'],
      importance: (raw.importance ?? existing?.importance ?? 'medium') as IntelEntry['importance'],
      recordedAt: existing?.recordedAt ?? raw.recordedAt ?? Date.now(),
    });
  }
  if (prev.length !== next.length) {
    applied.push(change(target, 'intel', prev.length, next.length));
  }
  c.intel = next;
}
