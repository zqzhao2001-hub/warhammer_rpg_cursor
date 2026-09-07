import { motion } from 'framer-motion';
import type { Snapshot } from '../../../types';

/**
 * "亚空间回响"面板：列出所有时间锚点，点击即可回溯到那一刻。
 * 按难度限制剩余次数，通过 `remaining` 传入，为 0 时禁用按钮。
 */
export function RewindPanel({
  snapshots,
  remaining,
  onSelect,
  onClose,
}: {
  snapshots: Snapshot[];
  remaining: number;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 bg-black/85 z-40 flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ scale: 0.95 }}
        animate={{ scale: 1 }}
        onClick={(e) => e.stopPropagation()}
        className="parchment-card max-w-2xl w-full max-h-[80vh] overflow-y-auto border-warp-shimmer/50 shadow-warp-glow"
      >
        <h2 className="text-lg mb-2 text-warp-shimmer">亚空间回响 (Echo of the Warp)</h2>
        <p className="text-xs text-imperial-parchment/60 mb-4">
          选择一个时间锚点。消耗一次回溯机会后，战役状态将恢复到该锚点。
          <br />
          剩余次数：<span className="text-warp-shimmer font-mono">{remaining}</span>
        </p>
        {snapshots.length === 0 ? (
          <p className="italic text-imperial-parchment/60">
            尚未建立任何时间锚点。继续游玩以积累锚点，或按"⧗ 时间锚点"按钮手动创建。
          </p>
        ) : (
          <div className="space-y-2">
            {[...snapshots].reverse().map((s) => (
              <button
                key={s.id}
                onClick={() => onSelect(s.id)}
                disabled={remaining <= 0}
                className="w-full text-left border border-imperial-gold/30 rounded-sm p-3 hover:border-warp-shimmer hover:bg-warp-shimmer/10 disabled:opacity-40 transition-all"
              >
                <div className="flex justify-between items-baseline">
                  <span className="text-sm text-imperial-gold">{s.label}</span>
                  <span className="text-[10px] text-imperial-parchment/50 font-mono">
                    场景 {s.sceneIndex + 1} · {new Date(s.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
        <button onClick={onClose} className="imperial-button text-xs mt-4">
          关闭
        </button>
      </motion.div>
    </motion.div>
  );
}
