// ============================================================
// GameRoom · 游戏主界面
// ----------------------------------------------------------
// 这是玩家在战役中最主要的视图。
// 职责：
//   1. 组装左侧角色面板 + 中央剧情流 + 顶栏 / 输入栏 / 各类弹窗；
//   2. 驱动回合制：handleSend 分派给当前活跃角色，等所有玩家宣言完再跑 runGMTurn；
//   3. 跑 AI：调用 callAI（带工具），再把结果同步回状态（PARTY_STATE → 叙事正则 →
//      任务进度兜底），最后落地到 sceneLog；
//   4. 存档 / 回溯 / 校准 / 归档英雄等附带动作。
//
// 视觉组件和纯工具函数拆到了 ./GameRoom/{components,utils}/ 下，本文件只保留
// 状态机 + 副作用 + 顶层渲染，保证一屏能读完大致脉络。
// ============================================================

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { clsx } from 'clsx';

import { useCampaignStore } from '../store/campaignStore';
import { getEra } from '../data/eras';
import { DIFFICULTIES, type SceneEntry, type IntelEntry } from '../types';
import { callAI, isConfigured } from '../ai/client';
import {
  SKILLS,
  findSkill,
  type SkillContext,
  type ToolCall,
  type AIMessage,
} from '../ai/skills';
import { buildSystemPrompt } from '../ai/systemPrompt';
import {
  parseNarrativeChanges,
  applyPatches,
  parseCustomStatChanges,
  applyCustomStatPatches,
  parseLootFromNarrative,
  applyLootPatches,
} from '../ai/narrativeSync';
import {
  extractPartyState,
  applyPartyState,
  applyMissionPatch,
  stripPartyStateForStreaming,
  parseMissionProgressFromNarrative,
} from '../ai/partyStateSync';
import { getRewindRemaining } from '../systems/rewind';
import {
  getStartingLoadout,
  rollStartingDurability,
  WEIGHT_UNIT_FACTOR,
} from '../systems/startingLoadouts';
import { createSave, updateSave } from '../systems/saveSystem';
import { defaultMissionProgress } from '../systems/missionProgress';
import { Aquila } from '../components/Aquila';

// 视觉组件
import { CharacterCard } from './GameRoom/components/CharacterCard';
import { SceneLogEntry } from './GameRoom/components/SceneLogEntry';
import { StatusPill } from './GameRoom/components/StatusPill';
import { MissionProgressBar } from './GameRoom/components/MissionProgressBar';
import { FlashOverlay } from './GameRoom/components/FlashOverlay';
import { RewindPanel } from './GameRoom/components/RewindPanel';
import { SavePanel } from './GameRoom/components/SavePanel';
import { IntelDetailModal } from './GameRoom/components/IntelDetailModal';
import { VictoryModal } from './GameRoom/components/VictoryModal';

// 工具函数
import { pickLoadingFlavor } from './GameRoom/utils/loadingFlavors';
import { humanizeStatKey } from './GameRoom/utils/statHints';
import {
  isLegitCustomStatLocal,
  dedupeCustomStatsLocal,
} from './GameRoom/utils/customStatGuards';
import { formatErrorForUser } from './GameRoom/utils/errorFormat';
import { mapSceneToMessage } from './GameRoom/utils/messageMap';
import { pickRetryFlavor } from './GameRoom/utils/retryFlavors';

