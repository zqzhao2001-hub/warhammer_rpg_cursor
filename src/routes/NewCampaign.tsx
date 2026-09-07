import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ERAS } from '../data/eras';
import { DIFFICULTIES } from '../types';
import { loadAllTomes } from '../systems/experienceBook';
import { useCampaignStore } from '../store/campaignStore';
import type { Campaign, CampaignTone, DifficultyId, EraId, MissionType, FactionId } from '../types';
import { defaultMissionProgress } from '../systems/missionProgress';
import { clsx } from 'clsx';
import { Aquila } from '../components/Aquila';

const MISSION_TYPES: { id: MissionType; name: string; desc: string }[] = [
  { id: 'investigation', name: '调查', desc: '审判庭式的秘密探查，在蛛丝马迹中挖出异端。' },
  { id: 'warzone', name: '战区', desc: '大规模战役前线，炮火与血肉。' },
  { id: 'exploration', name: '探索', desc: '踏足未知星域，进入古墓或废弃星舰。' },
  { id: 'heist', name: '劫掠', desc: '潜入、偷窃、逃脱。重点在智斗与配合。' },
  { id: 'diplomacy', name: '外交', desc: '在星球之间斡旋，平息星球叛乱。' },
  { id: 'exterminatus', name: '灭绝令', desc: '一颗星球的彻底毁灭，或阻止其发生。' },
  { id: 'survival', name: '生存', desc: '在敌境中求生，资源极度匮乏。' },
  { id: 'rescue', name: '营救', desc: '深入敌后救出被俘者。' },
  { id: 'assassination', name: '暗杀', desc: '针对高价值目标的秘密清除任务。' },
];

const TONES: { id: CampaignTone; name: string; desc: string }[] = [
  { id: 'grimdark_horror', name: '严酷恐怖', desc: '绝望、恐惧、克苏鲁式的低语。' },
  { id: 'heroic', name: '英雄史诗', desc: '光荣、圣战、胜利的代价。' },
  { id: 'political', name: '政治阴谋', desc: '权谋、背叛、多方博弈。' },
  { id: 'action', name: '硬核动作', desc: '爆炸、枪林弹雨、链锯剑。' },
  { id: 'mystery', name: '神秘解谜', desc: '谜团、错综复杂的线索。' },
  { id: 'pulp', name: '肉感冒险', desc: '40K 版印第安纳琼斯式冒险。' },
];

const SECTORS = [
  { name: 'Calixis Sector (卡利克斯星域)', desc: 'Dark Heresy 经典舞台，Scintilla 首府。' },
  { name: 'Koronus Expanse (科罗努斯远疆)', desc: 'Rogue Trader 未知疆界。' },
  { name: 'Jericho Reach (杰里科之弯)', desc: 'Deathwatch 异形前线。' },
  { name: 'Spinward Front (反旋前线)', desc: 'Only War 漫长战场。' },
  { name: 'Screaming Vortex (尖啸漩涡)', desc: 'Black Crusade 混沌领域。' },
  { name: 'Nachmund Gauntlet (纳赫蒙德走廊)', desc: 'M42 新开战区。' },
  { name: 'Pariah Nexus (空灵枢纽)', desc: 'Necron 当前大本营。' },
  { name: 'Charadon Sector (查拉顿星域)', desc: 'Ork & Tyranid 混战之地。' },
  { name: 'Segmentum Solar (太阳星域)', desc: '泰拉所在的核心星域。' },
  { name: '自定义', desc: '让 AI 从 canon 中为你生成星区。' },
];

