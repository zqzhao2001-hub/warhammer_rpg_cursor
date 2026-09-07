import { motion } from 'framer-motion';
import type { IntelEntry } from '../../../types';
import { IMPORTANCE_COLOR } from '../../../systems/inventory';

/** 点击情报条目后弹出的全文详情，含类别 / 重要度 / 来源 / 记录时间。 */
export function IntelDetailModal({
  characterName,
  entry,
  onClose,
}: {
  characterName: string;
  entry: IntelEntry;
  onClose: () => void;
}) {
  const color = IMPORTANCE_COLOR[entry.importance ?? 'medium'];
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
        className="parchment-card max-w-lg w-full border-imperial-gold/50"
      >
        <div className="text-[10px] text-imperial-gold/60 tracking-widest mb-2">
          ✎ 情报档案 · {characterName}
        </div>
        <h2 className="text-lg text-imperial-gold mb-2" style={{ color }}>
          {entry.title}
        </h2>
        <div className="text-xs text-imperial-gold/50 mb-3 flex flex-wrap gap-3">
          {entry.category && <span>类别：{entry.category}</span>}
          {entry.importance && <span style={{ color }}>重要度：{entry.importance}</span>}
          {entry.source && <span>来源：{entry.source}</span>}
          <span className="font-mono">
            记录于 {new Date(entry.recordedAt).toLocaleString('zh-CN')}
          </span>
        </div>
        <div className="text-sm text-imperial-parchment whitespace-pre-wrap leading-relaxed border-t border-imperial-gold/20 pt-3">
          {entry.content}
        </div>
        <div className="flex justify-end mt-4">
          <button onClick={onClose} className="imperial-button text-xs">
            封档
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
