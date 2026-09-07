import { useNavigate } from 'react-router-dom';
import { Aquila } from '../components/Aquila';

export default function About() {
  const nav = useNavigate();
  return (
    <div className="min-h-screen px-6 py-10 max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl">关于</h1>
        <button onClick={() => nav('/')} className="imperial-button text-xs px-4 py-2">
          返回
        </button>
      </div>

      <div className="parchment-card space-y-5">
        <div className="flex items-center gap-4">
          <Aquila size={64} />
          <div>
            <h2 className="text-xl text-imperial-gold">黄金王座之影</h2>
            <p className="text-xs text-imperial-gold/60 tracking-widest">
              SHADOW OF THE GOLDEN THRONE · v1.0
            </p>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-imperial-parchment/80">
          这是一个由 AI 驱动的战锤 40K 虚拟跑团平台。AI Game Master 被灌注了 40K
          全时代的 Lore 知识（从 M-60 天堂之战到 M42 黑暗帝国晚期），并可通过
          Function Calling 调用 60+ 系统 Skills（骰子、腐蚀度、亚空间危险、
          NPC 生成等），为每一场战役生成独一无二的故事。
        </p>

        <div>
          <h3 className="text-sm mb-2 text-imperial-gold">核心机制</h3>
          <ul className="text-xs text-imperial-parchment/75 space-y-1 list-disc pl-5">
            <li>D100 判定 (Dark Heresy 2e) · 9 大属性 · 义怒连击</li>
            <li>腐蚀度 (Corruption) · 理智值 (Insanity) · 变异 · 精神失常</li>
            <li>灵能反噬表 (Perils of the Warp) · 8 大灵能流派</li>
            <li>亚空间回溯 (Echo of the Warp) · 按难度分配次数</li>
            <li>经验之书 (Tome of Legacy) · 跨战役传承</li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm mb-2 text-imperial-gold">世界观覆盖</h3>
          <p className="text-xs text-imperial-parchment/75 leading-relaxed">
            12 个可选时代；30+ 阵营（人类帝国、混沌、异形、特殊历史阵营）；
            80+ 职业；全 canon 星域（Calixis / Koronus / Jericho / Nachmund /
            Pariah Nexus 等）；4 大混沌神 · 9 大叛军 · 全方舟灵族 · 完整兽人
            Clans · 所有死灵王朝 · 钛族 5 种姓 · 所有虫群。
          </p>
        </div>

        <div>
          <h3 className="text-sm mb-2 text-imperial-gold">AI 接入</h3>
          <p className="text-xs text-imperial-parchment/75 leading-relaxed">
            在项目根目录创建 <code className="bg-imperial-black/60 px-1 font-mono text-[11px]">.env</code>
            文件，填入：
          </p>
          <pre className="bg-imperial-black/60 border border-imperial-gold/30 p-3 mt-2 text-[11px] font-mono overflow-x-auto">{`VITE_AI_ENDPOINT=https://api.openai.com/v1/chat/completions
VITE_AI_KEY=sk-...
VITE_AI_MODEL=gpt-4o-mini`}</pre>
          <p className="text-xs text-imperial-parchment/60 mt-2">
            支持任何 OpenAI Chat Completions 兼容接口 + Function Calling（Claude、DeepSeek、Kimi、通义、豆包等都兼容）。
          </p>
        </div>

        <p className="text-[11px] italic text-imperial-parchment/50 pt-4 border-t border-imperial-gold/20">
          Warhammer 40,000 & 所有相关商标归 Games Workshop Limited 所有。
          本项目为粉丝用爱发电，不涉及商业用途。
        </p>
      </div>
    </div>
  );
}
