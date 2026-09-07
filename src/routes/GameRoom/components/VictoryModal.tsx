import { useState } from 'react';
import { motion } from 'framer-motion';
import { clsx } from 'clsx';
import type { Campaign, TomeOfLegacy } from '../../../types';
import { getFaction } from '../../../data/factions';

/**
 * 任务完成时的归档弹窗。
 * 每个存活角色都能单独"封入经验之书"（保留属性、XP、命运点），
 * 点"完结战役"会触发整份战役存档并回到主页。
 */
export function VictoryModal({
  campaign,
  onClose,
  onArchive,
  onFinalize,
}: {
  campaign: Campaign;
  onClose: () => void;
  onArchive: (characterId: string) => TomeOfLegacy | null;
  onFinalize: () => void;
}) {
  const alive = campaign.characters.filter((c) => !c.deathLog);
  const [archivedIds, setArchivedIds] = useState<Set<string>>(new Set());

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ scale: 0.95, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        className="parchment-card max-w-2xl w-full max-h-[90vh] overflow-y-auto border-2 border-imperial-gold shadow-[0_0_40px_rgba(201,161,74,0.5)]"
      >
        <div className="text-center mb-4">
          <div className="text-[11px] text-imperial-gold/70 tracking-[0.3em]">
            ✪ MISSION ACCOMPLISHED ✪
          </div>
          <h2 className="font-imperial text-3xl text-imperial-gold text-glow-gold my-2">
            任务圆满达成
          </h2>
          <p className="text-sm text-imperial-parchment/80 italic">
            {campaign.missionProgress?.victoryLine ??
              `${campaign.missionProgress?.label ?? '任务'}已圆满完成。战役《${campaign.name}》的篇章就此合上。`}
          </p>
        </div>

        <div className="border-t border-imperial-gold/30 pt-4">
          <h3 className="text-sm text-imperial-gold mb-2 tracking-widest">
            ▪ 归档英雄 · 经验之书
          </h3>
          <p className="text-xs text-imperial-parchment/70 mb-3 leading-relaxed">
            选择你希望封印进「经验之书」的英雄。他们的属性、技能、天赋、命运点将被完整保留，
            <span className="text-imperial-gold">
              下一场战役中可选择"召回"这些成名英雄，继承本次全部 XP 与养成。
            </span>
            <br />
            <span className="text-imperial-parchment/50">
              但背包里的战利品与获得的情报将被清空——新的战场，新的征途。
            </span>
          </p>
          {alive.length === 0 ? (
            <p className="italic text-red-400 text-xs text-center py-3">
              所有角色均已阵亡，无可归档对象。
            </p>
          ) : (
            <div className="space-y-2">
              {alive.map((c) => {
                const archived = archivedIds.has(c.id);
                const f = getFaction(c.faction);
                return (
                  <div
                    key={c.id}
                    className={clsx(
                      'border rounded-sm px-3 py-2 transition-all',
                      archived
                        ? 'border-imperial-gold bg-imperial-gold/10'
                        : 'border-imperial-gold/30'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm text-imperial-gold">{c.name}</div>
                        <div className="text-[10px] text-imperial-gold/50 tracking-widest">
                          {f?.name} · XP 总计 {c.xp.total} · 命运 {c.fatePoints.current}/
                          {c.fatePoints.max}
                          {c.mutations.length > 0 && ` · 变异 ${c.mutations.length}`}
                        </div>
                      </div>
                      {archived ? (
                        <span className="text-imperial-gold text-xs shrink-0">✓ 已归档</span>
                      ) : (
                        <button
                          onClick={() => {
                            const tome = onArchive(c.id);
                            if (tome) {
                              setArchivedIds((prev) => new Set(prev).add(c.id));
                            }
                          }}
                          className="imperial-button text-[10px] px-3 py-1 shrink-0"
                        >
                          封入经验之书
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 mt-6 pt-4 border-t border-imperial-gold/20">
          <button onClick={onClose} className="imperial-button text-xs">
            稍后再说（继续游玩）
          </button>
          <button onClick={onFinalize} className="warp-button text-xs">
            完结战役 · 返回档案室
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
