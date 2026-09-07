import { useState } from 'react';
import { clsx } from 'clsx';
import type { StatDisplay } from '../../../systems/characterStats';
import { statHint } from '../utils/statHints';

/**
 * 属性面板的单条进度条 + 悬停显示说明气泡。
 * `stat.inverse` 用于 corruption / insanity 等"值越高越糟"的属性——
 * 条的填充方向是反向的（100% 满 = 空），但数值照常显示。
 */
export function StatBar({ stat }: { stat: StatDisplay }) {
  const pct = Math.max(0, Math.min(100, (stat.value / stat.max) * 100));
  const displayPct = stat.inverse ? 100 - pct : pct;
  const isLow = stat.id === 'wounds' && pct < 33;
  const [hover, setHover] = useState(false);
  const desc = stat.description || statHint(stat.id);

  return (
    <div
      className="relative group"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <div className="flex justify-between items-baseline text-[10px] cursor-help">
        <span className="text-imperial-parchment/70 flex items-center gap-1">
          {stat.icon && <span className="text-[9px] opacity-80">{stat.icon}</span>}
          {stat.label}
          {desc && (
            <span className="text-[8px] text-imperial-gold/40 opacity-0 group-hover:opacity-70 transition-opacity">
              ⓘ
            </span>
          )}
        </span>
        <span
          className={clsx(
            'font-mono text-[10px]',
            isLow ? 'text-red-300 animate-pulse' : 'text-imperial-parchment/80'
          )}
        >
          {stat.value}
          <span className="text-imperial-gold/40">/{stat.max}</span>
        </span>
      </div>
      <div className="h-1.5 bg-imperial-black/80 rounded-sm overflow-hidden border border-imperial-gold/10">
        <div
          className="h-full transition-all"
          style={{
            width: `${displayPct}%`,
            backgroundColor: stat.color,
            boxShadow: displayPct > 0 ? `0 0 6px ${stat.color}80` : undefined,
          }}
        />
      </div>

      {hover && desc && (
        <div
          className="absolute z-50 left-0 right-0 top-full mt-1 px-3 py-2 rounded-sm border bg-imperial-black/95 text-[10px] text-imperial-parchment/90 leading-relaxed shadow-2xl pointer-events-none"
          style={{
            borderColor: stat.color ? `${stat.color}80` : 'rgba(201,161,74,0.4)',
            boxShadow: `0 0 12px ${stat.color || '#c9a14a'}40, 0 4px 16px rgba(0,0,0,0.6)`,
          }}
        >
          <div className="flex items-center gap-1 mb-1 text-imperial-gold/90 font-bold tracking-wider">
            {stat.icon && <span>{stat.icon}</span>}
            <span>{stat.label}</span>
            {stat.inverse && (
              <span className="text-[8px] text-imperial-gold/50">（值越低越好）</span>
            )}
          </div>
          <div className="text-imperial-parchment/80">{desc}</div>
        </div>
      )}
    </div>
  );
}
