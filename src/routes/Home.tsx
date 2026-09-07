import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Aquila } from '../components/Aquila';
import { useCampaignStore } from '../store/campaignStore';
import { loadAllTomes } from '../systems/experienceBook';
import { listSaves } from '../systems/saveSystem';

export default function Home() {
  const currentCampaign = useCampaignStore((s) => s.currentCampaign);
  const tomes = loadAllTomes();
  const saves = listSaves();

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 py-12 relative">
      {/* 背景光晕 */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full bg-imperial-gold/5 blur-[100px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.2, ease: 'easeOut' }}
        className="text-center relative z-10"
      >
        <Aquila size={160} glowing className="mx-auto mb-8" />

        <h1 className="font-imperial text-5xl md:text-7xl text-imperial-gold text-glow-gold mb-4 tracking-[0.15em]">
          黄金王座之影
        </h1>
        <h2 className="font-gothic text-lg md:text-xl text-imperial-gold/70 mb-2 tracking-[0.3em]">
          SHADOW OF THE GOLDEN THRONE
        </h2>
        <p className="font-body italic text-imperial-parchment/70 max-w-xl mx-auto mt-6 text-sm md:text-base">
          "在严酷黑暗的远未来，战争永不结束。在繁星之间，凡人之血汇成河流。"
          <br />
          <span className="text-imperial-gold/60">— The Book of the Astronomican</span>
        </p>

        <div className="divider-aquila my-12 max-w-md mx-auto">
          <span>⚜</span>
        </div>

        <div className="flex flex-col gap-4 max-w-md mx-auto">
          {currentCampaign && currentCampaign.status === 'active' ? (
            <Link to="/game" className="imperial-button text-base">
              返回当前战役 · {currentCampaign.name}
            </Link>
          ) : null}

          <Link to="/new" className="imperial-button">
            开启新战役
          </Link>
          <Link to="/saves" className="imperial-button">
            读取存档 <span className="ml-2 text-xs opacity-60">({saves.length} 份)</span>
          </Link>
          <Link to="/legacy" className="warp-button">
            经验之书图书馆 <span className="ml-2 text-xs opacity-60">({tomes.length} 卷)</span>
          </Link>
          <Link to="/about" className="danger-button">
            关于 · 设定简述
          </Link>
        </div>
      </motion.div>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.4 }}
        transition={{ delay: 2, duration: 1.5 }}
        className="absolute bottom-6 text-xs font-mono text-imperial-gold/40 tracking-widest"
      >
        ADEPTUS AGENT TERMINAL · v1.0 · BY THE EMPEROR'S WILL
      </motion.p>
    </div>
  );
}
