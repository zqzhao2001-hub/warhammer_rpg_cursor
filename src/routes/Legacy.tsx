import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { loadAllTomes, deleteTome } from '../systems/experienceBook';
import { getFaction } from '../data/factions';
import { getEra } from '../data/eras';
import { InquisitionSigil } from '../components/Aquila';

export default function Legacy() {
  const navigate = useNavigate();
  const [tomes, setTomes] = useState(() => loadAllTomes());

  const handleDelete = (id: string) => {
    if (!confirm('永久销毁这卷经验之书？审判庭档案将移除此人的一切记录。')) return;
    deleteTome(id);
    setTomes(loadAllTomes());
  };

  return (
    <div className="min-h-screen px-6 py-10 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <InquisitionSigil size={40} />
          <div>
            <h1 className="text-2xl">经验之书图书馆</h1>
            <p className="text-imperial-gold/60 text-xs tracking-widest">Tome of Legacy Archive</p>
          </div>
        </div>
        <button onClick={() => navigate('/')} className="imperial-button text-xs px-4 py-2">
          返回
        </button>
      </div>

      <p className="italic text-imperial-parchment/70 mb-8 text-sm">
        "记录他们的名字。因为每一个死者都曾是希望，而每一本书都是警告。"
        <br />
        <span className="text-imperial-gold/60">— Ordo Malleus 档案员 Cassia Ven</span>
      </p>

      {tomes.length === 0 ? (
        <div className="parchment-card text-center py-12">
          <p className="italic text-imperial-parchment/60">
            档案室空无一人。没有战士倒下，也就没有传承。
          </p>
          <button onClick={() => navigate('/new')} className="imperial-button text-xs mt-6">
            开启你的第一场战役
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {tomes.map((tome, idx) => {
            const f = getFaction(tome.faction);
            const era = getEra(tome.era);
            const isVictor = !!tome.victorySnapshot;
            return (
              <motion.div
                key={tome.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                className={
                  'parchment-card relative ' +
                  (isVictor
                    ? 'border-imperial-gold shadow-[0_0_16px_rgba(201,161,74,0.4)]'
                    : '')
                }
              >
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-lg text-imperial-gold truncate">
                      {tome.characterName}
                    </h3>
                    <p className="text-xs text-imperial-gold/60 tracking-widest">
                      {tome.fateEpithet}
                    </p>
                    <p className="text-[11px] text-imperial-parchment/50 mt-1">
                      {f?.name} · {era?.name}
                    </p>
                  </div>
                  <span
                    className={
                      'text-[10px] tracking-widest px-2 py-0.5 border shrink-0 ' +
                      (isVictor
                        ? 'border-imperial-gold text-imperial-gold'
                        : 'border-red-500/40 text-red-300/80')
                    }
                  >
                    {isVictor ? '✪ 成名英雄' : '† 阵亡'}
                  </span>
                </div>

                <blockquote className="italic text-sm text-imperial-parchment/80 border-l-2 border-imperial-gold/40 pl-3 mb-3">
                  "{tome.epitaph}"
                </blockquote>

                {isVictor && tome.victorySnapshot && (
                  <div className="mb-3 text-[11px] text-imperial-parchment/80 bg-imperial-gold/5 border border-imperial-gold/20 rounded-sm px-3 py-2">
                    曾在战役《
                    <span className="text-imperial-gold">
                      {tome.victorySnapshot.campaignName}
                    </span>
                    》中完成
                    <span className="text-imperial-gold">
                      「{tome.victorySnapshot.missionLabel}」
                    </span>
                    。
                    <br />
                    <span className="text-[10px] text-imperial-gold/60">
                      可在新战役中作为成名英雄召回（保留属性/技能/命运/变异，清空背包/情报）。
                    </span>
                  </div>
                )}

                {tome.deeds.length > 0 && (
                  <div className="mb-3">
                    <div className="text-xs text-imperial-gold/70 mb-1">生前事迹</div>
                    <ul className="text-xs text-imperial-parchment/70 list-disc pl-4 space-y-0.5">
                      {tome.deeds.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-[11px] text-imperial-parchment/70">
                  <div>
                    遗赠 XP:{' '}
                    <span className="text-imperial-gold font-mono">
                      {tome.xpBequeathed}
                    </span>
                  </div>
                  <div>
                    遗物:{' '}
                    <span className="text-imperial-gold font-mono">{tome.relics.length}</span>
                  </div>
                  <div>
                    污染:{' '}
                    <span className="text-purple-300 font-mono">{tome.corruptionTaint}</span>
                  </div>
                  <div>
                    创伤: <span className="text-red-300 font-mono">{tome.insanityScar}</span>
                  </div>
                </div>

                <button
                  onClick={() => handleDelete(tome.id)}
                  className="absolute top-3 right-3 text-[10px] text-red-400/60 hover:text-red-400 transition"
                  title="永久销毁"
                >
                  ✕
                </button>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
