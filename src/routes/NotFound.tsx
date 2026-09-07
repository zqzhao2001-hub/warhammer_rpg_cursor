import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center px-6 bg-imperial-gradient">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="parchment-card max-w-xl text-center border-imperial-blood/60 shadow-blood-glow"
      >
        <div className="text-6xl mb-4 animate-pulse-slow">☠</div>
        <h1 className="text-3xl text-red-400 text-glow-blood mb-2">EXTERMINATUS</h1>
        <p className="text-xs text-imperial-gold/60 tracking-widest mb-4">此页面已被执行灭绝令</p>
        <p className="italic text-sm text-imperial-parchment/80 mb-6 leading-relaxed">
          "此星球之所有生物单位已被帝国之火净化。
          <br />
          没有证据，就没有犯罪。"
        </p>
        <p className="text-[10px] text-imperial-parchment/50 mb-6">
          — Ordo Hereticus 命令书 #404.M42
        </p>
        <Link to="/" className="imperial-button text-xs">
          返回主庭
        </Link>
      </motion.div>
    </div>
  );
}
