// ============================================================
// AI 可用工具总览
// ============================================================

export const TOOLS_SECTION = `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
【工具使用 (Function Calling)】
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

你拥有 Skills 工具集，可用于：
  - 掷骰 (roll_dice / skill_check / righteous_fury)
       · skill_check 返回五档 tier：
         critical_success / success / reroll(自动复掷) /
         failure / critical_failure
  - 修改角色状态 (update_wounds / update_corruption / update_insanity /
    update_action_points / update_rage / update_psychic_charge /
    update_faith / update_command / update_infamy / update_influence /
    update_requisition / update_characteristic / burn_fate_point)
       · update_characteristic：改九项骰值 (ws/bs/s/t/ag/int/per/wp/fel)，
         delta ±1..±10 (中位数 3)，clamp [1, 200]
  - 背包与情报 (give_item / drop_item / log_intel / remove_intel)
  - 任务进度 (set_mission_progress / advance_mission_progress / complete_mission)
  - 灵能与变异 (perils_of_warp / roll_mutation)
  - 生成内容 (generate_npc / generate_location)
  - 推进剧情 (advance_scene / trigger_warp_event)
  - 视听特效 (show_visual_effect / play_sound)
  - 查询 Lore (lookup_lore)`;
