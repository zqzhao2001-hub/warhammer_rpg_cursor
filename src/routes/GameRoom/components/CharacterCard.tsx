import { useState } from 'react';
import { clsx } from 'clsx';
import type { Character, IntelEntry } from '../../../types';
import { getFaction } from '../../../data/factions';
import { getVisibleStats } from '../../../systems/characterStats';
import { totalWeight, getCarryCapacity } from '../../../systems/inventory';
import { StatBar } from './StatBar';
import { InventoryPanel } from './InventoryPanel';
import { IntelPanel } from './IntelPanel';
import { CharacteristicsPanel } from './CharacteristicsPanel';
import { EquipmentPanel, isEquipment } from './EquipmentPanel';

/**
 * 左侧栏的单个角色卡片。
 * 带五个 Tab：属性 / 骰值 / 装备 / 背包 / 情报；死亡后整张卡变暗并显示 KIA 标签。
 * 本回合已行动的成员会被打上"已行动"角标。
 *   - 属性：生命/理智/行动点等资源条（会动态变化）
 *   - 骰值：DH2e 九项 d100 检定目标值（基本不变，骰前瞥一眼用）
 *   - 装备：武器 / 护甲 / 圣物（从背包自动分流）
 *   - 背包：消耗品 / 货币 / 杂物（受负重限制）
 *   - 情报：线索与发现
 */
export function CharacterCard({
  character,
  isActive,
  hasActed,
  onDropItem,
  onOpenIntel,
}: {
  character: Character;
  isActive?: boolean;
  hasActed?: boolean;
  onDropItem?: (itemId: string) => void;
  onOpenIntel?: (entry: IntelEntry) => void;
}) {
  const f = getFaction(character.faction);
  const stats = getVisibleStats(character);
  const [tab, setTab] = useState<'stats' | 'chars' | 'equipment' | 'inventory' | 'intel'>('stats');
  const rawInventory = character.inventory ?? [];
  // 背包只放消耗/货币/杂物；武器/护甲/圣物进"装备"Tab。
  // 负重条依然用完整 inventory 计算（装备也占重）。
  const equipment = rawInventory.filter(isEquipment);
  const inventory = rawInventory.filter((it) => !isEquipment(it));
  const intel = character.intel ?? [];
  const totalW = totalWeight(rawInventory);
  const cap = getCarryCapacity(character);
  const overloaded = totalW > cap;

  return (
    <div
      className={clsx(
        'border rounded-sm p-3 bg-imperial-black/70 transition-all',
        character.deathLog
          ? 'border-red-900/50 opacity-50'
          : isActive
          ? 'border-imperial-gold shadow-imperial-glow bg-imperial-gold/5'
          : hasActed
          ? 'border-imperial-gold/15 opacity-70'
          : 'border-imperial-gold/30'
      )}
    >
      {/* 标题栏 */}
      <div className="flex justify-between items-start mb-1 gap-2">
        <div className="min-w-0 flex-1">
          <div
            className={clsx(
              'text-sm truncate',
              isActive ? 'text-imperial-goldLight' : 'text-imperial-gold'
            )}
          >
            {isActive && <span className="text-imperial-gold mr-1">▶</span>}
            {character.name}
          </div>
          <div className="text-[9px] text-imperial-gold/50 tracking-widest truncate">
            {f?.name}
          </div>
        </div>
        {character.deathLog && <span className="text-red-400 text-[10px] shrink-0">KIA</span>}
        {hasActed && !character.deathLog && (
          <span className="text-imperial-gold/40 text-[9px] shrink-0 border border-imperial-gold/20 px-1 rounded-sm">
            已行动
          </span>
        )}
      </div>

      {/* 常驻负重条：装备 + 背包的所有物品都计入，与 Tab 无关 */}
      {!character.deathLog && rawInventory.length > 0 && (
        <div className="mt-1.5">
          <div className="flex items-baseline justify-between text-[9px] tracking-wider">
            <span className="text-imperial-parchment/60">负重</span>
            <span
              className={clsx(
                'font-mono text-[10px]',
                overloaded ? 'text-red-400 animate-pulse' : 'text-imperial-parchment/80'
              )}
            >
              {formatWeight(totalW)}
              <span className="text-imperial-gold/40">/{cap}</span>
            </span>
          </div>
          <div className="h-[3px] bg-imperial-black/80 border border-imperial-gold/10 rounded-sm overflow-hidden">
            <div
              className="h-full transition-all"
              style={{
                width: `${Math.min(100, Math.round((totalW / Math.max(1, cap)) * 100))}%`,
                backgroundColor: overloaded ? '#c94a3a' : '#c9a14a',
              }}
            />
          </div>
        </div>
      )}

      {/* Tab 切换 */}
      <div className="flex gap-1 mt-2 border-b border-imperial-gold/15">
        {(
          [
            { id: 'stats', label: '属性', count: stats.length },
            // 骰值恒为 9 项，count 留空不占角标位
            { id: 'chars', label: '骰值', count: 0 },
            { id: 'equipment', label: '装备', count: equipment.length },
            { id: 'inventory', label: '背包', count: inventory.length },
            { id: 'intel', label: '情报', count: intel.length },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={clsx(
              'text-[10px] tracking-widest px-2 py-1 border-b-2 transition-all',
              tab === t.id
                ? 'text-imperial-gold border-imperial-gold'
                : 'text-imperial-gold/40 border-transparent hover:text-imperial-gold/70'
            )}
          >
            {t.label}
            {t.count > 0 && (
              <span className="ml-1 text-[9px] font-mono opacity-70">{t.count}</span>
            )}
          </button>
        ))}
      </div>

      {tab === 'stats' && (
        <div className="space-y-1.5 mt-2">
          {stats.map((s) => (
            <StatBar key={s.id} stat={s} />
          ))}
        </div>
      )}

      {tab === 'chars' && (
        <CharacteristicsPanel characteristics={character.characteristics} />
      )}

      {tab === 'equipment' && (
        <EquipmentPanel items={equipment} onDrop={onDropItem} />
      )}

      {tab === 'inventory' && (
        <InventoryPanel items={inventory} onDrop={onDropItem} />
      )}

      {tab === 'intel' && <IntelPanel entries={intel} onOpen={onOpenIntel} />}

      {/* 底部元信息 */}
      <div className="flex justify-between items-center mt-2 pt-2 border-t border-imperial-gold/10 text-[9px] text-imperial-parchment/50 font-mono">
        <span>XP {character.xp.unspent}</span>
        {character.mutations.length > 0 && (
          <span
            className="text-warp-shimmer"
            title={character.mutations.map((m) => m.name).join(', ')}
          >
            变异 ×{character.mutations.length}
          </span>
        )}
        {character.disorders.length > 0 && (
          <span
            className="text-red-300/80"
            title={character.disorders.map((d) => d.name).join(', ')}
          >
            失常 ×{character.disorders.length}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * 保留一位小数、去除多余 .0。避免浮点 3.8000000000000003 这种丑数字。
 */
function formatWeight(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const rounded = Math.round(n * 10) / 10;
  // 整数就直接显示整数；否则一位小数
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}
