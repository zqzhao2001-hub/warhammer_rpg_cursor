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

/**
 * 背包：物品列表 + 拖拽丢弃区（负重条在 CharacterCard 顶部常驻显示，此处不再重复）。
 * 每一项可展开查看详情，支持 "二步确认" 的丢弃流程，
 * 拖拽到底部丢弃区也可直接丢弃。
 * 仅当传入 `onDrop` 时才启用丢弃相关的 UI。
 */
export function InventoryPanel({
  items,
  onDrop,
}: {
  items: InventoryItem[];
  onDrop?: (itemId: string) => void;
}) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [overTrash, setOverTrash] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="mt-2 space-y-2">
      {/* 物品列表 */}
      {items.length === 0 ? (
        <div className="text-[10px] text-imperial-parchment/40 italic text-center py-3 border border-dashed border-imperial-gold/20 rounded-sm">
          背包空空如也
        </div>
      ) : (
        <div className="space-y-1 max-h-[220px] overflow-y-auto pr-1">
          {items.map((it) => {
            const icon = it.icon ?? (it.kind ? KIND_ICON[it.kind] : '◇');
            const color = it.rarity ? RARITY_COLOR[it.rarity] : '#8a8a88';
            const isExpanded = expandedId === it.id;
            return (
              <div
                key={it.id}
                draggable={!!onDrop}
                onDragStart={() => setDragging(it.id)}
                onDragEnd={() => {
                  setDragging(null);
                  setOverTrash(false);
                }}
                className={clsx(
                  'border rounded-sm px-2 py-1.5 bg-imperial-black/50 transition-all cursor-grab active:cursor-grabbing',
                  dragging === it.id
                    ? 'opacity-40 border-imperial-gold'
                    : 'border-imperial-gold/20 hover:border-imperial-gold/50'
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
                    <span className="text-[9px] font-mono text-imperial-parchment/50 shrink-0">
                      {formatOneDecimal(it.weight * it.quantity)}
                    </span>
                  </div>
                </button>
                {isExpanded && (
                  <div className="mt-1.5 pt-1.5 border-t border-imperial-gold/10 space-y-1">
                    {it.description && (
                      <div className="text-[10px] text-imperial-parchment/70 leading-relaxed">
                        {it.description}
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-[9px] text-imperial-gold/50">
                      <span>{it.kind ?? 'misc'}</span>
                      {it.rarity && it.rarity !== 'common' && (
                        <span style={{ color }}>· {it.rarity}</span>
                      )}
                      {it.currencyUnit && <span>· {it.currencyUnit}</span>}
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
      )}

      {/* 拖拽丢弃区（仅拖拽时显示） */}
      {dragging && onDrop && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setOverTrash(true);
          }}
          onDragLeave={() => setOverTrash(false)}
          onDrop={(e) => {
            e.preventDefault();
            if (dragging) onDrop(dragging);
            setDragging(null);
            setOverTrash(false);
          }}
          className={clsx(
            'mt-2 border-2 border-dashed rounded-sm text-center py-3 text-xs transition-all',
            overTrash
              ? 'border-red-500 bg-red-900/40 text-red-200 shadow-[0_0_12px_rgba(239,68,68,0.4)]'
              : 'border-red-500/40 bg-red-900/10 text-red-400/70'
          )}
        >
          {overTrash ? '⚠ 松开以丢弃' : '⌫ 拖到此处丢弃'}
        </div>
      )}
    </div>
  );
}