// 战役名生成素材
const CAMPAIGN_NAME_PREFIXES = [
  '卡利克斯', '奥斯特拉', '荷鲁斯', '荒星', '骨霜', '灰烬', '黄金', '深渊', '血月',
  '亚空间', '虚空', '圣徒', '十三号', '末日', '审判庭', '帝皇', '万机神', '混沌',
  '恐虐', '奸奇', '纳垢', '色孽', '猎杀', '永夜', '白骨', '罪影', '碎铁', '颂歌',
  '伊斯特凡', '泰拉', '卡迪安', '普洛斯佩罗', '马凯拉戈', '火星', '麦德鲁萨',
];
const CAMPAIGN_NAME_SUFFIXES = [
  '之涕', '之血', '之盟', '之影', '之眼', '之锋', '之誓', '挽歌', '圣约', '低语',
  '长夜', '余烬', '挽钟', '圣痕', '断章', '残响', '赎罪', '遗训', '证言', '折翼',
  '回声', '哀悼', '烙印', '赦令', '审判', '警钟', '第七封印', '十三之冠',
  '王座之影', '殉道', '裂隙', '最后一日', 'Exterminatus', 'Cicatrix',
];
const CAMPAIGN_NAME_STANDALONE = [
  'Exterminatus 33', '十三审判',
  '黑色塔罗', '卡迪安最后一日', '灰骑士的沉默', '赎罪者圣典',
  '亚空间之喉', '帝皇的眼泪', '黄金王座的呢喃', '猩红封印',
  '奸奇之手', '荷鲁斯之子',
];

