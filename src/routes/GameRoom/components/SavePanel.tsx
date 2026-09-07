import { useState } from 'react';
import { motion } from 'framer-motion';
import { listSaves, type SaveSlot } from '../../../systems/saveSystem';

/**
 * 存档管理面板：上方是"新建命名存档"，下方是"覆盖已有存档"。
 * 覆盖要走一次 confirm 弹窗避免误操作。
 */
export function SavePanel({
  campaignName,
  sceneIndex,
  onSaveAs,
  onOverwrite,
  onClose,
}: {
  campaignName: string;
  sceneIndex: number;
  onSaveAs: (name: string) => void;
  onOverwrite: (id: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(
    `${campaignName} · 场景 ${sceneIndex + 1} · ${new Date().toLocaleString('zh-CN')}`
  );
  const [existing, setExisting] = useState<SaveSlot[]>(() => listSaves());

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
        className="parchment-card max-w-2xl w-full max-h-[85vh] overflow-y-auto border-imperial-gold/50"
      >
        <h2 className="text-lg mb-2 text-imperial-gold">存档管理</h2>
        <p className="text-xs text-imperial-parchment/60 mb-4 italic">
          在繁星之间，唯有档案能抗衡遗忘。为这一刻留下一份印记，你可以随后从任何设备继承。
        </p>

        <div className="mb-6">
          <h3 className="text-sm text-imperial-gold/80 mb-2 tracking-widest">＋ 新建存档</h3>
          <div className="flex gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="为这份存档命名……"
              className="flex-1 bg-imperial-black/60 border border-imperial-gold/30 px-3 py-2 text-sm text-imperial-parchment focus:border-imperial-gold focus:outline-none"
            />
            <button onClick={() => onSaveAs(name)} className="imperial-button text-xs px-4 py-2">
              保存
            </button>
          </div>
        </div>

        <div>
          <h3 className="text-sm text-imperial-gold/80 mb-2 tracking-widest">
            ⟳ 覆盖已有存档 ({existing.length})
          </h3>
          {existing.length === 0 ? (
            <p className="italic text-imperial-parchment/60 text-xs">档案室空置。</p>
          ) : (
            <div className="space-y-1 max-h-64 overflow-y-auto">
              {existing.map((slot) => (
                <div
                  key={slot.id}
                  className="flex items-center justify-between border border-imperial-gold/20 px-3 py-2 hover:border-imperial-gold/50 transition-all"
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-sm text-imperial-gold truncate">{slot.name}</div>
                    <div className="text-[10px] text-imperial-parchment/50 font-mono">
                      {new Date(slot.updatedAt).toLocaleString('zh-CN')} · 场景{' '}
                      {slot.summary.currentScene + 1}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      if (confirm(`确认覆盖「${slot.name}」？原档案将被当前进度替换。`)) {
                        onOverwrite(slot.id);
                        setExisting(listSaves());
                      }
                    }}
                    className="warp-button text-[10px] px-3 py-1 ml-2 shrink-0"
                  >
                    覆盖
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end mt-4">
          <button onClick={onClose} className="imperial-button text-xs">
            关闭
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
