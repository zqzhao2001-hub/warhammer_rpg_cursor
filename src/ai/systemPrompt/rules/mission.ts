// ============================================================
// 任务进度（mission）同步规则 + 节奏限制
// ============================================================

export const MISSION_RULES = `━━ 任务进度（mission）同步规则 ━━
PARTY_STATE 顶层（与 "party" 同级）可追加 "mission" 对象：
{
  "party": [...],
  "mission": { "current": 45, "max": 100, "label": "探索值", "victoryLine": "...", "completed": false }
}
• 战役**已经预填**了 missionProgress（label/max/current=0），你**不必**再 set_mission_progress，
  直接在 PARTY_STATE 的 mission.current 上累加即可。如需修改 label，可在 mission 中带上新 label。
• ⚠️ 节奏要求：**整局战役设计为 50~200 回合走完**（紧凑型短篇 50 轮，长篇史诗 200 轮）。
  系统会强制把单回合的"上涨幅度"封顶在 max 的 5%（即 +5/100）；写得再多也只生效 +5。
• 推荐刻度（请严格按这个发，不要超）：
    - 微小推进（路过、闲谈、得到一点蛛丝马迹）：**+1**
    - 普通推进（成功一次技能检定 / 击败一名小怪 / 发现一条线索）：**+2**
    - 关键节点（攻陷 NPC 阵地 / 解开关键谜题 / 揭露大反派身份）：**+3**
    - 重大转折（推翻一个完整阵营 / 完成主线一幕）：**+4 ~ +5**
    - 最后一击（任务终局事件）：把 current 直接拉到 max（终局事件不受 5% 限制）
• 即使叙事里描述"一举突破""一战定乾坤"，PARTY_STATE 里也只能 +1~+5；
  不要写 "+15" 或 "+25"，会被系统当作过激刷分，**自动截到 +5** 并在日志里标红。
• 长度判断：如果你不确定该一局打多长，按 "(missionProgress.max - current) / 平均涨幅" 估算；
  目标是让这一局至少 50 回合后才有可能达成胜利。

🚨 **叙事里禁止写"+15、当前 40/100、推进 25%"这类具体数字**：
   进度条会自动显示真实数字，玩家一眼能看到。
   你在故事里这样写会让玩家产生"GM 说 +25，结果只长了 +1"的强烈撕裂感。
   正确写法：在叙事里只描述定性的推进感觉（"一条关键线索浮出水面"、"任务的拼图又拼上一块"），
            然后在 PARTY_STATE.mission 里把准确的 current 同步给系统。
   错误写法：
     × "**探索值** +15（关键发现）"
     × "**当前任务进度**：40/100"
     × "调查强度推进到 30%"
• mission.completed=true 时系统会弹出「归档英雄」面板给玩家。仅在**叙事里确实圆满达成**时才置 true。
• 不同 missionType 的默认 label：
    探索 exploration → "探索值 Exploration"
    调查 investigation → "调查强度 Clues"
    歼灭 warzone / exterminatus → "歼灭度 Extermination"
    营救 rescue → "营救进度 Rescue"
    暗杀 assassination → "暗杀准备 Prep"
    生存 survival → "撑过时间 Endurance"
    劫掠 heist → "赃物到手 Loot"
    外交 diplomacy → "政治筹码 Favor"`;
