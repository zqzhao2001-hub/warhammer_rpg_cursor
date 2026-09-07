import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FACTIONS, getFactionsByEra } from '../data/factions';
import { useCampaignStore } from '../store/campaignStore';
import { applyLegacyToCharacter, applyVictorySnapshotToCharacter } from '../systems/experienceBook';
import { rollFormula } from '../systems/dice';
import { getStartingLoadout } from '../systems/startingLoadouts';
import type { Character, Characteristics, FactionId } from '../types';
import { CHARACTERISTIC_NAMES } from '../types';
import { clsx } from 'clsx';

export default function CharacterCreate() {
  const navigate = useNavigate();
  const campaign = useCampaignStore((s) => s.currentCampaign);
  const updateCampaign = useCampaignStore((s) => s.updateCampaign);

  const [name, setName] = useState('');
  const [selectedFaction, setSelectedFaction] = useState<FactionId | null>(null);
  const [characteristics, setCharacteristics] = useState<Characteristics>(() =>
    rollCharacteristics()
  );
  // 锁定首次掷骰的总值，后续 +/- 调整不允许越过这个上限（总值守恒）
  const [lockedTotal, setLockedTotal] = useState<number>(() =>
    Object.values(characteristics).reduce((a, b) => a + b, 0)
  );

  if (!campaign) {
    navigate('/new');
    return null;
  }

  const availableFactions = getFactionsByEra(campaign.era);

  // 多人玩家：按 playerCount 依次创建角色
  const createdCount = campaign.characters.length;
  const plannedTotal = Math.max(1, campaign.playerCount);
  const isExtraSlot = createdCount >= plannedTotal; // 已达规划人数，仍要再加 = 追加模式
  const totalToCreate = isExtraSlot ? createdCount + 1 : plannedTotal;
  const currentSlot = createdCount + 1;
  const isLastCharacter = currentSlot >= totalToCreate;

  const handleReroll = () => {
    const rolled = rollCharacteristics();
    setCharacteristics(rolled);
    setLockedTotal(Object.values(rolled).reduce((a, b) => a + b, 0));
  };

  const handleRandomName = () => {
    setName(randomCharacterName(selectedFaction));
  };

  const resetForm = () => {
    setName('');
    setSelectedFaction(null);
    const rolled = rollCharacteristics();
    setCharacteristics(rolled);
    setLockedTotal(Object.values(rolled).reduce((a, b) => a + b, 0));
  };

  // 手动 ±1 点数调整（总值守恒 + 单项 clamp 到 [15, 80]）
  const CHAR_MIN = 15;
  const CHAR_MAX = 80;
  const currentTotal = Object.values(characteristics).reduce((a, b) => a + b, 0);
  const remainingPoints = lockedTotal - currentTotal; // 剩余可分配点数（可为负，说明超了）

  const adjustCharacteristic = (key: keyof Characteristics, delta: number) => {
    setCharacteristics((prev) => {
      const next = prev[key] + delta;
      if (next < CHAR_MIN || next > CHAR_MAX) return prev;
      if (delta > 0) {
        // + 方向：重新根据 prev 算剩余点数，避免快速连点时用到过期的渲染值
        const total = Object.values(prev).reduce((a, b) => a + b, 0);
        if (lockedTotal - total < delta) return prev;
      }
      return { ...prev, [key]: next };
    });
  };

  const handleCreate = () => {
    if (!selectedFaction || !name.trim()) return;
    const faction = FACTIONS.find((f) => f.id === selectedFaction)!;
    const career = faction.careers[0];

    // 按阵营推算伤口上限（战士类更高）
    const bigFrameFactions: FactionId[] = [
      'adeptus_astartes', 'deathwatch', 'grey_knights', 'adeptus_custodes',
      'chaos_space_marines', 'chaos_knights', 'thunder_warriors',
    ];
    const woundsMax = bigFrameFactions.includes(selectedFaction) ? 18 : 10;
    // 按敏捷推算初始行动点
    const agi = characteristics.ag;
    const apMax = Math.max(2, Math.min(5, Math.floor(agi / 15) + 1));

    // 根据阵营/职业判断需要初始化哪些"特色"属性
    const fAlign = faction.alignment;
    const isPsykerCareer = /psyk|librari|sorcer|seer|oracle/i.test(career);
    const isWarrior = bigFrameFactions.includes(selectedFaction) || ['orks', 'astra_militarum'].includes(selectedFaction);
    const isFanatic = /priest|sister|canoness|preacher/i.test(career) || selectedFaction === 'adepta_sororitas';
    const isLeader = /command|captain|lord|warlord|trader|master/i.test(career) || selectedFaction === 'rogue_traders';

    const baseChar: Character = {
      id: `char_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name,
      faction: selectedFaction,
      career,
      era: campaign.era,
      characteristics,
      wounds: { current: woundsMax, max: woundsMax },
      fatePoints: { current: 3, max: 3 },
      corruption: 0,
      insanity: 0,
      influence: 20,
      requisition: 20,
      infamy: fAlign === 'chaos' ? 10 : 0,
      xp: { total: 1000, unspent: 1000 },
      skills: {},
      talents: [],
      equipment: [],
      // 每位角色独享一套出生装备——按阵营定制的武器/护甲/圣物。
      // 这是角色个人物品，不与队友共享；背包/负重也相互隔离。
      inventory: getStartingLoadout(selectedFaction),
      mutations: [],
      disorders: [],
      // 新增动态属性
      actionPoints: { current: apMax, max: apMax },
      rage: isWarrior || fAlign === 'chaos' ? 0 : undefined,
      psychicCharge: isPsykerCareer ? 30 : undefined,
      faith: isFanatic ? 60 : undefined,
      command: isLeader ? 50 : undefined,
    };

    // 继承印记仅应用于队伍中的第一位角色（只继承一次）
    const shouldInherit = campaign.inheritedLegacy && createdCount === 0;
    const final = shouldInherit
      ? campaign.inheritedLegacy!.victorySnapshot
        ? applyVictorySnapshotToCharacter(baseChar, campaign.inheritedLegacy!)
        : applyLegacyToCharacter(baseChar, campaign.inheritedLegacy!)
      : baseChar;

    updateCampaign((c) => {
      c.characters.push(final);
    });

    if (isLastCharacter) {
      navigate('/game');
    } else {
      // 重置表单开始下一位的登记
      resetForm();
    }
  };

  const handleUndoLast = () => {
    if (createdCount === 0) return;
    if (!confirm('撤销上一位登记的角色？其属性/姓名/阵营将全部清空。')) return;
    updateCampaign((c) => {
      c.characters.pop();
    });
  };

  return (
    <div className="min-h-screen px-6 py-10 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-4 gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl md:text-3xl">
            铸造角色 <span className="text-sm text-imperial-gold/60 ml-4">{campaign.name}</span>
          </h1>
          <p className="text-xs text-imperial-gold/70 mt-1 tracking-widest">
            {isExtraSlot ? (
              <>
                <span className="text-warp-shimmer">追加登记</span> · 超出规划人数 (原
                {plannedTotal} 位)
              </>
            ) : (
              <>
                第 <span className="text-imperial-gold font-mono text-base">{currentSlot}</span>
                <span className="text-imperial-gold/50"> / {totalToCreate}</span> 位船员登记
                {totalToCreate > 1 && !isLastCharacter && (
                  <span className="text-imperial-gold/60 ml-2">· 完成后可继续登记下一位</span>
                )}
                {totalToCreate > 1 && isLastCharacter && createdCount > 0 && (
                  <span className="text-warp-shimmer ml-2">· 最后一位！</span>
                )}
              </>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          {createdCount > 0 && (
            <button onClick={handleUndoLast} className="warp-button text-xs px-4 py-2">
              ↶ 撤销上一位
            </button>
          )}
          <button onClick={() => navigate('/new')} className="imperial-button text-xs px-4 py-2">
            重新创建战役
          </button>
        </div>
      </div>

      {/* 进度指示器 */}
      {!isExtraSlot && totalToCreate > 1 && (
        <div className="flex items-center gap-2 mb-6 flex-wrap">
          {Array.from({ length: totalToCreate }).map((_, i) => {
            const done = i < createdCount;
            const current = i === createdCount;
            const char = campaign.characters[i];
            return (
              <div
                key={i}
                className={clsx(
                  'border rounded-sm px-3 py-1.5 text-xs transition-all',
                  done && 'border-imperial-gold/60 bg-imperial-gold/10 text-imperial-gold',
                  current && 'border-warp-shimmer bg-warp-shimmer/10 text-warp-shimmer animate-pulse',
                  !done && !current && 'border-imperial-gold/20 text-imperial-gold/40'
                )}
              >
                <span className="font-mono mr-1">{i + 1}.</span>
                {done && char ? char.name : current ? '登记中……' : '待登记'}
              </div>
            );
          })}
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <motion.div
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          className="parchment-card"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg">姓名</h2>
            <button
              onClick={handleRandomName}
              className="imperial-button text-xs px-3 py-1.5"
              title={selectedFaction ? '按当前阵营风格生成' : '随机生成一个名字'}
            >
              🎲 随机命名
            </button>
          </div>
          <div className="flex gap-2 mb-6">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：Gideon Voss / 格狄恩·沃斯"
              className="flex-1 bg-imperial-black/60 border border-imperial-gold/30 rounded-sm px-4 py-3 text-imperial-parchment focus:border-imperial-gold focus:outline-none font-body"
            />
          </div>

          <div className="flex items-end justify-between mb-3 gap-3">
            <h2 className="text-lg">属性骰 (Dark Heresy 2e)</h2>
            <div className="text-[11px] text-imperial-gold/70 tracking-wider font-mono">
              <span className="text-imperial-parchment/60 mr-1">总值</span>
              <span className={clsx(currentTotal > lockedTotal && 'text-red-400')}>
                {currentTotal}
              </span>
              <span className="text-imperial-gold/40">/{lockedTotal}</span>
              {remainingPoints !== 0 && (
                <span
                  className={clsx(
                    'ml-2 px-1.5 py-0.5 border rounded-sm text-[10px]',
                    remainingPoints > 0
                      ? 'text-imperial-goldLight border-imperial-gold/40'
                      : 'text-red-400 border-red-500/40'
                  )}
                >
                  {remainingPoints > 0 ? `余 ${remainingPoints} 点` : `超 ${-remainingPoints} 点`}
                </span>
              )}
            </div>
          </div>
          <p className="text-[10px] text-imperial-gold/50 mb-2 tracking-wider">
            可用 ± 在各项间重新分配；单项范围 {CHAR_MIN}–{CHAR_MAX}，总值保持不变。
          </p>
          <div className="grid grid-cols-3 gap-2 mb-4">
            {(Object.keys(characteristics) as (keyof Characteristics)[]).map((k) => {
              const v = characteristics[k];
              const canInc = v < CHAR_MAX && remainingPoints > 0;
              const canDec = v > CHAR_MIN;
              return (
                <div
                  key={k}
                  className="bg-imperial-black/40 border border-imperial-gold/20 rounded-sm p-2 text-center"
                >
                  <div className="text-[10px] text-imperial-gold/60 tracking-widest">
                    {CHARACTERISTIC_NAMES[k].zh}
                  </div>
                  <div className="flex items-center justify-center gap-1.5 mt-1">
                    <button
                      type="button"
                      onClick={() => adjustCharacteristic(k, -1)}
                      disabled={!canDec}
                      className={clsx(
                        'w-6 h-6 flex items-center justify-center rounded-sm border transition-all text-sm',
                        canDec
                          ? 'border-imperial-gold/40 text-imperial-gold hover:border-imperial-gold hover:bg-imperial-gold/10'
                          : 'border-imperial-gold/10 text-imperial-gold/20 cursor-not-allowed'
                      )}
                      aria-label={`减少 ${CHARACTERISTIC_NAMES[k].zh}`}
                    >
                      −
                    </button>
                    <div className="text-2xl font-mono text-imperial-gold min-w-[2.5ch]">
                      {v}
                    </div>
                    <button
                      type="button"
                      onClick={() => adjustCharacteristic(k, 1)}
                      disabled={!canInc}
                      className={clsx(
                        'w-6 h-6 flex items-center justify-center rounded-sm border transition-all text-sm',
                        canInc
                          ? 'border-imperial-gold/40 text-imperial-gold hover:border-imperial-gold hover:bg-imperial-gold/10'
                          : 'border-imperial-gold/10 text-imperial-gold/20 cursor-not-allowed'
                      )}
                      aria-label={`增加 ${CHARACTERISTIC_NAMES[k].zh}`}
                    >
                      +
                    </button>
                  </div>
                  <div className="text-[9px] text-imperial-gold/50">{CHARACTERISTIC_NAMES[k].en}</div>
                </div>
              );
            })}
          </div>
          <button onClick={handleReroll} className="imperial-button text-xs px-4 py-2">
            重新掷骰 (2d10+25)
          </button>

          {campaign.inheritedLegacy && (
            <div className="mt-6 parchment-card border-warp-shimmer/40">
              <h3 className="text-sm text-warp-shimmer mb-2">✦ 继承印记</h3>
              <p className="italic text-xs text-imperial-parchment/80 mb-1">
                "{campaign.inheritedLegacy.epitaph}"
              </p>
              <p className="text-[11px] text-imperial-parchment/60">
                继承自 {campaign.inheritedLegacy.characterName}（{campaign.inheritedLegacy.fateEpithet}）
              </p>
              <p className="text-[11px] text-imperial-gold/70 mt-2">
                +{campaign.inheritedLegacy.xpBequeathed} XP，{campaign.inheritedLegacy.relics.length} 件遗物，
                污染 +{Math.floor(campaign.inheritedLegacy.corruptionTaint / 2)}，创伤 +
                {Math.floor(campaign.inheritedLegacy.insanityScar / 2)}
              </p>
            </div>
          )}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          className="parchment-card"
        >
          <h2 className="text-lg mb-4">阵营选择</h2>
          <p className="text-xs text-imperial-gold/60 mb-4">
            当前时代可选阵营（共 {availableFactions.length} 个）
          </p>
          <div className="max-h-[500px] overflow-y-auto pr-2 space-y-2">
            {availableFactions.map((f) => (
              <button
                key={f.id}
                onClick={() => setSelectedFaction(f.id)}
                className={clsx(
                  'w-full text-left p-3 border rounded-sm transition-all',
                  selectedFaction === f.id
                    ? 'border-imperial-gold bg-imperial-gold/10 shadow-imperial-glow'
                    : 'border-imperial-gold/20 hover:border-imperial-gold/50'
                )}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <div className="text-sm text-imperial-gold">{f.name}</div>
                    <div className="text-[10px] text-imperial-gold/50 tracking-widest">{f.nameEn}</div>
                  </div>
                  <span
                    className={clsx(
                      'text-[10px] px-2 py-0.5 rounded uppercase tracking-widest',
                      f.alignment === 'imperium' && 'bg-imperial-gold/20 text-imperial-gold',
                      f.alignment === 'chaos' && 'bg-chaos-khorne/30 text-red-300',
                      f.alignment === 'xenos' && 'bg-warp-shimmer/20 text-purple-300',
                      f.alignment === 'neutral' && 'bg-imperial-steel text-imperial-parchment'
                    )}
                  >
                    {f.alignment}
                  </span>
                </div>
                <p className="text-xs text-imperial-parchment/60 mt-1">{f.tagline}</p>
              </button>
            ))}
          </div>
        </motion.div>
      </div>

      <div className="flex justify-end mt-8 gap-3">
        <button
          onClick={handleCreate}
          disabled={!name.trim() || !selectedFaction}
          className="danger-button"
        >
          {isExtraSlot
            ? '登记追加角色，返回战役 →'
            : isLastCharacter
            ? totalToCreate > 1
              ? '登记最后一位，开始战役 →'
              : '登记在案，开始战役 →'
            : `登记本位，继续下一位 (${currentSlot + 1}/${totalToCreate}) →`}
        </button>
      </div>
    </div>
  );
}

function rollCharacteristics(): Characteristics {
  const g = () => {
    const r = rollFormula('2d10').total;
    return 25 + r;
  };
  return { ws: g(), bs: g(), s: g(), t: g(), ag: g(), int: g(), per: g(), wp: g(), fel: g() };
}

// ============================================================
// 随机名字生成器
// ----------------------------------------------------------
// 根据阵营倾向选用不同命名池，生成 "EN / 中文音译 · 称号" 风格的名字
// ============================================================

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

// Imperium: Gothic / Latin / Germanic 风
const IMPERIUM_FIRST = [
  'Gideon', 'Kaelen', 'Marcus', 'Drakon', 'Helbrecht', 'Silas', 'Magnus', 'Arkhan',
  'Corvus', 'Thane', 'Lucius', 'Cassian', 'Severus', 'Leonidas', 'Victor', 'Octavian',
  'Titus', 'Ignatius', 'Roboute', 'Sigismund', 'Vorenus', 'Cato', 'Hadrian', 'Ezekiel',
  'Malachi', 'Raziel', 'Sabbat', 'Holt', 'Decimus', 'Florian', 'Theodoric',
];
const IMPERIUM_FIRST_F = [
  'Helena', 'Celestine', 'Meridia', 'Valeria', 'Adrastia', 'Morrigan', 'Verenia',
  'Seraphina', 'Octavia', 'Livia', 'Cassandra', 'Augusta', 'Ephrael', 'Miriael',
  'Sabine', 'Inara', 'Tyra', 'Solenne', 'Portia',
];
const IMPERIUM_LAST = [
  'Voss', 'Dorn', 'Tiberius', 'Kryptman', 'Valinar', 'Marcellus', 'Orlok', 'Thrax',
  'Greel', 'Yarrick', 'Kerrigan', 'Draven', 'Volkan', 'Throne', 'Carnak', 'Rhodes',
  'Eisenhorn', 'Cain', 'Ravenor', 'Stern', 'Aemos', 'Gaunt', 'Larkin', 'Straken',
  'Ciaphas', 'Bronzewing', 'Kasr-Holn', 'Ulanti', 'Venator', 'Hellsgate',
];

// Imperium 中文音译池
const IMPERIUM_CN_FIRST = [
  '格狄恩', '卡伦', '马库斯', '德拉孔', '赫尔布雷希特', '西拉斯', '马格努斯', '阿尔坎',
  '科尔乌斯', '赛恩', '卢修斯', '卡西安', '塞维鲁斯', '列奥尼达', '维克托', '奥克塔维安',
  '提图斯', '伊格内修斯', '罗伯特', '西吉斯蒙德', '赫莲娜', '瓦莱丽娅', '莫里甘',
];
const IMPERIUM_CN_LAST = [
  '沃斯', '多恩', '提比略', '瓦利纳', '马塞卢斯', '奥洛克', '思拉克斯', '格瑞尔',
  '亚里克', '凯瑞根', '德拉文', '沃尔坎', '王座', '卡纳克', '艾森霍恩', '凯恩',
  '拉瓦诺', '斯特恩', '冈特', '斯特拉肯', '西法斯', '乌兰提', '维纳特',
];

// Chaos: 腐化、断裂、咒喃感
const CHAOS_FIRST = [
  'Abaddon', 'Urien', 'Malek', 'Zarakynel', 'Vashtorr', 'Kor Phaeron', 'Erebus',
  'Fabius', 'Typhus', 'Ahriman', 'Lucius', 'Maloghurst', 'Huron', 'Skarbrand',
  'Baalzephon', 'Karsh', 'Moros', 'Drach\'nyen', 'Grulsvyth', 'Skarr',
];
const CHAOS_LAST = [
  'the Despoiler', 'Blackheart', 'the Damned', 'Thricefold', 'the Unbroken',
  'Blood-drinker', 'Warpsong', 'Soul-eater', 'the Betrayer', 'the Cursed',
  'Thousand-eyes', 'of the Black Crown', 'the Flayer', 'Skullforge',
];
const CHAOS_CN_FIRST = [
  '阿巴顿', '乌瑞恩', '玛莱克', '沃什托尔', '科尔·费隆', '埃雷布斯', '法比乌斯',
  '泰夫斯', '阿赫利曼', '卢修斯', '胡隆', '斯卡布兰德', '巴勒泽封', '莫洛斯',
];
const CHAOS_CN_LAST = [
  '蹂躏者', '黑心', '被诅咒的', '三叠者', '不灭者', '饮血者', '亚空间吟唱者',
  '噬魂者', '背弃者', '千眼', '剥皮者', '骨锻者',
];

// Eldar (Asuryani): 音韵优雅
const ELDAR = [
  'Illian Farsight', 'Caeris Moonblade', 'Eldrad Ulthran', 'Yvraine Shadowweaver',
  'Maugan Ra', 'Jain Zar', 'Prince Yriel', 'Asurmen the Hand of Asuryan',
  'Karandras the Shadow Hunter', 'Fuegan the Burning Lance',
];
const ELDAR_CN = [
  '伊利安·远视', '凯瑞斯·月刃', '艾尔德拉·乌尔斯兰', '伊芙兰尼·影织者',
  '毛甘·拉', '简·查尔', '伊瑞尔王子', '阿苏曼', '卡兰崔斯', '富耶甘',
];

// Ork
const ORK = [
  'Ghazghkull Thraka', 'Grukk Face-rippa', 'Zodgrod Wortsnagga', 'Badrukk',
  'Dakka-Gob', 'Skarrz', 'Nazdreg', 'Wazdakka', 'Snikrot', 'Uggrim', 'Gorkamorka',
];
const ORK_CN = [
  '加兹库尔·斯拉卡', '格拉克·脸撕', '佐德格罗德', '巴德鲁克', '达卡·戈布',
  '斯卡兹', '纳兹德雷格', '瓦兹达卡', '斯尼克罗特', '乌格林',
];

// Necron
const NECRON = [
  'Trazyn the Infinite', 'Imotekh the Stormlord', 'Anrakyr the Traveller',
  'Nemesor Zahndrekh', 'Orikan the Diviner', 'Szarekh the Silent King',
  'Obyron', 'Illuminor Szeras',
];
const NECRON_CN = [
  '无尽者特拉津', '风暴之主伊莫特克', '旅人安拉基尔', '奈米索·赞德雷克',
  '占卜者奥利坎', '沉默之王萨雷克', '奥拜伦',
];

// Tau
const TAU = [
  'Shas\'o Kais', 'Shas\'el T\'au', 'Aun\'va', 'Commander Farsight',
  'Commander Shadowsun', 'Por\'el Nan-yon', 'Kor\'vesa', 'O\'Shaserra',
];
const TAU_CN = [
  '夏索·凯斯', '夏瑟·陶', '欧恩瓦', '远见指挥官', '影阳指挥官', '珀瑞·南洋',
];

// Tyranid / Genestealer Cult — 不适合玩家角色，退化为中性
// Rogue Trader / 通用
const NEUTRAL = [
  'Trajan Quill', 'Elena Vargas', 'Roboute Calaphrax', 'Isha Velkar',
  'Thrakka Ven', 'Vern Riggs', 'Cynthia Varn', 'Odessa Droon',
];
const NEUTRAL_CN = [
  '特拉扬·奎尔', '伊莲娜·瓦加斯', '罗伯特·卡拉弗拉克斯', '伊莎·维尔卡',
  '瑟拉卡·文', '弗恩·里格斯', '辛西娅·瓦恩', '奥德萨·德隆',
];

// Chaos god-specific 后缀（低概率加挂）
const CHAOS_EPITHETS = [
  '（库恩的祝福者）', '（千谋之子）', '（瘟疫使徒）', '（悦痛之嗣）',
];
const IMPERIUM_EPITHETS = [
  '（帝皇之忠仆）', '（坚贞不屈者）', '（圣火持有者）', '',
  '', '', '', '', // 留空权重
];

function buildImperiumName(): string {
  const isFemale = Math.random() < 0.25;
  const enFirst = isFemale ? pick(IMPERIUM_FIRST_F) : pick(IMPERIUM_FIRST);
  const enLast = pick(IMPERIUM_LAST);
  const cnFirst = pick(IMPERIUM_CN_FIRST);
  const cnLast = pick(IMPERIUM_CN_LAST);
  const epithet = pick(IMPERIUM_EPITHETS);
  return `${enFirst} ${enLast} / ${cnFirst}·${cnLast}${epithet}`;
}

function buildChaosName(): string {
  const enFirst = pick(CHAOS_FIRST);
  const enLast = pick(CHAOS_LAST);
  const cnFirst = pick(CHAOS_CN_FIRST);
  const cnLast = pick(CHAOS_CN_LAST);
  const addEpithet = Math.random() < 0.6;
  const epithet = addEpithet ? pick(CHAOS_EPITHETS) : '';
  return `${enFirst} ${enLast} / ${cnFirst}·${cnLast}${epithet}`;
}

function buildFromPairedPool(en: string[], cn: string[]): string {
  const idx = Math.floor(Math.random() * en.length);
  return `${en[idx]} / ${cn[idx % cn.length]}`;
}

/**
 * 根据阵营生成一个符合风格的名字。
 * 若未选阵营，随机从所有风格池里抽。
 */
export function randomCharacterName(factionId: FactionId | null): string {
  if (!factionId) {
    const options = ['imperium', 'chaos', 'eldar', 'ork', 'necron', 'tau', 'neutral'];
    const choice = pick(options);
    return buildByStyle(choice);
  }

  const f = FACTIONS.find((x) => x.id === factionId);
  if (!f) return buildImperiumName();

  // 按阵营映射到风格
  if (f.alignment === 'imperium') return buildImperiumName();
  if (f.alignment === 'chaos') return buildChaosName();

  // Xenos 细分
  if (['asuryani', 'drukhari', 'harlequins', 'ynnari'].includes(factionId)) {
    return buildFromPairedPool(ELDAR, ELDAR_CN);
  }
  if (factionId === 'orks') return buildFromPairedPool(ORK, ORK_CN);
  if (factionId === 'necrons' || factionId === 'necrontyr') {
    return buildFromPairedPool(NECRON, NECRON_CN);
  }
  if (factionId === 'tau_empire') return buildFromPairedPool(TAU, TAU_CN);

  return buildFromPairedPool(NEUTRAL, NEUTRAL_CN);
}

function buildByStyle(style: string): string {
  switch (style) {
    case 'imperium':
      return buildImperiumName();
    case 'chaos':
      return buildChaosName();
    case 'eldar':
      return buildFromPairedPool(ELDAR, ELDAR_CN);
    case 'ork':
      return buildFromPairedPool(ORK, ORK_CN);
    case 'necron':
      return buildFromPairedPool(NECRON, NECRON_CN);
    case 'tau':
      return buildFromPairedPool(TAU, TAU_CN);
    default:
      return buildFromPairedPool(NEUTRAL, NEUTRAL_CN);
  }
}
