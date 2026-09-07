import { motion } from 'framer-motion';
import { clsx } from 'clsx';
import type { SceneEntry } from '../../../types';

/**
 * 剧情日志里的单条消息。
 * `isError=true` 时渲染成醒目的红框并内嵌"重新呼唤 GM"按钮，
 * 其他类型（player_action / gm_reply / dice_roll / system_event）各自有不同样式。
 */
export function SceneLogEntry({
  entry,
  isError,
  showRetry,
  onRetry,
}: {
  entry: SceneEntry;
  isError?: boolean;
  showRetry?: boolean;
  onRetry?: () => void;
}) {
  const baseCls = 'parchment-card text-sm leading-relaxed';

  // 错误专用渲染：红色显眼框 + 内联重试按钮
  if (isError) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="border-2 border-red-500/60 bg-red-900/20 rounded-sm px-4 py-3 shadow-[0_0_20px_rgba(239,68,68,0.25)]"
      >
        <div className="flex items-start gap-3">
          <div className="text-red-400 text-xl leading-none shrink-0">⚠</div>
          <div className="flex-1 min-w-0">
            <div className="text-[10px] tracking-widest text-red-300/70 mb-1 uppercase">
              AI Vox-Channel Disruption · 调用失败
            </div>
            <div className="text-xs text-red-100/90 break-words mb-3">
              {entry.content.replace(/^❌\s*/, '')}
            </div>
            {showRetry && onRetry && (
              <button
                onClick={onRetry}
                className="imperial-button text-xs px-5 py-2 bg-red-900/30 border-red-400/50 text-red-100 hover:bg-red-800/50"
              >
                ↻ 重新呼唤 GM
              </button>
            )}
            {!showRetry && (
              <div className="text-[10px] text-red-300/50 italic">
                （继续行动或重新发送可再次触发 GM）
              </div>
            )}
          </div>
        </div>
      </motion.div>
    );
  }

  if (entry.type === 'player_action') {
    return (
      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        className={clsx(baseCls, 'border-imperial-gold/30 ml-12 bg-imperial-steel/40')}
      >
        <div className="text-[10px] text-imperial-gold/60 tracking-widest mb-1">
          ▸ {entry.speaker ?? 'PLAYER'}
        </div>
        <div>{entry.content}</div>
      </motion.div>
    );
  }
  if (entry.type === 'gm_reply' || entry.type === 'narration') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className={clsx(baseCls, 'border-imperial-gold/40 mr-12')}
      >
        <div className="text-[10px] text-imperial-gold/60 tracking-widest mb-2">
          ⚜ {entry.type === 'gm_reply' ? 'AI GAME MASTER' : 'NARRATION'}
        </div>
        <div className="whitespace-pre-wrap">{entry.content}</div>
      </motion.div>
    );
  }
  if (entry.type === 'dice_roll') {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="mx-auto max-w-md text-center font-mono text-xs text-imperial-gold bg-imperial-steel/60 border border-imperial-gold/40 px-4 py-2 rounded-sm"
      >
        {entry.content}
      </motion.div>
    );
  }
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="text-center text-xs text-imperial-gold/70 italic"
    >
      {entry.content}
    </motion.div>
  );
}
