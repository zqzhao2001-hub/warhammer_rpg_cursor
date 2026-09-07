import { clsx } from 'clsx';
import type { Characteristics } from '../../../types';
import { CHARACTERISTIC_NAMES } from '../../../types';

// ============================================================
// 骰值面板（Dark Heresy 2e 九属性）
// ----------------------------------------------------------
// 这 9 个数字是角色一切 d100 技能检定的目标值：
//   - 玩家掷 1d100，≤ 对应属性值视为通过；
//   - 数值越高越容易成功，每 10 差一级"成功等级 (DoS)"。
// 在左侧栏里紧凑地展示它们，不参与回合动画、不做拖拽，
// 唯一的任务是让玩家"骰前瞥一眼"。
// ============================================================

// 属性展示顺序 —— 和角色创建页完全一致，保证玩家肌肉记忆不乱
const ORDER: (keyof Characteristics)[] = [
  'ws',
  'bs',
  's',
  't',
  'ag',
  'int',
  'per',
  'wp',
  'fel',
];

function tierColor(v: number): string {
  // 扩展档位（上限 200）：
  //   180+ 传奇 — 亚空间紫
  //   100+ 半神 — 淡金 + 轻微发光感（imperial-goldLight）
  //   60+  英雄 — 亮金
  //   40+  拔群 — 正金
  //   30+  平凡 — 羊皮纸色
  //   <30  短板 — 暗红
  if (v >= 180) return 'text-warp-shimmer drop-shadow-[0_0_4px_rgba(166,99,204,0.6)]';
  if (v >= 100) return 'text-imperial-goldLight drop-shadow-[0_0_3px_rgba(245,210,136,0.5)]';
  if (v >= 60) return 'text-imperial-goldLight';
  if (v >= 40) return 'text-imperial-gold';
  if (v < 30) return 'text-red-300/70';
  return 'text-imperial-parchment';
}

export function CharacteristicsPanel({
  characteristics,
}: {
  characteristics: Characteristics;
}) {
  return (
    <div className="mt-2">
      <div className="text-[9px] text-imperial-gold/40 tracking-widest mb-1.5">
        d100 ≤ 数值即通过检定
      </div>
      <div className="grid grid-cols-3 gap-1">
        {ORDER.map((key) => {
          const v = characteristics[key];
          const meta = CHARACTERISTIC_NAMES[key];
          return (
            <div
              key={key}
              className="border border-imperial-gold/20 bg-imperial-black/60 rounded-sm px-1.5 py-1 text-center leading-tight"
              title={`${meta.zh} / ${meta.en} —— 目标值越高越容易通过检定`}
            >
              <div className="text-[9px] text-imperial-gold/60 tracking-wider">
                {meta.zh}
              </div>
              <div className={clsx('text-base font-gothic', tierColor(v))}>{v}</div>
              <div className="text-[8px] text-imperial-gold/30 tracking-wide truncate">
                {meta.en}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
