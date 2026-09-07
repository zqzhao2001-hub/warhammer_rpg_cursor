import { clsx } from 'clsx';
import type { MissionProgress } from '../../../types';

/**
 * 顶部的任务进度条。
 * 进度的来源是 GM（通过 PARTY_STATE 或叙事解析），这里只做纯展示。
 * 达成时额外渲染"归档英雄"按钮。
 */
export function MissionProgressBar({
  progress,
  onDeclareVictory,
}: {
  progress?: MissionProgress;
  onDeclareVictory?: () => void;
}) {
  if (!progress) {
    return (
      <div className="flex items-center gap-2 text-[10px] text-imperial-gold/40 italic">
        <span>任务目标尚未设定 · 等待首轮 GM 初始化……</span>
      </div>
    );
  }
  const pct = Math.round((progress.current / Math.max(1, progress.max)) * 100);
  const completed = progress.current >= progress.max;
  return (
    <div className="w-full">
      <div className="flex items-baseline justify-between text-[10px] tracking-widest">
        <span className="text-imperial-gold/80">◈ {progress.label}</span>
        <span className="font-mono text-imperial-gold">
          {progress.current}
          <span className="text-imperial-gold/40">/{progress.max}</span>
          <span className="ml-2 text-imperial-gold/50">{pct}%</span>
        </span>
      </div>
      <div className="h-2 mt-1 bg-imperial-black/80 border border-imperial-gold/30 rounded-sm overflow-hidden relative">
        <div
          className={clsx(
            'h-full transition-all',
            completed ? 'bg-[#d4a017]' : 'bg-imperial-gold/80'
          )}
          style={{
            width: `${pct}%`,
            boxShadow: completed
              ? '0 0 16px rgba(212, 160, 23, 0.9)'
              : pct > 0
              ? '0 0 6px rgba(201, 161, 74, 0.5)'
              : undefined,
          }}
        />
        {completed && (
          <div className="absolute inset-0 flex items-center justify-center text-[10px] text-imperial-black font-bold tracking-widest">
            ✪ 任务达成
          </div>
        )}
      </div>
      {completed && onDeclareVictory && (
        <button
          onClick={onDeclareVictory}
          className="mt-1 text-[10px] text-imperial-gold hover:text-imperial-goldLight underline decoration-dotted"
        >
          归档英雄 →
        </button>
      )}
    </div>
  );
}
