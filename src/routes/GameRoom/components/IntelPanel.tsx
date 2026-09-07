import type { IntelEntry } from '../../../types';
import { IMPORTANCE_COLOR } from '../../../systems/inventory';

/**
 * 角色的情报列表（线索、坐标、NPC 信息）。
 * 点击某条会调用 `onOpen` 弹出 IntelDetailModal 显示全文。
 */
export function IntelPanel({
  entries,
  onOpen,
}: {
  entries: IntelEntry[];
  onOpen?: (entry: IntelEntry) => void;
}) {
  if (entries.length === 0) {
    return (
      <div className="mt-2 text-[10px] text-imperial-parchment/40 italic text-center py-3 border border-dashed border-imperial-gold/20 rounded-sm">
        尚未记录任何情报
      </div>
    );
  }
  return (
    <div className="mt-2 space-y-1 max-h-[240px] overflow-y-auto pr-1">
      {entries.map((e) => {
        const color = IMPORTANCE_COLOR[e.importance ?? 'medium'];
        return (
          <button
            key={e.id}
            onClick={() => onOpen?.(e)}
            className="w-full text-left border rounded-sm px-2 py-1.5 bg-imperial-black/50 border-imperial-gold/20 hover:border-imperial-gold/60 transition-all"
          >
            <div className="flex items-center gap-2">
              <span className="text-[10px] shrink-0" style={{ color }}>
                ✎
              </span>
              <span className="text-[11px] text-imperial-parchment/90 flex-1 min-w-0 truncate">
                {e.title}
              </span>
              {e.category && (
                <span className="text-[9px] font-mono text-imperial-gold/50 shrink-0 uppercase">
                  {e.category}
                </span>
              )}
            </div>
            {e.source && (
              <div className="text-[9px] text-imperial-gold/40 truncate mt-0.5">
                来源：{e.source}
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}
