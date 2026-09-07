import type { MissionProgress, MissionType } from '../types';

/**
 * 按任务类型给出默认任务进度条（label / max / victoryLine）。
 * 用于：
 *   1. 新战役创建时预填
 *   2. 老存档进入 GameRoom 时自动迁移补齐
 *   3. AI 校准失败时本地兜底
 */
export function defaultMissionProgress(type: MissionType): MissionProgress {
  const map: Record<
    MissionType,
    { label: string; labelEn?: string; max: number; victoryLine: string }
  > = {
    exploration: {
      label: '探索值',
      labelEn: 'Exploration',
      max: 100,
      victoryLine: '未知星域终于在你们手中失去了它的"未知"。',
    },
    investigation: {
      label: '调查强度',
      labelEn: 'Clue Strength',
      max: 100,
      victoryLine: '真相在卷宗合上的那一刻被钉死。',
    },
    warzone: {
      label: '歼灭进度',
      labelEn: 'Extermination',
      max: 100,
      victoryLine: '战壕的另一端再无敌人值得点名。',
    },
    exterminatus: {
      label: '净化进度',
      labelEn: 'Cleansing',
      max: 100,
      victoryLine: '这颗星球——已不再存在。',
    },
    survival: {
      label: '撑过时间',
      labelEn: 'Endurance',
      max: 100,
      victoryLine: '帝皇的羽翼蔽日而至，你们活了下来。',
    },
    rescue: {
      label: '营救进度',
      labelEn: 'Rescue',
      max: 100,
      victoryLine: '人质安全归位，呼吸尚温。',
    },
    assassination: {
      label: '刺杀准备',
      labelEn: 'Prep',
      max: 100,
      victoryLine: '一刀。一句遗言。一个空王座。',
    },
    heist: {
      label: '赃物到手',
      labelEn: 'Loot',
      max: 100,
      victoryLine: '审判庭金库的库存表上少了一行字。',
    },
    diplomacy: {
      label: '政治筹码',
      labelEn: 'Favor',
      max: 100,
      victoryLine: '在缄默中，新的同盟被签署。',
    },
  };
  const cfg = map[type] ?? {
    label: '任务进度',
    labelEn: 'Progress',
    max: 100,
    victoryLine: '尘埃落定。',
  };
  return {
    current: 0,
    max: cfg.max,
    label: cfg.label,
    labelEn: cfg.labelEn,
    victoryLine: cfg.victoryLine,
  };
}
