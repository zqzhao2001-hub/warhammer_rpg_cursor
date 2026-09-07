import { motion } from 'framer-motion';

/**
 * 屏幕闪光 / 覆盖层（审判庭监视、混沌爆裂、鲜血飞溅等）。
 * `effect` 来自 AI 的 `visualEffect` 触发，通过 map 找不到时退化为中性白闪。
 */
export function FlashOverlay({ effect }: { effect: string }) {
  const map: Record<string, { color: string; label?: string }> = {
    warp_distortion: { color: 'rgba(122, 42, 122, 0.3)' },
    blood_splatter: { color: 'rgba(139, 0, 0, 0.35)' },
    golden_flash: { color: 'rgba(201, 161, 74, 0.4)' },
    heresy_warning: {
      color: 'rgba(139, 0, 0, 0.25)',
      label: '==][== 审判庭监视 ==][==',
    },
    warp_flash: { color: 'rgba(122, 42, 122, 0.4)' },
  };
  const cfg = map[effect] ?? { color: 'rgba(255, 255, 255, 0.15)' };
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="fixed inset-0 z-30 pointer-events-none flex items-center justify-center"
      style={{ background: cfg.color }}
    >
      {cfg.label && (
        <div className="font-imperial text-3xl text-red-400 text-glow-blood tracking-widest">
          {cfg.label}
        </div>
      )}
    </motion.div>
  );
}