function randomCampaignName(): string {
  if (Math.random() < 0.3) {
    return CAMPAIGN_NAME_STANDALONE[Math.floor(Math.random() * CAMPAIGN_NAME_STANDALONE.length)];
  }
  const p = CAMPAIGN_NAME_PREFIXES[Math.floor(Math.random() * CAMPAIGN_NAME_PREFIXES.length)];
  const s = CAMPAIGN_NAME_SUFFIXES[Math.floor(Math.random() * CAMPAIGN_NAME_SUFFIXES.length)];
  return `${p}${s}`;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export default function NewCampaign() {
  const navigate = useNavigate();
  const setCampaign = useCampaignStore((s) => s.setCampaign);
  const [step, setStep] = useState(0);
  const [selectedEra, setSelectedEra] = useState<EraId | null>(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyId | null>(null);
  const [playerCount, setPlayerCount] = useState<number>(1);
  const [selectedSector, setSelectedSector] = useState<string>('');
  const [selectedMission, setSelectedMission] = useState<MissionType | null>(null);
  const [selectedTone, setSelectedTone] = useState<CampaignTone | null>(null);
  const [campaignName, setCampaignName] = useState<string>('');
  const [inheritTomeId, setInheritTomeId] = useState<string | null>(null);

  const tomes = loadAllTomes();

  const canAdvance = () => {
    if (step === 0) return !!selectedEra;
    if (step === 1) return !!selectedDifficulty;
    if (step === 2) return !!selectedSector;
    if (step === 3) return !!selectedMission;
    if (step === 4) return !!selectedTone;
    if (step === 5) return campaignName.trim().length > 0;
    return true;
  };

  // ---------- 随机化 ----------
  const randomizeCurrentStep = () => {
    if (step === 0) setSelectedEra(pick(ERAS).id);
    if (step === 1) {
      setSelectedDifficulty(pick(DIFFICULTIES).id);
      setPlayerCount(Math.floor(Math.random() * 10) + 1);
    }
    if (step === 2) setSelectedSector(pick(SECTORS).name);
    if (step === 3) setSelectedMission(pick(MISSION_TYPES).id);
    if (step === 4) setSelectedTone(pick(TONES).id);
    if (step === 5) setCampaignName(randomCampaignName());
    if (step === 6) {
      if (tomes.length > 0 && Math.random() < 0.5) {
        setInheritTomeId(pick(tomes).id);
      } else {
        setInheritTomeId(null);
      }
    }
  };

  /** 帝皇掷骰：一键随机剩余全部（从第 2 步以后） */
  const randomizeRemaining = () => {
    setSelectedSector(pick(SECTORS).name);
    setSelectedMission(pick(MISSION_TYPES).id);
    setSelectedTone(pick(TONES).id);
    setCampaignName(randomCampaignName());
    setInheritTomeId(tomes.length > 0 && Math.random() < 0.4 ? pick(tomes).id : null);
  };

  const handleStart = () => {
    if (!selectedEra || !selectedDifficulty || !selectedMission || !selectedTone) return;
    const diff = DIFFICULTIES.find((d) => d.id === selectedDifficulty)!;
    const tome = tomes.find((t) => t.id === inheritTomeId);
    const campaign: Campaign = {
      id: `camp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name: campaignName,
      era: selectedEra,
      sector: selectedSector,
      difficulty: selectedDifficulty,
      playerCount,
      missionType: selectedMission,
      hostileFaction: [] as FactionId[],
      tone: selectedTone,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      characters: [],
      sceneLog: [
        {
          id: `scene_0`,
          timestamp: Date.now(),
          type: 'narration',
          content:
            `战役「${campaignName}」启动。时代：${ERAS.find((e) => e.id === selectedEra)?.name}。星域：${selectedSector}。\n\nAI GM 将在你完成角色创建后，为你们编织一段独一无二的剧本……`,
        },
      ],
      currentSceneIndex: 0,
      rewindCharges: diff.rewindCharges,
      rewindUsed: 0,
      snapshots: [],
      worldState: {
        chaosIncursionLevel: 0,
        imperiumAttention: 0,
        warpStormLevel: 0,
        flags: {},
        knownNpcs: [],
        discoveredLocations: [],
        heresyWatchCount: 0,
        easterEggsTriggered: [],
      },
      inheritedLegacy: tome,
      status: 'active',
      currentRound: 1,
      actedThisRound: [],
      missionProgress: defaultMissionProgress(selectedMission),
    };
    setCampaign(campaign);
    navigate('/character-create');
  };

  return (
    <div className="min-h-screen px-6 py-10 max-w-6xl mx-auto relative z-10">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Aquila size={48} />
          <div>
            <h1 className="text-2xl md:text-3xl">铸造新战役</h1>
            <p className="text-imperial-gold/60 text-xs tracking-widest mt-1">STEP {step + 1} / 7</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={randomizeCurrentStep}
            className="warp-button text-xs px-4 py-2"
            title="随机选择本步骤"
          >
            🎲 本步随机
          </button>
          <button onClick={() => navigate('/')} className="imperial-button text-xs px-4 py-2">
            返回
          </button>
        </div>
      </div>

      {/* Progress */}
      <div className="flex gap-1 mb-8">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className={clsx(
              'h-1 flex-1 transition-all',
              i <= step ? 'bg-imperial-gold' : 'bg-imperial-gold/20'
            )}
          />
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.3 }}
        >
          {step === 0 && <EraStep selected={selectedEra} onSelect={setSelectedEra} />}
          {step === 1 && (
            <DifficultyStep
              selected={selectedDifficulty}
              onSelect={setSelectedDifficulty}
              playerCount={playerCount}
              onPlayerCountChange={setPlayerCount}
              onRandomizeRemaining={randomizeRemaining}
              canRandomizeRemaining={!!selectedDifficulty}
            />
          )}
          {step === 2 && <SectorStep selected={selectedSector} onSelect={setSelectedSector} />}
          {step === 3 && <MissionStep selected={selectedMission} onSelect={setSelectedMission} />}
          {step === 4 && <ToneStep selected={selectedTone} onSelect={setSelectedTone} />}
          {step === 5 && (
            <NameStep
              name={campaignName}
              setName={setCampaignName}
              onRandom={() => setCampaignName(randomCampaignName())}
            />
          )}
          {step === 6 && (
            <LegacyStep tomes={tomes} selectedId={inheritTomeId} onSelect={setInheritTomeId} />
          )}
        </motion.div>
      </AnimatePresence>

      <div className="flex justify-between mt-10">
        <button
          disabled={step === 0}
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          className="imperial-button"
        >
          ← 返回
        </button>
        {step < 6 ? (
          <button
            disabled={!canAdvance()}
            onClick={() => setStep((s) => s + 1)}
            className="imperial-button"
          >
            继续 →
          </button>
        ) : (
          <button onClick={handleStart} className="danger-button">
            为了帝皇！启动战役
          </button>
        )}
      </div>
    </div>
  );
}

// ===== Sub steps =====
function EraStep({
  selected,
  onSelect,
}: {
  selected: EraId | null;
  onSelect: (id: EraId) => void;
}) {
  return (
    <div>
      <h2 className="text-xl mb-2">选择时代</h2>
      <p className="text-imperial-gold/60 text-sm mb-6">
        从 M-60 天堂之战到 M42 黑暗帝国晚期，每一个时代都拥有独特的威胁与机遇。
      </p>
      <div className="grid md:grid-cols-2 gap-4">
        {ERAS.map((era) => (
          <button
            key={era.id}
            onClick={() => onSelect(era.id)}
            className={clsx(
              'parchment-card text-left transition-all',
              selected === era.id
                ? 'border-imperial-gold shadow-imperial-glow'
                : 'opacity-70 hover:opacity-100'
            )}
          >
            <div className="flex justify-between items-start mb-2">
              <h3 className="text-lg text-imperial-gold">{era.name}</h3>
              <span className="text-xs font-mono text-imperial-gold/60">{era.year}</span>
            </div>
            <p className="text-xs text-imperial-gold/50 tracking-widest mb-2">{era.nameEn}</p>
            <p className="italic text-sm text-imperial-parchment/70 mb-3">"{era.tagline}"</p>
            <p className="text-xs text-imperial-parchment/60 leading-relaxed">{era.description}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

function DifficultyStep({
  selected,
  onSelect,
  playerCount,
  onPlayerCountChange,
  onRandomizeRemaining,
  canRandomizeRemaining,
}: {
  selected: DifficultyId | null;
  onSelect: (id: DifficultyId) => void;
  playerCount: number;
  onPlayerCountChange: (n: number) => void;
  onRandomizeRemaining: () => void;
  canRandomizeRemaining: boolean;
}) {
  return (
    <div>
      <h2 className="text-xl mb-2">难度 + 队伍规模</h2>
      <p className="text-imperial-gold/60 text-sm mb-6">
        "亚空间之潮" (Echo of the Warp)：选择越高的难度，你能在时间中回溯的次数越少。
        回溯可将战役状态恢复到上一个关键节点。用尽后若角色死亡，将转化为「经验之书」，下一任角色可继承。
      </p>

      <h3 className="text-sm text-imperial-gold/80 mb-3 tracking-widest">难度</h3>
      <div className="grid md:grid-cols-2 gap-4 mb-8">
        {DIFFICULTIES.map((d) => (
          <button
            key={d.id}
            onClick={() => onSelect(d.id)}
            className={clsx(
              'parchment-card text-left transition-all',
              selected === d.id
                ? 'border-imperial-gold shadow-imperial-glow'
                : 'opacity-70 hover:opacity-100'
            )}
          >
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-lg">{d.name}</h3>
              <div className="text-right">
                <div className="font-mono text-2xl text-imperial-gold">{d.rewindCharges}</div>
                <div className="text-[10px] text-imperial-gold/60 tracking-widest">REWIND</div>
              </div>
            </div>
            <p className="text-xs text-imperial-gold/50 tracking-widest mb-2">{d.nameEn}</p>
            <p className="italic text-sm text-imperial-parchment/70 mb-2">"{d.tagline}"</p>
            <p className="text-xs text-imperial-parchment/60">{d.description}</p>
          </button>
        ))}
      </div>

      <h3 className="text-sm text-imperial-gold/80 mb-3 tracking-widest">
        队伍规模 · {playerCount} 人
      </h3>
      <div className="parchment-card">
        <input
          type="range"
          min={1}
          max={10}
          value={playerCount}
          onChange={(e) => onPlayerCountChange(Number(e.target.value))}
          className="w-full accent-imperial-gold"
        />
        <div className="flex justify-between text-xs text-imperial-gold/50 mt-1">
          <span>1 人 单兵</span>
          <span>5 人 标准小队</span>
          <span>10 人 大规模行动</span>
        </div>
      </div>

      <div className="divider-aquila my-8">
        <span>⚜</span>
      </div>

      <div className="parchment-card border-warp-shimmer/40">
        <h3 className="text-sm text-warp-shimmer tracking-widest mb-2">帝皇掷骰 (Emperor's Dice)</h3>
        <p className="text-xs text-imperial-parchment/70 mb-4">
          已选好难度与人数？让命运之骰为你敲定**剩余所有选项**（星域 · 任务 · 基调 · 战役名 · 继承）。
          一秒钟进入游戏。
        </p>
        <button
          onClick={onRandomizeRemaining}
          disabled={!canRandomizeRemaining}
          className="warp-button text-xs px-6 py-2"
        >
          🎲🎲🎲 掷出命运（一键随机剩余全部）
        </button>
        {!canRandomizeRemaining && (
          <p className="text-[11px] text-imperial-gold/50 mt-2">请先选择一个难度。</p>
        )}
      </div>
    </div>
  );
}

function SectorStep({
  selected,
  onSelect,
}: {
  selected: string;
  onSelect: (s: string) => void;
}) {
  return (
    <div>
      <h2 className="text-xl mb-2">星域选择</h2>
      <p className="text-imperial-gold/60 text-sm mb-6">你们的战役将在哪个星区展开？</p>
      <div className="grid md:grid-cols-2 gap-3">
        {SECTORS.map((s) => (
          <button
            key={s.name}
            onClick={() => onSelect(s.name)}
            className={clsx(
              'parchment-card text-left transition-all py-4',
              selected === s.name
                ? 'border-imperial-gold shadow-imperial-glow'
                : 'opacity-70 hover:opacity-100'
            )}
          >
            <h3 className="text-sm mb-1 text-imperial-gold">{s.name}</h3>
            <p className="text-xs text-imperial-parchment/60">{s.desc}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

function MissionStep({
  selected,
  onSelect,
}: {
  selected: MissionType | null;
  onSelect: (m: MissionType) => void;
}) {
  return (
    <div>
      <h2 className="text-xl mb-2">任务类型</h2>
      <p className="text-imperial-gold/60 text-sm mb-6">为你们的角色设定主要任务轨迹。</p>
      <div className="grid md:grid-cols-3 gap-3">
        {MISSION_TYPES.map((m) => (
          <button
            key={m.id}
            onClick={() => onSelect(m.id)}
            className={clsx(
              'parchment-card text-left transition-all py-4',
              selected === m.id
                ? 'border-imperial-gold shadow-imperial-glow'
                : 'opacity-70 hover:opacity-100'
            )}
          >
            <h3 className="text-sm mb-1 text-imperial-gold">{m.name}</h3>
            <p className="text-xs text-imperial-parchment/60">{m.desc}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

function ToneStep({
  selected,
  onSelect,
}: {
  selected: CampaignTone | null;
  onSelect: (t: CampaignTone) => void;
}) {
  return (
    <div>
      <h2 className="text-xl mb-2">基调选择</h2>
      <p className="text-imperial-gold/60 text-sm mb-6">AI GM 会根据此基调调整叙事笔触。</p>
      <div className="grid md:grid-cols-3 gap-3">
        {TONES.map((t) => (
          <button
            key={t.id}
            onClick={() => onSelect(t.id)}
            className={clsx(
              'parchment-card text-left transition-all py-4',
              selected === t.id
                ? 'border-imperial-gold shadow-imperial-glow'
                : 'opacity-70 hover:opacity-100'
            )}
          >
            <h3 className="text-sm mb-1 text-imperial-gold">{t.name}</h3>
            <p className="text-xs text-imperial-parchment/60">{t.desc}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

function NameStep({
  name,
  setName,
  onRandom,
}: {
  name: string;
  setName: (n: string) => void;
  onRandom: () => void;
}) {
  return (
    <div>
      <h2 className="text-xl mb-2">命名战役</h2>
      <p className="text-imperial-gold/60 text-sm mb-6">
        为你们的故事起一个名字。这将被刻入审判庭档案。
      </p>
      <div className="space-y-4 max-w-xl">
        <label className="block text-xs tracking-widest text-imperial-gold/70 mb-2">战役名</label>
        <div className="flex gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例如：卡利克斯之涕"
            className="flex-1 bg-imperial-black/60 border border-imperial-gold/30 rounded-sm px-4 py-3 text-imperial-parchment focus:border-imperial-gold focus:outline-none font-body"
          />
          <button
            onClick={onRandom}
            className="warp-button text-xs px-4 py-2 whitespace-nowrap"
            title="随机生成 40K 风格战役名"
          >
            🎲 随机命名
          </button>
        </div>
        <p className="text-[11px] text-imperial-gold/50 mt-2">
          提示：点击右侧按钮可随机生成 40K 风格的战役名。
        </p>
      </div>
    </div>
  );
}

function LegacyStep({
  tomes,
  selectedId,
  onSelect,
}: {
  tomes: ReturnType<typeof loadAllTomes>;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}) {
  return (
    <div>
      <h2 className="text-xl mb-2">经验之书（可选）</h2>
      <p className="text-imperial-gold/60 text-sm mb-6">
        你可以让某位前任殉难者的记忆流入新角色；或者召回一位曾完成任务的<span className="text-imperial-gold">「成名英雄」</span>——
        保留全部属性、技能、命运点与养成，背包与情报在新征程中清空从头收集。
      </p>
      {tomes.length === 0 ? (
        <p className="parchment-card italic text-imperial-parchment/60">
          审判庭档案室空荡无人。当有角色死亡后，这里会出现他们的经验之书。
        </p>
      ) : (
        <div className="grid md:grid-cols-2 gap-3">
          <button
            onClick={() => onSelect(null)}
            className={clsx(
              'parchment-card text-left transition-all py-4',
              selectedId === null
                ? 'border-imperial-gold shadow-imperial-glow'
                : 'opacity-70 hover:opacity-100'
            )}
          >
            <h3 className="text-sm mb-1 text-imperial-gold">⌀ 无继承</h3>
            <p className="text-xs text-imperial-parchment/60">从零开始。无负担，亦无恩赐。</p>
          </button>
          {tomes.map((t) => {
            const isVictor = !!t.victorySnapshot;
            return (
              <button
                key={t.id}
                onClick={() => onSelect(t.id)}
                className={clsx(
                  'parchment-card text-left transition-all py-4 relative',
                  selectedId === t.id
                    ? 'border-imperial-gold shadow-imperial-glow'
                    : 'opacity-70 hover:opacity-100',
                  isVictor && 'border-imperial-gold'
                )}
              >
                <div className="absolute top-2 right-2 text-[9px] tracking-widest px-1.5 py-0.5 border"
                  style={{
                    borderColor: isVictor ? '#c9a14a' : '#b44',
                    color: isVictor ? '#c9a14a' : '#e98',
                  }}
                >
                  {isVictor ? '✪ 成名英雄' : '† 阵亡'}
                </div>
                <h3 className="text-sm mb-1 text-imperial-gold pr-20">
                  {t.characterName} · {t.fateEpithet}
                </h3>
                <p className="italic text-xs text-imperial-parchment/70 mb-1">"{t.epitaph}"</p>
                {isVictor && t.victorySnapshot ? (
                  <p className="text-[11px] text-imperial-gold/80">
                    完整召回：保留 XP {t.victorySnapshot.xp.total} · 命运{' '}
                    {t.victorySnapshot.fatePoints.max} · 天赋 {t.victorySnapshot.talents.length} ·
                    技能 {Object.keys(t.victorySnapshot.skills).length}
                    <br />
                    <span className="text-imperial-parchment/50">
                      背包与情报将在新战役中清零
                    </span>
                  </p>
                ) : (
                  <p className="text-[11px] text-imperial-parchment/50">
                    遗产：+{t.xpBequeathed} XP · {t.relics.length} 件遗物 · 污染{' '}
                    {t.corruptionTaint} · 创伤 {t.insanityScar}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
