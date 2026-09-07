// ============================================================
// 回溯系统 (Echo of the Warp)
// ----------------------------------------------------------
// 简单 10 次 / 普通 5 次 / 困难 3 次 / 无双 1 次
// 每个 Scene 完成时自动创建快照；玩家可消耗 1 次机会恢复
// ============================================================

import type { Campaign, Snapshot } from '../types';

const MAX_SNAPSHOTS = 30; // 最多保留 30 个快照，防止内存爆炸

/**
 * 生成快照（排除 snapshots 自身字段，防止递归爆炸）
 */
export function createSnapshot(campaign: Campaign, label: string): Snapshot {
  const { snapshots: _s, ...rest } = campaign;
  return {
    id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    sceneIndex: campaign.currentSceneIndex,
    timestamp: Date.now(),
    label,
    campaignState: JSON.stringify(rest),
  };
}

/**
 * 添加快照并裁剪
 */
export function pushSnapshot(campaign: Campaign, label: string): Campaign {
  const snap = createSnapshot(campaign, label);
  const snapshots = [...campaign.snapshots, snap].slice(-MAX_SNAPSHOTS);
  return { ...campaign, snapshots };
}

/**
 * 回溯：消耗一次 rewindCharge，恢复到指定快照
 * 注意：恢复后，在恢复的 campaign 里 rewindUsed 仍要 +1，但 rewindCharges 字段按难度固定，不回滚。
 */
export function rewindToSnapshot(
  campaign: Campaign,
  snapshotId: string
): { campaign: Campaign; ok: boolean; message: string } {
  const remaining = campaign.rewindCharges - campaign.rewindUsed;
  if (remaining <= 0) {
    return {
      campaign,
      ok: false,
      message: '亚空间之潮已枯竭。你的回溯次数用尽了。',
    };
  }
  const snap = campaign.snapshots.find((s) => s.id === snapshotId);
  if (!snap) {
    return {
      campaign,
      ok: false,
      message: '该时间锚点已被亚空间侵蚀，无法定位。',
    };
  }
  const restored = JSON.parse(snap.campaignState) as Omit<Campaign, 'snapshots'>;
  // 回溯后保留快照列表本身 + 已用次数 +1
  const newCampaign: Campaign = {
    ...restored,
    snapshots: campaign.snapshots, // 保留全部快照以备二次回溯
    rewindCharges: campaign.rewindCharges,
    rewindUsed: campaign.rewindUsed + 1,
  };
  return {
    campaign: newCampaign,
    ok: true,
    message: `亚空间回响被听见。回到「${snap.label}」。剩余回溯次数：${campaign.rewindCharges - newCampaign.rewindUsed}`,
  };
}

export function getRewindRemaining(campaign: Campaign): number {
  return Math.max(0, campaign.rewindCharges - campaign.rewindUsed);
}

/**
 * 检查是否应自动创建快照（每场新关键节点）
 */
export function shouldAutoSnapshot(_campaign: Campaign, eventType: string): boolean {
  const significantEvents = [
    'scene_advance',
    'combat_end',
    'boss_defeated',
    'major_choice',
    'player_death_narrow_escape',
    'new_location',
    'npc_key_dialogue',
  ];
  return significantEvents.includes(eventType);
}
