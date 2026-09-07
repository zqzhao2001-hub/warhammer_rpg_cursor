import { useState } from 'react';
import { clsx } from 'clsx';
import type { InventoryItem } from '../../../types';
import { RARITY_COLOR, KIND_ICON } from '../../../systems/inventory';

/** 保留一位小数；去除浮点 3.8000000000000003 这种丑数字。 */
function formatOneDecimal(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const r = Math.round(n * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

// ============================================================
// 装备面板（武器 / 护甲 / 圣物）
// ----------------------------------------------------------
// 与"背包"(InventoryPanel) 的差异：
//   1. 只显示 kind ∈ {weapon, armor, relic}
//   2. 不参与重量条（装备按"持有件数"而非负重展示）
//   3. 没有拖拽丢弃区——装备通常是剧情锚点，不鼓励一键丢
//      但保留单条"丢弃"按钮，以防真的要换装
// ============================================================

export const EQUIPMENT_KINDS: NonNullable<InventoryItem['kind']>[] = [
  'weapon',
  'armor',
  'relic',
];

export function isEquipment(it: InventoryItem): boolean {
  return !!it.kind && EQUIPMENT_KINDS.includes(it.kind);
}

const KIND_SECTION_LABEL: Record<string, string> = {
  weapon: '武器',
  armor: '护甲',
  relic: '圣物',
};

export function EquipmentPanel({
  items,
  onDrop,
}: {
  items: InventoryItem[];
  onDrop?: (itemId: string) => void;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const grouped: Record<string, InventoryItem[]> = {};
  for (const it of items) {
    const k = it.kind ?? 'misc';
    if (!grouped[k]) grouped[k] = [];
    grouped[k].push(it);
  }

  if (items.length === 0) {
    return (
      <div className="mt-2 text-[10px] text-imperial-parchment/40 italic text-center py-3 border border-dashed border-imperial-gold/20 rounded-sm">
        尚未装备任何武器、护甲或圣物
      </div>
    );
  }

  return (
    <div className="mt-2 space-y-2 max-h-[260px] overflow-y-auto pr-1">
      {EQUIPMENT_KINDS.map((kind) => {
        const list = grouped[kind];
        if (!list || list.length === 0) return null;
        return (
          <div key={kind}>
            <div className="text-[9px] text-imperial-gold/40 tracking-widest mb-1">
              {KIND_ICON[kind]} {KIND_SECTION_LABEL[kind]} · {list.length}
            </div>
            <div className="space-y-1">
              {list.map((it) => {
                const icon = it.icon ?? KIND_ICON[kind];
                const color = it.rarity ? RARITY_COLOR[it.rarity] : '#c9a14a';
                const isExpanded = expandedId === it.id;
                return (
                  <div
                    key={it.id}
                    className={clsx(
                      'border rounded-sm px-2 py-1.5 bg-imperial-black/50 transition-all',
                      isExpanded
                        ? 'border-imperial-gold/60'
                        : 'border-imperial-gold/20 hover:border-imperial-gold/40'
                    )}
                  >
                    <button
                      type="button"
                      className="w-full text-left"
                      onClick={() => setExpandedId(isExpanded ? null : it.id)}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="text-sm shrink-0"
                          style={{ color }}
                          title={it.rarity ?? 'common'}
                        >
                          {icon}
                        </span>
                        <span
                          className="text-[11px] flex-1 min-w-0 truncate"
                          style={{ color }}
                        >
                          {it.name}
                        </span>
                        {it.quantity > 1 && (
                          <span className="text-[10px] font-mono text-imperial-gold/60 shrink-0">
                            ×{it.quantity}
                          </span>
                        )}
                      </div>
                    </button>
                    {/* 紧凑数值条：未展开时也一眼可见 */}
                    <StatRow item={it} />
                    {/* 耐久条 */}
                    {it.durability && <DurabilityBar d={it.durability} />}
                    {isExpanded && (
                      <div className="mt-1.5 pt-1.5 border-t border-imperial-gold/10 space-y-1">
                        {it.description && (
                          <div className="text-[10px] text-imperial-parchment/70 leading-relaxed">
                            {it.description}
                          </div>
                        )}
                        {it.qualities && it.qualities.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {it.qualities.map((q) => (
                              <span
                                key={q}
                                className="text-[9px] px-1 py-0.5 border border-imperial-gold/30 text-imperial-gold/80 rounded-sm bg-imperial-black/40"
                              >
                                {q}
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="flex items-center gap-2 text-[9px] text-imperial-gold/50 flex-wrap">
                          <span>{KIND_SECTION_LABEL[kind]}</span>
                          {it.rarity && it.rarity !== 'common' && (
                            <span style={{ color }}>· {it.rarity}</span>
                          )}
                          <span>· 单件 {formatOneDecimal(it.weight)}</span>
                          {it.range && <span>· 射程 {it.range}</span>}
                          {it.penetration != null && it.penetration > 0 && (
                            <span>· 穿甲 {it.penetration}</span>
                          )}
                        </div>
                        {onDrop && (
                          <div className="flex gap-1 pt-1">
                            {confirmId === it.id ? (
                              <>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDrop(it.id);
                                    setConfirmId(null);
                                    setExpandedId(null);
                                  }}
                                  className="text-[10px] px-2 py-0.5 border border-red-500/60 text-red-300 bg-red-900/30 rounded-sm hover:bg-red-900/50"
                                >
                                  确认丢弃
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setConfirmId(null);
                                  }}
                                  className="text-[10px] px-2 py-0.5 border border-imperial-gold/30 text-imperial-parchment/70 rounded-sm hover:border-imperial-gold/60"
                                >
                                  取消
                                </button>
                              </>
                            ) : (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setConfirmId(it.id);
                                }}
                                className="text-[10px] px-2 py-0.5 border border-red-500/40 text-red-300/80 rounded-sm hover:bg-red-900/30"
                              >
                                ✕ 丢弃
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─────────── 子组件：数值行 & 耐久条 ────────────

const DAMAGE_TYPE_LABEL: Record<string, string> = {
  impact: '冲击',
  rending: '撕裂',
  explosive: '爆破',
  energy: '能量',
  las: '激光',
  warp: '亚空间',
};

function StatRow({ item }: { item: InventoryItem }) {
  // 紧贴名字下方的一行 8px 小字：武器 → "1d10+5 爆破 穿4 · 60m"；护甲 → "AP 8 · 全身"
  if (item.kind === 'weapon' && item.damage) {
    const parts: string[] = [item.damage];
    if (item.damageType) parts.push(DAMAGE_TYPE_LABEL[item.damageType] ?? item.damageType);
    if (item.penetration != null && item.penetration > 0) parts.push(`穿${item.penetration}`);
    return (
      <div className="mt-0.5 text-[9px] font-mono text-imperial-goldLight/70">
        {parts.join(' · ')}
        {item.range && (
          <span className="text-imperial-parchment/40 ml-1">· {item.range}</span>
        )}
      </div>
    );
  }
  if (item.kind === 'armor' && item.armorPoints != null) {
    const locs = item.armorLocations?.join('、') ?? '全身';
    return (
      <div className="mt-0.5 text-[9px] font-mono text-imperial-goldLight/70">
        甲值 {item.armorPoints}
        <span className="text-imperial-parchment/40 ml-1">· {locs}</span>
      </div>
    );
  }
  return null;
}

function DurabilityBar({ d }: { d: { current: number; max: number } }) {
  const pct = Math.max(0, Math.min(100, Math.round((d.current / Math.max(1, d.max)) * 100)));
  // 颜色分档：完好金色、中等琥珀、危险赤橙、报废暗红
  const color =
    pct >= 80 ? '#c9a14a' : pct >= 50 ? '#d4762a' : pct >= 20 ? '#c94a3a' : '#7a1f1f';
  const label = pct >= 80 ? '完好' : pct >= 50 ? '磨损' : pct >= 20 ? '破损' : '急需修复';
  return (
    <div className="mt-1 flex items-center gap-1.5">
      <span className="text-[8px] text-imperial-parchment/50 shrink-0">耐久</span>
      <div className="flex-1 h-[3px] bg-imperial-black/80 border border-imperial-gold/10 rounded-sm overflow-hidden">
        <div
          className="h-full transition-all"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
      <span
        className="text-[8px] font-mono shrink-0"
        style={{ color }}
        title={label}
      >
        {d.current}/{d.max}
      </span>
    </div>
  );
}