export default function GameRoom() {
  const navigate = useNavigate();
  const campaign = useCampaignStore((s) => s.currentCampaign);
  const addSceneEntry = useCampaignStore((s) => s.addSceneEntry);
  const updateCampaign = useCampaignStore((s) => s.updateCampaign);
  const updateCharacter = useCampaignStore((s) => s.updateCharacter);
  const takeSnapshot = useCampaignStore((s) => s.takeSnapshot);
  const rewind = useCampaignStore((s) => s.rewind);
  const recordCharacterAction = useCampaignStore((s) => s.recordCharacterAction);
  const advanceRound = useCampaignStore((s) => s.advanceRound);
  const removeItem = useCampaignStore((s) => s.removeItem);
  const completeMission = useCampaignStore((s) => s.completeMission);
  const archiveCharacterAsVictory = useCampaignStore((s) => s.archiveCharacterAsVictory);
  const archiveCampaign = useCampaignStore((s) => s.archiveCampaign);

  // ── UI 状态 ─────────────────────────────────────────────
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [loadingFlavor, setLoadingFlavor] = useState<string>(() => pickLoadingFlavor());
  const [lastError, setLastError] = useState<string | null>(null);
  const [activeCharacterId, setActiveCharacterId] = useState<string | null>(null);
  const [showRewindPanel, setShowRewindPanel] = useState(false);
  const [showCharacterPanel, setShowCharacterPanel] = useState(false);
  const [showSavePanel, setShowSavePanel] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [flashEffect, setFlashEffect] = useState<string | null>(null);
  const [screenShake, setScreenShake] = useState(0);
  const [intelDetail, setIntelDetail] = useState<{
    character: string;
    entry: IntelEntry;
  } | null>(null);
  const [showVictoryModal, setShowVictoryModal] = useState(false);
  const [retryHint, setRetryHint] = useState<string | null>(null);
  const logEndRef = useRef<HTMLDivElement>(null);

  // 滚动到日志底部
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [campaign?.sceneLog.length, streamingText]);

  // ── 战役一进入就做的几件数据迁移 ────────────────────────
  // 若战役刚被任何途径置为 victory，弹出归档窗口（不会打扰一次以上）
  const victoryShownRef = useRef(false);
  useEffect(() => {
    if (campaign?.status === 'victory' && !victoryShownRef.current) {
      victoryShownRef.current = true;
      setShowVictoryModal(true);
    }
  }, [campaign?.status]);

  // 老存档迁移：missionProgress 缺失时按 missionType 自动补一份初值
  const didMigrateMissionRef = useRef(false);
  useEffect(() => {
    if (didMigrateMissionRef.current) return;
    if (!campaign) return;
    if (campaign.missionProgress) {
      didMigrateMissionRef.current = true;
      return;
    }
    didMigrateMissionRef.current = true;
    const mp = defaultMissionProgress(campaign.missionType);
    updateCampaign((c) => {
      c.missionProgress = mp;
    });
    addSceneEntry({
      id: `scene_${Date.now()}_mission_init`,
      timestamp: Date.now(),
      type: 'system_event',
      content: `◈ 任务进度初始化：${mp.label} 0/${mp.max}（按任务类型自动设定）`,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaign?.id]);

  // 老存档清理：把不合规的旧 customStats 一次性剔除（眼瞳颜色这种）
  const didPruneCustomStatsRef = useRef(false);
  useEffect(() => {
    if (didPruneCustomStatsRef.current) return;
    if (!campaign) return;
    didPruneCustomStatsRef.current = true;
    const droppedReport: string[] = [];
    const mergedReport: string[] = [];
    for (const ch of campaign.characters) {
      if (!ch.customStats) continue;
      const next: typeof ch.customStats = {};
      // 1. 黑名单过滤
      for (const [k, v] of Object.entries(ch.customStats)) {
        if (!v) continue;
        if (isLegitCustomStatLocal(k, v)) {
          next[k] = v;
        } else {
          droppedReport.push(`${ch.name}·${v.label || k}`);
        }
      }
      // 2. 同 label 去重
      const beforeKeys = Object.keys(next).length;
      dedupeCustomStatsLocal(next);
      const afterKeys = Object.keys(next).length;
      if (afterKeys < beforeKeys) {
        mergedReport.push(`${ch.name}（合并 ${beforeKeys - afterKeys} 项重复）`);
      }
      const beforeOriginal = Object.keys(ch.customStats).length;
      if (Object.keys(next).length !== beforeOriginal) {
        updateCharacter(ch.id, (c) => {
          c.customStats = next;
        });
      }
    }
    if (droppedReport.length > 0) {
      addSceneEntry({
        id: `scene_${Date.now()}_custom_prune`,
        timestamp: Date.now(),
        type: 'system_event',
        content: `▼ 已清理无效自定义属性：${droppedReport.join('、')}`,
      });
    }
    if (mergedReport.length > 0) {
      addSceneEntry({
        id: `scene_${Date.now()}_custom_dedupe`,
        timestamp: Date.now(),
        type: 'system_event',
        content: `▼ 已合并重复自定义属性：${mergedReport.join('、')}`,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaign?.id]);

  // 老存档补充初始装备：创建角色时 inventory 没灌初始装备（或版本更新后
  // 字段扩展了），这里按 faction 一次性把装备塞进去。仅在"完全空背包"的
  // 角色上触发，不会覆盖已有物品。
  //
  // 同时兼顾"之前补发时耐久被硬编码成 100/100"的历史数据——这些装备
  // id 以 `start_` 开头，重抽一次更自然的起始耐久。
  const didBackfillLoadoutRef = useRef(false);
  useEffect(() => {
    if (didBackfillLoadoutRef.current) return;
    if (!campaign) return;
    didBackfillLoadoutRef.current = true;
    const filledNames: string[] = [];
    const rerolledNames: string[] = [];
    for (const ch of campaign.characters) {
      if (ch.deathLog) continue;
      const hasNothing = !ch.inventory || ch.inventory.length === 0;
      if (hasNothing) {
        const loadout = getStartingLoadout(ch.faction);
        if (loadout.length === 0) continue;
        updateCharacter(ch.id, (c) => {
          c.inventory = loadout;
        });
        filledNames.push(ch.name);
      } else {
        // 已有装备：两件事一起处理——
        // 1) 把 100/100 的"起始装备"重抽一下，AI 后续仍可覆盖；
        // 2) 把之前按旧 DH2e 尺度写入的重量（动力甲 12、爆弹枪 4...）
        //    一次性乘以 WEIGHT_UNIT_FACTOR，和新背包 12/18 的承载量对齐。
        //    阈值：重量 > 2.5 的 start_ 物品视为旧尺度，按因子缩一下。
        let changed = false;
        updateCharacter(ch.id, (c) => {
          for (const it of c.inventory ?? []) {
            if (!it.id?.startsWith('start_')) continue;
            if (it.durability &&
                it.durability.current === 100 &&
                it.durability.max === 100) {
              it.durability = rollStartingDurability(it.rarity);
              changed = true;
            }
            if (typeof it.weight === 'number' && it.weight > 2.5) {
              it.weight = Math.max(0.1, Math.round(it.weight * WEIGHT_UNIT_FACTOR * 10) / 10);
              changed = true;
            }
          }
        });
        if (changed) rerolledNames.push(ch.name);
      }
    }
    if (filledNames.length > 0) {
      addSceneEntry({
        id: `scene_${Date.now()}_loadout_backfill`,
        timestamp: Date.now(),
        type: 'system_event',
        content: `◇ 为 ${filledNames.join('、')} 补发阵营制式装备（武器 / 护甲 / 圣物）`,
      });
    }
    if (rerolledNames.length > 0) {
      addSceneEntry({
        id: `scene_${Date.now()}_loadout_dura`,
        timestamp: Date.now(),
        type: 'system_event',
        content: `◇ 已为 ${rerolledNames.join('、')} 的出生装备重新评估耐久（非全新）`,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaign?.id]);

  // 读取存档后 / 初次挂载时，如果最新一条 gm_reply 里的数值与面板不一致，做一次回扫
  const didInitialSyncRef = useRef(false);
  useEffect(() => {
    if (didInitialSyncRef.current) return;
    if (!campaign || campaign.characters.length === 0) return;
    didInitialSyncRef.current = true;
    const lastGmEntry = [...campaign.sceneLog]
      .reverse()
      .find((e) => e.type === 'gm_reply');
    if (!lastGmEntry) return;
    try {
      const patches = parseNarrativeChanges(lastGmEntry.content, campaign, new Set());
      if (patches.length > 0) {
        const applied = applyPatches(patches, updateCharacter);
        if (applied.length > 0) {
          addSceneEntry({
            id: `scene_${Date.now()}_resume_sync`,
            timestamp: Date.now(),
            type: 'system_event',
            content:
              '↻ 从存档同步面板数值：' +
              applied
                .map(
                  (a) =>
                    `${a.characterName} · ${humanizeStatKey(a.stat)} ${a.before}→${a.after}`
                )
                .join('；'),
          });
        }
      }
    } catch {
      // 静默失败，不阻塞
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!campaign) {
    navigate('/');
    return null;
  }

  const era = getEra(campaign.era);
  const diff = DIFFICULTIES.find((d) => d.id === campaign.difficulty);

  // ── 回合制派生量 ────────────────────────────────────────
  const aliveCharacters = campaign.characters.filter((c) => !c.deathLog);
  const actedThisRound = campaign.actedThisRound ?? [];
  const currentRound = campaign.currentRound ?? 1;
  const pendingCharacters = aliveCharacters.filter(
    (c) => !actedThisRound.includes(c.id)
  );
  const isRoundComplete = aliveCharacters.length > 0 && pendingCharacters.length === 0;

  // 自动选中当前该行动的角色
  useEffect(() => {
    if (pendingCharacters.length === 0) {
      setActiveCharacterId(null);
      return;
    }
    if (!activeCharacterId || !pendingCharacters.find((c) => c.id === activeCharacterId)) {
      setActiveCharacterId(pendingCharacters[0].id);
    }
  }, [pendingCharacters.map((c) => c.id).join(','), activeCharacterId]);

  // 彩蛋：玩家文本里出现"chaos/blood for the blood god/khorne"时，
  // 累计 heresyWatchCount；每 3 次触发一次审判庭监视动画。
  const checkHeresyWatch = (text: string) => {
    const patterns = [/chaos/i, /blood for the blood god/i, /khorne/i];
    const hits = patterns.some((p) => p.test(text));
    if (hits) {
      updateCampaign((c) => {
        c.worldState.heresyWatchCount += 1;
      });
      if ((campaign.worldState.heresyWatchCount + 1) % 3 === 0) {
        setFlashEffect('heresy_warning');
        addSceneEntry({
          id: `scene_${Date.now()}`,
          timestamp: Date.now(),
          type: 'system_event',
          content: '⚠ ==][== 审判庭正在监视此频道。公民，请注意你的言行。==][==',
        });
      }
    }
  };

  // ── AI Skills 的上下文 / UI 副作用 ──────────────────────
  const uiEffects = {
    shakeScreen: (intensity: number) => {
      setScreenShake(intensity);
      setTimeout(() => setScreenShake(0), 800);
    },
    visualEffect: (effect: string) => {
      setFlashEffect(effect);
      setTimeout(() => setFlashEffect(null), 2000);
    },
    playSound: (_id: string) => {
      // Placeholder
    },
    switchTheme: (_theme: string) => {
      // Placeholder
    },
  };

  const skillContext: SkillContext = {
    campaign,
    updateCampaign,
    updateCharacter,
    pushLog: (content, type = 'system_event', metadata) => {
      addSceneEntry({
        id: `scene_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        type: (type ?? 'system_event') as SceneEntry['type'],
        content,
        metadata,
      });
    },
    uiEffects,
  };

  // 工具名 → 叙事回扫要跳过的属性 key。
  // 逻辑：AI 既然显式调了 update_wounds，就不要再让正则安全网二次处理同一字段。
  const TOOL_STAT_MAP: Record<string, string> = {
    update_wounds: 'wounds',
    update_corruption: 'corruption',
    update_insanity: 'insanity',
    update_rage: 'rage',
    update_psychic_charge: 'psychic',
    burn_fate_point: 'fate',
    update_action_points: 'actionPoints',
  };

  const executeToolCalls = async (toolCalls: ToolCall[], touched?: Set<string>) => {
    const results: Array<{ id: string; name: string; result: unknown }> = [];
    for (const tc of toolCalls) {
      const skill = findSkill(tc.name);
      if (!skill) {
        results.push({
          id: tc.id,
          name: tc.name,
          result: { ok: false, error: 'unknown skill' },
        });
        continue;
      }
      try {
        const r = await skill.execute(tc.arguments, skillContext);
        results.push({ id: tc.id, name: tc.name, result: r });
        // 记录"这一回合已被工具改过的 角色:属性"，叙事回扫时跳过
        if (touched) {
          const statKey = TOOL_STAT_MAP[tc.name];
          const cid = tc.arguments?.character_id ?? tc.arguments?.psyker_id;
          if (statKey && typeof cid === 'string') {
            // 支持传入名字，转成 id
            const match =
              campaign.characters.find((c) => c.id === cid) ||
              campaign.characters.find((c) => c.name === cid);
            if (match) touched.add(`${match.id}:${statKey}`);
          }
        }
      } catch (err) {
        results.push({
          id: tc.id,
          name: tc.name,
          result: { ok: false, error: String(err) },
        });
      }
    }
    return results;
  };

  // ── 主循环：一轮 GM 推演 ────────────────────────────────
  // 1) 组 messages（过滤掉系统喷消息避免污染上下文）
  // 2) 多轮工具调用（最多 3 轮）：让 AI 先调技能再写叙事
  // 3) 抽 PARTY_STATE 权威块 → 同步角色面板；抽 mission 块 → 同步任务进度
  // 4) 叙事正则回扫作为安全网
  // 5) 仅在成功时推进回合
  const runGMTurn = async () => {
    setLastError(null);
    setLoadingFlavor(pickLoadingFlavor());
    setLoading(true);
    let aiSucceeded = false;
    const touchedStats = new Set<string>();
    try {
      const roundNote =
        aliveCharacters.length > 1
          ? `\n\n[系统提示] 第 ${currentRound} 轮全员宣言完毕，共 ${aliveCharacters.length} 位角色参与。请综合所有玩家的行动进行一次连贯的叙事与判定（可调用工具做 skill_check 等），不要忽略任何一位玩家。`
          : '';
      const systemPrompt = buildSystemPrompt(campaign) + roundNote;
      // 过滤掉对 AI 无价值的系统喷消息（错误/重试/等待提示），防止干扰叙事
      const filteredLog = campaign.sceneLog.filter((e) => {
        if (e.type !== 'system_event') return true;
        const c = e.content;
        return !(
          c.startsWith('❌') ||
          c.includes('AI 调用失败') ||
          c.includes('AI API 错误') ||
          c.startsWith('↻') ||
          c.startsWith('⌛') ||
          c.startsWith('◆ 第') ||
          c.startsWith('⟳') ||
          c.startsWith('⧗') ||
          c.includes('同步面板') ||
          c.includes('状态同步') ||
          c.includes('叙事同步')
        );
      });
      const messages: AIMessage[] = [
        { role: 'system', content: systemPrompt },
        ...filteredLog.slice(-16).map((e) => mapSceneToMessage(e)),
      ];

      // 多轮工具调用循环：AI 可以先调用 Skills（骰子/状态更新/生成），
      // 拿到结果后再生成最终叙事。最多 3 轮。
      const MAX_TURNS = 3;
      for (let turn = 0; turn < MAX_TURNS; turn++) {
        setStreamingText('');
        const response = await callAI({
          messages,
          tools: SKILLS,
          stream: true,
          onChunk: (chunk) =>
            setStreamingText((prev) => stripPartyStateForStreaming(prev + chunk)),
          onModelSwitch: (from, to, reason) => {
            addSceneEntry({
              id: `scene_${Date.now()}_model_switch`,
              timestamp: Date.now(),
              type: 'system_event',
              content: `⟳ 主力模型「${from}」不可达 (${reason})，切换到备用模型「${to}」……`,
            });
          },
        });

        if (response.toolCalls.length > 0) {
          messages.push({
            role: 'assistant',
            content: response.content || null,
            tool_calls: response.toolCalls.map((tc) => ({
              id: tc.id,
              type: 'function',
              function: {
                name: tc.name,
                arguments: JSON.stringify(tc.arguments),
              },
            })),
          });
          const results = await executeToolCalls(response.toolCalls, touchedStats);
          for (const r of results) {
            messages.push({
              role: 'tool',
              tool_call_id: r.id,
              content: JSON.stringify(r.result),
            });
          }
          setStreamingText('');
          continue;
        }

        // ── 兜底：既无 content 也无 toolCalls（空回复）──
        // 发生在：备用模型 200 OK 但流提前断开 / 模型拒答 / 内容被
        // PARTY_STATE 过滤后为空。不处理就会死循环式静默推不动回合。
        if (!response.content) {
          throw new Error(
            'AI 返回空回复（模型可能超载或流式中断）。请点击下方"重试"再试一次。'
          );
        }

        if (response.content) {
          // ── ① 抽出并应用 PARTY_STATE 权威块（优先通道）──
          const {
            state: partyState,
            mission: missionPatch,
            cleaned,
          } = extractPartyState(response.content);
          const displayContent = cleaned || response.content;

          addSceneEntry({
            id: `scene_${Date.now()}_gm`,
            timestamp: Date.now(),
            type: 'gm_reply',
            speaker: 'GM',
            content: displayContent,
          });
          aiSucceeded = true;

          if (partyState && partyState.length > 0) {
            const applied = applyPartyState(
              partyState,
              campaign.characters,
              updateCharacter
            );
            if (applied.length > 0) {
              const summary = applied
                .map(
                  (a) =>
                    `${a.characterName}·${humanizeStatKey(a.stat)} ${a.before}→${a.after}`
                )
                .join('；');
              addSceneEntry({
                id: `scene_${Date.now()}_state_sync`,
                timestamp: Date.now(),
                type: 'system_event',
                content: `↻ 状态同步：${summary}`,
              });
            }
            // 标记所有 AI 报告过的属性为已处理，阻止正则回扫二次触碰
            for (const e of partyState) {
              const tchar =
                campaign.characters.find((c) => c.id === e.id) ||
                campaign.characters.find((c) => c.name === e.name) ||
                (e.name
                  ? campaign.characters.find((c) => c.name.includes(e.name!))
                  : undefined);
              if (!tchar) continue;
              for (const k of [
                'wounds',
                'corruption',
                'insanity',
                'rage',
                'psychic',
                'fate',
                'actionPoints',
              ]) {
                touchedStats.add(`${tchar.id}:${k}`);
              }
            }
          }

          // ── ①.5 任务进度同步（PARTY_STATE.mission → 叙事解析 → 兜底 +1）──
          {
            const setProgress = (mp: typeof campaign.missionProgress) => {
              updateCampaign((c) => {
                c.missionProgress = mp;
              });
            };
            const markCompleted = () => {
              updateCampaign((c) => {
                c.status = 'victory';
              });
            };

            // 优先：PARTY_STATE.mission；其次：从叙事里抓"探索值 +X" "X/100" "X%"
            let usedPatch = missionPatch;
            let source: 'party_state' | 'narrative' | 'fallback' = 'party_state';
            if (!usedPatch) {
              const narrativePatch = parseMissionProgressFromNarrative(
                displayContent,
                campaign.missionProgress
              );
              if (narrativePatch) {
                usedPatch = narrativePatch;
                source = 'narrative';
              }
            }

            let result:
              | {
                  current: number;
                  max: number;
                  justCompleted: boolean;
                  clampedFrom?: number;
                }
              | null = null;
            if (usedPatch) {
              result = applyMissionPatch(
                usedPatch,
                campaign.missionProgress,
                setProgress,
                markCompleted
              );
            } else if (campaign.missionProgress) {
              source = 'fallback';
              const base = campaign.missionProgress;
              if (base.current < base.max) {
                const next = {
                  ...base,
                  current: Math.min(base.max, base.current + 1),
                };
                const justCompleted = base.current < base.max && next.current >= base.max;
                if (justCompleted) markCompleted();
                setProgress(next);
                result = { current: next.current, max: next.max, justCompleted };
              }
            }
            if (result) {
              const sourceNote =
                source === 'party_state'
                  ? ''
                  : source === 'narrative'
                  ? ' · (从叙事文本解析)'
                  : ' · (AI 未明确推进，自动 +1)';
              const clampNote =
                result.clampedFrom !== undefined
                  ? ` · (AI 写 ${result.clampedFrom}，按 5% 节奏封顶到 ${result.current})`
                  : '';
              addSceneEntry({
                id: `scene_${Date.now()}_mission_sync`,
                timestamp: Date.now(),
                type: 'system_event',
                content: `◈ 任务进度 ${result.current}/${result.max}${sourceNote}${clampNote}${
                  result.justCompleted ? ' · 【圆满达成！】' : ''
                }`,
              });
              if (result.justCompleted) {
                setFlashEffect('golden_flash');
                setShowVictoryModal(true);
              }
            }
          }

          // ── ② 叙事正则回扫（安全网，仅补 AI 漏报的字段）──
          try {
            const patches = parseNarrativeChanges(displayContent, campaign, touchedStats);
            if (patches.length > 0) {
              const applied = applyPatches(patches, updateCharacter);
              for (const ch of applied) {
                const label = humanizeStatKey(ch.stat);
                addSceneEntry({
                  id: `scene_${Date.now()}_sync_${ch.characterId.slice(-4)}_${ch.stat}`,
                  timestamp: Date.now(),
                  type: 'system_event',
                  content: `↻ 叙事同步：${ch.characterName} · ${label} ${ch.before} → ${ch.after}`,
                });
              }
            }
          } catch (err) {
            console.warn('[narrativeSync] 解析失败', err);
          }

          // ── ③ 自定义属性叙事兜底（例如"灵能潜力 +5 (50→55)"）──
          try {
            const customTouched = new Set<string>();
            const customPatches = parseCustomStatChanges(
              displayContent,
              campaign,
              customTouched
            );
            if (customPatches.length > 0) {
              const applied = applyCustomStatPatches(customPatches, updateCharacter);
              for (const p of applied) {
                addSceneEntry({
                  id: `scene_${Date.now()}_csync_${p.character.id.slice(-4)}_${p.key}`,
                  timestamp: Date.now(),
                  type: 'system_event',
                  content: `↻ 叙事同步：${p.character.name} · ${p.source.replace(/"/g, '')} ${p.before} → ${p.after}`,
                });
              }
            }
          } catch (err) {
            console.warn('[customStatSync] 解析失败', err);
          }

          // ── ④ 战利品叙事兜底（"获得 X / 捡起 Y"）──
          try {
            const lootTouched = new Set<string>();
            const lootPatches = parseLootFromNarrative(
              displayContent,
              campaign,
              lootTouched
            );
            if (lootPatches.length > 0) {
              const applied = applyLootPatches(lootPatches, updateCharacter);
              for (const p of applied) {
                addSceneEntry({
                  id: `scene_${Date.now()}_lsync_${p.character.id.slice(-4)}_${p.itemName.slice(0, 4)}`,
                  timestamp: Date.now(),
                  type: 'system_event',
                  content: `◇ 自动入包：${p.character.name} · ${p.itemName} ×${p.quantity}（叙事抽取，如需精确信息请 AI 重新登记）`,
                });
              }
            }
          } catch (err) {
            console.warn('[lootSync] 解析失败', err);
          }
        }
        setStreamingText('');
        break;
      }

      // 仅成功时才推进回合
      if (aiSucceeded) {
        advanceRound();
        if (aliveCharacters.length > 1) {
          addSceneEntry({
            id: `scene_${Date.now()}_round`,
            timestamp: Date.now(),
            type: 'system_event',
            content: `◆ 第 ${currentRound} 轮结束 · 第 ${currentRound + 1} 轮开启 ◆`,
          });
        }
      } else {
        // 循环跑完 MAX_TURNS 但始终没拿到最终叙事（AI 陷在工具调用里），
        // 这里兜底一次错误提示，避免玩家看到的是"什么都没发生"。
        throw new Error(
          `AI 在 ${MAX_TURNS} 轮推演后仍未产出叙事（可能卡在工具调用里）。请点击下方"重试"。`
        );
      }
    } catch (err) {
      setStreamingText('');
      const msg = String(err);
      setLastError(msg);
      addSceneEntry({
        id: `scene_${Date.now()}_err`,
        timestamp: Date.now(),
        type: 'system_event',
        content: `❌ ${formatErrorForUser(msg)}`,
      });
    } finally {
      setLoading(false);
    }
  };

  // ── 玩家行动入口 ────────────────────────────────────────
  // 单人：直接跑 GM；多人：挨个登记宣言，最后一个人按下后才触发 GM。
  const handleSend = async () => {
    const text = input.trim();
    if (!text || loading) return;
    checkHeresyWatch(text);

    const speaker =
      aliveCharacters.find((c) => c.id === activeCharacterId) ?? pendingCharacters[0];
    if (!speaker) {
      addSceneEntry({
        id: `scene_${Date.now()}_err`,
        timestamp: Date.now(),
        type: 'system_event',
        content: '⚠ 本轮全员已行动。请等待 GM 推演本轮后果。',
      });
      return;
    }

    addSceneEntry({
      id: `scene_${Date.now()}_p`,
      timestamp: Date.now(),
      type: 'player_action',
      speaker: speaker.name,
      content: text,
      metadata: { characterId: speaker.id, round: currentRound },
    });
    recordCharacterAction(speaker.id);
    setInput('');

    const remainingAfterThis = aliveCharacters.filter(
      (c) => c.id !== speaker.id && !actedThisRound.includes(c.id)
    );

    if (remainingAfterThis.length > 0) {
      addSceneEntry({
        id: `scene_${Date.now()}_hint`,
        timestamp: Date.now(),
        type: 'system_event',
        content: `⌛ 第 ${currentRound} 轮 · ${speaker.name} 已宣言。等待 ${remainingAfterThis
          .map((c) => c.name)
          .join('、')} 行动……`,
      });
      setActiveCharacterId(remainingAfterThis[0].id);
      return;
    }

    await runGMTurn();
  };

  const handleRetry = async () => {
    // 允许在 loading 中点击——"铛！"按钮的核心诉求就是 GM 卡住时立即重叫。
    // runGMTurn 自身通过 setLoading / setStreamingText 接管状态，不会留下脏数据。
    if (loading) return;
    addSceneEntry({
      id: `scene_${Date.now()}_retry`,
      timestamp: Date.now(),
      type: 'system_event',
      content: '↻ 重新呼唤 AI GM……',
    });
    await runGMTurn();
  };

  // 专供右下角"铛！"按钮使用：即使正在 loading 也可以打断当前推演并重新唤起 GM。
  // 之所以独立一个函数，是避免错误横幅那颗"↻ 重试"的安全语义被破坏——
  // 错误横幅只在真正失败后出现，那里保留 if (loading) return 是合理的。
  const handleForceRetry = async () => {
    addSceneEntry({
      id: `scene_${Date.now()}_retry`,
      timestamp: Date.now(),
      type: 'system_event',
      content: '↻ 铛！重新呼唤 AI GM……',
    });
    await runGMTurn();
  };

  const handleManualSnapshot = () => {
    takeSnapshot(`手动锚点 · 场景 ${campaign.currentSceneIndex}`);
    addSceneEntry({
      id: `scene_${Date.now()}_snap`,
      timestamp: Date.now(),
      type: 'system_event',
      content: '⧗ 在此刻刻下时间锚点。你可以随后回溯到这里。',
    });
  };

  const handleQuickSave = () => {
    const slot = createSave(
      campaign,
      `${campaign.name} · 快速存档 · ${new Date().toLocaleString('zh-CN')}`
    );
    setSaveNotice(`已保存：${slot.name}`);
    setTimeout(() => setSaveNotice(null), 2500);
  };

  /**
   * 校准角色状态：一次性向 AI 发送全剧叙事，让它**不要叙事**，
   * 只回一个 PARTY_STATE 块，以故事因果为准重算所有角色的面板数值。
   * 用于修复此前错误同步导致的数值脱节。
   */
  const handleRecalibrate = async () => {
    if (loading) return;
    setLastError(null);
    setLoadingFlavor(pickLoadingFlavor());
    setLoading(true);
    try {
      const charList = campaign.characters
        .map(
          (c) =>
            `  - id="${c.id}", name="${c.name}", wounds.max=${c.wounds.max}, fate.max=${c.fatePoints.max}`
        )
        .join('\n');

      const recalibratePrompt = `你是战锤 40K 跑团的规则校对官。

任务：回顾下方剧情，为每位角色计算当前应有的面板数值，**只返回纯 JSON**，不要任何解释、不要代码围栏、不要 Markdown。

⚠ 严格规则：
  1. 你的整个回复必须是一个合法的 JSON 对象，以 { 开头，以 } 结尾
  2. 不要输出任何 JSON 之外的文字（没有"好的"、"根据剧情"等解释）
  3. 不要调用任何工具

判断依据：
  • 每位角色在 GM 叙事中实际受过的伤、恢复、腐蚀、失常、获得的特殊计数
  • 剧情没提到的属性 → 保持满状态（current = max）
  • 剧情里的数值映射到**固有属性**优先（见下表）

固有映射（先查表，能套就不造新 key）：
  血量→wounds；腐蚀/混沌荣光/污染→corruption；精神失常/SAN→insanity；
  命运→fate；行动点→actionPoints；怒气/血怒/WAAAGH!/英勇心火→rage；
  灵能/灵能觉醒/灵能潜力→psychicCharge；信仰→faith；指挥→command；
  恶名→infamy；影响力→influence；军需→requisition

只有真的无法对应（比如"沼泽感染度"这种剧情限定计数）才放进 customStats。
每位角色"固有 + customStats"合计 ≤ 10 条。

🚨 **customStats 严禁包含**：
  - 外观/身体描述：眼瞳颜色、瞳色、色泽、虹膜、发色、发型、肤色、纹身、装扮、身高体重等
  - 身份/标签：姓名、代号、头衔、宗派、信仰、家族、籍贯等
  - 装备/物品：武器、护甲、金币（这些走背包系统）
  - 任何 max < 20 的非数值描述（比如"标记类型 1/3"、"瞳色等级 1/2"）
  系统会硬性拒绝这一类条目，请直接写到叙事里，不要塞进 customStats。

角色清单（必须用这些 id）：
${charList}

返回的 JSON 结构：
{"party":[{"id":"<id>","name":"<name>","wounds":{"current":<int>,"max":<int>},"corruption":<0-100>,"insanity":<0-100>,"fate":{"current":<int>,"max":<int>},"customStats":{"<key>":{"label":"<中文>","current":<int>,"max":<int>,"icon":"<单字>"}}}]}

可选字段：actionPoints{current,max}, rage, psychicCharge, faith, command, infamy, influence, requisition, customStats

现在开始。第一个字符必须是 {`;

      const filtered = campaign.sceneLog.filter((e) => {
        if (e.type === 'system_event') return false;
        return e.type === 'gm_reply' || e.type === 'player_action' || e.type === 'narration';
      });
      const narrativeDigest = filtered
        .map((e) =>
          e.type === 'gm_reply'
            ? `[GM] ${e.content}`
            : e.type === 'player_action'
            ? `[${e.speaker ?? '玩家'}] ${e.content}`
            : `[叙事] ${e.content}`
        )
        .slice(-40)
        .join('\n\n');

      const messages: AIMessage[] = [
        { role: 'system', content: recalibratePrompt },
        {
          role: 'user',
          content:
            (narrativeDigest || '（无叙事记录）') +
            '\n\n现在输出 JSON（以 { 开头）：',
        },
      ];

      const response = await callAI({
        messages,
        tools: [],
        stream: false,
      });

      const raw = response.content || '';
      const { state } = extractPartyState(raw);
      if (!state || state.length === 0) {
        const preview = raw.slice(0, 240).replace(/\s+/g, ' ');
        addSceneEntry({
          id: `scene_${Date.now()}_recal_fail`,
          timestamp: Date.now(),
          type: 'system_event',
          content: `⚠ 校准失败：AI 未返回可解析的 JSON。原始回复前 240 字符：「${preview}${
            raw.length > 240 ? '…' : ''
          }」`,
        });
        console.warn('[recalibrate] 原始 AI 回复', raw);
      } else {
        const applied = applyPartyState(state, campaign.characters, updateCharacter);
        if (applied.length === 0) {
          addSceneEntry({
            id: `scene_${Date.now()}_recal_ok`,
            timestamp: Date.now(),
            type: 'system_event',
            content: '✓ 校准完成：面板数据已与剧情一致，无需变动。',
          });
        } else {
          const summary = applied
            .map(
              (a) =>
                `${a.characterName}·${humanizeStatKey(a.stat)} ${a.before}→${a.after}`
            )
            .join('；');
          addSceneEntry({
            id: `scene_${Date.now()}_recal_done`,
            timestamp: Date.now(),
            type: 'system_event',
            content: `✓ 状态校准：${summary}`,
          });
        }
      }
    } catch (err) {
      addSceneEntry({
        id: `scene_${Date.now()}_recal_err`,
        timestamp: Date.now(),
        type: 'system_event',
        content: `❌ 校准失败：${String(err)}`,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAs = (name: string) => {
    const trimmed = name.trim() || `${campaign.name} · 场景 ${campaign.currentSceneIndex + 1}`;
    const slot = createSave(campaign, trimmed);
    setSaveNotice(`已保存：${slot.name}`);
    setShowSavePanel(false);
    setTimeout(() => setSaveNotice(null), 2500);
  };

  const handleOverwrite = (slotId: string) => {
    const updated = updateSave(slotId, campaign);
    if (updated) {
      setSaveNotice(`已覆盖：${updated.name}`);
      setShowSavePanel(false);
      setTimeout(() => setSaveNotice(null), 2500);
    }
  };

  // Ctrl/Cmd + S 快速存档
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleQuickSave();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaign]);

  const handleRewind = (id: string) => {
    const result = rewind(id);
    if (result.ok) {
      setFlashEffect('warp_distortion');
      setShowRewindPanel(false);
    }
    addSceneEntry({
      id: `scene_${Date.now()}_rw`,
      timestamp: Date.now(),
      type: 'system_event',
      content: result.message,
    });
  };

  const rewindRemaining = getRewindRemaining(campaign);

  // ══════════════════════════════════════════════════════════
  // Render
  // ══════════════════════════════════════════════════════════
  return (
    <div
      className="h-screen flex flex-col relative overflow-hidden"
      style={{
        animation: screenShake > 0 ? `shake ${0.5}s` : undefined,
      }}
    >
      {/* 特效层 */}
      <AnimatePresence>{flashEffect && <FlashOverlay effect={flashEffect} />}</AnimatePresence>

      {/* 顶栏 */}
      <header className="border-b border-imperial-gold/30 px-6 py-3 flex items-center justify-between bg-imperial-black/70 backdrop-blur z-10 shrink-0 gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Aquila size={32} />
          <div className="min-w-0">
            <h1 className="text-sm md:text-base text-imperial-gold truncate">
              {campaign.name}
            </h1>
            <div className="text-[10px] text-imperial-gold/60 tracking-widest truncate">
              {era?.name} · {campaign.sector} · {diff?.name}
            </div>
          </div>
        </div>
        {/* 任务进度条（中间） */}
        <div className="flex-1 max-w-md hidden md:block">
          <MissionProgressBar
            progress={campaign.missionProgress}
            onDeclareVictory={() => {
              if (!campaign.missionProgress) return;
              completeMission();
              setFlashEffect('golden_flash');
              setShowVictoryModal(true);
            }}
          />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <StatusPill
            label="回溯"
            value={`${rewindRemaining}/${campaign.rewindCharges}`}
            tone="gold"
          />
          <StatusPill
            label="场景"
            value={String(campaign.currentSceneIndex + 1)}
            tone="steel"
          />
          <StatusPill
            label="侵袭"
            value={String(campaign.worldState.chaosIncursionLevel)}
            tone="blood"
          />
          {!isConfigured() && (
            <span className="text-[10px] text-yellow-400/80 ml-2 border border-yellow-400/40 px-2 py-0.5 rounded uppercase tracking-widest">
              STUB · 未配置 API
            </span>
          )}
          <button
            onClick={() => navigate('/')}
            title="撤退 · 返回主页（未保存进度将丢失）"
            className="ml-2 flex items-center border border-imperial-gold/30 rounded-sm px-2 py-0.5 bg-imperial-black/60 hover:border-red-400 hover:bg-red-900/30 transition-all group"
          >
            <span className="text-sm text-imperial-gold tracking-widest group-hover:text-red-400">
              撤退
            </span>
          </button>
        </div>
      </header>

      {/* 主内容 */}
      <div className="flex flex-1 overflow-hidden">
        {/* 左侧：角色面板 */}
        <aside className="hidden sm:block w-72 lg:w-80 border-r border-imperial-gold/20 overflow-y-auto px-3 py-4 bg-imperial-black/40 shrink-0">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs tracking-widest text-imperial-gold/70">
              队伍 · {campaign.characters.length}
            </h3>
            <span className="text-[9px] text-imperial-gold/40 font-mono">
              {campaign.characters.filter((c) => !c.deathLog).length} 存活
            </span>
          </div>
          <div className="space-y-3">
            {campaign.characters.map((c) => (
              <CharacterCard
                key={c.id}
                character={c}
                isActive={c.id === activeCharacterId}
                hasActed={(campaign.actedThisRound ?? []).includes(c.id)}
                onDropItem={(itemId) => {
                  const item = c.inventory?.find((it) => it.id === itemId);
                  if (!item) return;
                  const qty = removeItem(c.id, { id: itemId });
                  if (qty > 0) {
                    addSceneEntry({
                      id: `scene_${Date.now()}_drop`,
                      timestamp: Date.now(),
                      type: 'system_event',
                      content: `◇ ${c.name} 丢弃 ${item.name} ×${qty}（玩家操作）`,
                    });
                  }
                }}
                onOpenIntel={(entry) => setIntelDetail({ character: c.name, entry })}
              />
            ))}
          </div>
          <button
            onClick={() => navigate('/character-create')}
            className="imperial-button w-full text-xs py-2 mt-4"
          >
            + 添加角色
          </button>
        </aside>

        {/* 中间：剧情流 */}
        <main className="flex-1 flex flex-col">
          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
            {campaign.sceneLog.map((entry, idx) => {
              // 识别最后一条错误消息，让它显示内联重试按钮
              const isError =
                entry.type === 'system_event' &&
                (entry.content.startsWith('❌') ||
                  entry.content.includes('AI 调用失败') ||
                  entry.content.includes('AI API 错误'));
              const isLatestError =
                isError &&
                !campaign.sceneLog.slice(idx + 1).some((e) => e.type === 'gm_reply');
              return (
                <SceneLogEntry
                  key={entry.id}
                  entry={entry}
                  isError={isError}
                  showRetry={isLatestError && !loading}
                  onRetry={handleRetry}
                />
              );
            })}
            {/* 流式传输中的实时文本 */}
            {streamingText && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="parchment-card text-sm leading-relaxed border-imperial-gold/40 mr-12"
              >
                <div className="text-[10px] text-imperial-gold/60 tracking-widest mb-2">
                  ⚜ AI GAME MASTER{' '}
                  <span className="text-warp-shimmer ml-1 animate-pulse">● 正在书写</span>
                </div>
                <div className="whitespace-pre-wrap">
                  {streamingText}
                  <span className="text-imperial-gold animate-pulse">▊</span>
                </div>
              </motion.div>
            )}
            {loading && !streamingText && (
              <div className="text-imperial-gold/60 text-sm italic animate-pulse">
                GM 正在推演……（{loadingFlavor}）
              </div>
            )}
            <div ref={logEndRef} />
          </div>

          {/* 输入栏 */}
          <div className="border-t border-imperial-gold/30 px-4 py-3 bg-imperial-black/70 backdrop-blur shrink-0">
            {/* 移动端任务进度 */}
            <div className="md:hidden mb-2">
              <MissionProgressBar
                progress={campaign.missionProgress}
                onDeclareVictory={() => {
                  if (!campaign.missionProgress) return;
                  completeMission();
                  setFlashEffect('golden_flash');
                  setShowVictoryModal(true);
                }}
              />
            </div>
            {/* 错误重试条 */}
            {lastError && !loading && (
              <div className="mb-2 flex items-center gap-2 border border-red-500/50 bg-red-900/20 px-3 py-2 text-xs text-red-200">
                <span className="flex-1">⚠ {formatErrorForUser(lastError)}</span>
                <button
                  onClick={handleRetry}
                  className="imperial-button text-[11px] px-3 py-1 shrink-0"
                >
                  ↻ 重试
                </button>
                <button
                  onClick={() => setLastError(null)}
                  className="text-red-300/60 hover:text-red-200 text-sm px-1"
                  title="关闭提示"
                >
                  ✕
                </button>
              </div>
            )}
            {/* 回合状态栏 */}
            {aliveCharacters.length > 0 && (
              <div className="mb-2 flex items-center gap-2 flex-wrap text-[11px]">
                <span className="text-imperial-gold/70 tracking-widest">
                  第{' '}
                  <span className="text-imperial-gold font-mono text-sm">{currentRound}</span>{' '}
                  轮
                </span>
                <span className="text-imperial-gold/40">·</span>
                <span className="text-imperial-parchment/70">
                  已行动{' '}
                  <span className="font-mono text-imperial-gold">
                    {actedThisRound.length}
                  </span>
                  <span className="text-imperial-gold/50"> / {aliveCharacters.length}</span>
                </span>
                <div className="flex items-center gap-1 ml-2 flex-wrap">
                  {aliveCharacters.map((c) => {
                    const acted = actedThisRound.includes(c.id);
                    const isActive = c.id === activeCharacterId && !acted;
                    return (
                      <button
                        key={c.id}
                        onClick={() => !acted && setActiveCharacterId(c.id)}
                        disabled={acted || loading}
                        className={clsx(
                          'px-2 py-0.5 border rounded-sm transition-all',
                          acted &&
                            'opacity-40 line-through border-imperial-gold/20 cursor-not-allowed',
                          isActive &&
                            'border-imperial-gold bg-imperial-gold/20 text-imperial-gold',
                          !acted &&
                            !isActive &&
                            'border-imperial-gold/40 hover:border-imperial-gold/70'
                        )}
                        title={acted ? '本轮已行动' : '点击切换为本位发言'}
                      >
                        {isActive && '▶ '}
                        {c.name}
                      </button>
                    );
                  })}
                </div>
                {isRoundComplete && (
                  <span className="text-warp-shimmer animate-pulse ml-2">
                    ◆ 本轮全员已宣言，GM 正在结算……
                  </span>
                )}
              </div>
            )}

            <div className="flex gap-2 mb-2 flex-wrap">
              <button
                onClick={handleManualSnapshot}
                className="imperial-button text-xs px-3 py-1"
              >
                ⧗ 时间锚点
              </button>
              <button
                onClick={() => setShowRewindPanel((v) => !v)}
                className={clsx(
                  'warp-button text-xs px-3 py-1',
                  rewindRemaining <= 0 && 'opacity-50'
                )}
              >
                ↺ 亚空间回溯 ({rewindRemaining})
              </button>
              <button
                onClick={handleQuickSave}
                className="imperial-button text-xs px-3 py-1"
                title="Ctrl/Cmd + S 快速保存"
              >
                ⌁ 快速存档
              </button>
              <button
                onClick={() => setShowSavePanel(true)}
                className="imperial-button text-xs px-3 py-1"
                title="新建命名存档 / 覆盖已有存档"
              >
                💾 存档管理
              </button>
              <button
                onClick={handleRecalibrate}
                disabled={loading}
                className="imperial-button text-xs px-3 py-1 disabled:opacity-40"
                title="让 AI 回看全部剧情，以故事为真相重算所有角色面板"
              >
                ⚖ 校准状态
              </button>
              <button
                onClick={() => setShowCharacterPanel((v) => !v)}
                className="imperial-button text-xs px-3 py-1 sm:hidden"
              >
                队伍
              </button>
              <div
                className="relative ml-auto"
                onMouseEnter={() => setRetryHint(pickRetryFlavor())}
                onMouseLeave={() => setRetryHint(null)}
              >
                <button
                  onClick={handleForceRetry}
                  className="imperial-button text-xs px-3 py-1"
                  title="立即重新呼唤 GM · 不影响角色状态 / 场景进度"
                >
                  {/* \uFE0E(VS15) 强制 ⚒ 以文本方式渲染，防止浏览器把它当 emoji 画成彩色，
                      这样它就能继承 text-imperial-gold 的金色，与 ⚖ 校准状态亮度一致 */}
                  <span>⚒&#xFE0E; 铛！</span>
                </button>
                {retryHint && (
                  <div className="absolute bottom-full right-0 mb-1.5 px-3 py-1.5 bg-imperial-black/95 border border-imperial-gold/60 rounded-sm text-[10px] text-imperial-gold whitespace-nowrap shadow-[0_0_12px_rgba(201,161,74,0.35),0_4px_12px_rgba(0,0,0,0.6)] pointer-events-none">
                    {retryHint}
                  </div>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder={
                  aliveCharacters.length === 0
                    ? '尚无存活角色……'
                    : pendingCharacters.length === 0
                    ? '本轮全员已宣言，等待 GM 结算……'
                    : aliveCharacters.length > 1
                    ? `[${
                        campaign.characters.find((c) => c.id === activeCharacterId)?.name ??
                        '???'
                      }] 描述你的行动……（Shift+Enter 换行）`
                    : '描述你的行动……（Shift+Enter 换行）'
                }
                disabled={loading || pendingCharacters.length === 0}
                rows={2}
                className="flex-1 bg-imperial-black/60 border border-imperial-gold/30 rounded-sm px-3 py-2 text-imperial-parchment focus:border-imperial-gold focus:outline-none font-body text-sm resize-none disabled:opacity-50 disabled:cursor-not-allowed"
              />
              <button
                onClick={handleSend}
                disabled={loading || !input.trim() || pendingCharacters.length === 0}
                className="imperial-button"
              >
                {pendingCharacters.length > 1 ? '宣言' : '执行'}
              </button>
            </div>
          </div>
        </main>
      </div>

      {/* 回溯面板 */}
      <AnimatePresence>
        {showRewindPanel && (
          <RewindPanel
            snapshots={campaign.snapshots}
            remaining={rewindRemaining}
            onSelect={handleRewind}
            onClose={() => setShowRewindPanel(false)}
          />
        )}
      </AnimatePresence>

      {/* 存档管理面板 */}
      <AnimatePresence>
        {showSavePanel && (
          <SavePanel
            campaignName={campaign.name}
            sceneIndex={campaign.currentSceneIndex}
            onSaveAs={handleSaveAs}
            onOverwrite={handleOverwrite}
            onClose={() => setShowSavePanel(false)}
          />
        )}
      </AnimatePresence>

      {/* 存档成功提示 */}
      <AnimatePresence>
        {saveNotice && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 bg-imperial-black/90 border border-imperial-gold px-6 py-3 text-imperial-gold text-sm shadow-lg"
          >
            ⚜ {saveNotice}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 情报详情 */}
      <AnimatePresence>
        {intelDetail && (
          <IntelDetailModal
            characterName={intelDetail.character}
            entry={intelDetail.entry}
            onClose={() => setIntelDetail(null)}
          />
        )}
      </AnimatePresence>

      {/* 任务达成 · 归档英雄 */}
      <AnimatePresence>
        {showVictoryModal && (
          <VictoryModal
            campaign={campaign}
            onClose={() => setShowVictoryModal(false)}
            onArchive={(charId) => archiveCharacterAsVictory(charId)}
            onFinalize={() => {
              archiveCampaign();
              setShowVictoryModal(false);
              navigate('/');
            }}
          />
        )}
      </AnimatePresence>

      {/* 移动端抽屉：队伍列表 */}
      <AnimatePresence>
        {showCharacterPanel && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCharacterPanel(false)}
            className="fixed inset-0 bg-black/80 z-40 sm:hidden p-4 overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-w-md mx-auto parchment-card mt-10"
            >
              <h3 className="text-base mb-3">队伍</h3>
              <div className="space-y-3">
                {campaign.characters.map((c) => (
                  <CharacterCard
                    key={c.id}
                    character={c}
                    isActive={c.id === activeCharacterId}
                    hasActed={(campaign.actedThisRound ?? []).includes(c.id)}
                    onDropItem={(itemId) => removeItem(c.id, { id: itemId })}
                    onOpenIntel={(entry) => setIntelDetail({ character: c.name, entry })}
                  />
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <style>{`
        @keyframes shake {
          0%, 100% { transform: translate(0, 0); }
          20% { transform: translate(-4px, 2px); }
          40% { transform: translate(3px, -3px); }
          60% { transform: translate(-2px, 2px); }
          80% { transform: translate(2px, 1px); }
        }
      `}</style>
    </div>
  );
}
