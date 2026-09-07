// ============================================================
// 视听特效：show_visual_effect / play_sound
// ============================================================

import type { SkillTool } from './types';

const show_visual_effect: SkillTool = {
  name: 'show_visual_effect',
  description: '触发屏幕特效',
  category: 'ui',
  parameters: {
    type: 'object',
    properties: {
      effect: {
        type: 'string',
        enum: [
          'blood_splatter',
          'warp_distortion',
          'golden_flash',
          'chaos_rune',
          'exterminatus_countdown',
          'necron_grid',
          'tzeentch_fractal',
        ],
      },
    },
    required: ['effect'],
  },
  execute: (args, ctx) => {
    ctx.uiEffects.visualEffect(String(args.effect));
    return { ok: true };
  },
};

const play_sound: SkillTool = {
  name: 'play_sound',
  description: '播放音效',
  category: 'ui',
  parameters: {
    type: 'object',
    properties: {
      sound_id: {
        type: 'string',
        enum: [
          'bolter_fire',
          'warp_hum',
          'chaos_whisper',
          'imperial_march',
          'aquila_chant',
          'heartbeat',
        ],
      },
    },
    required: ['sound_id'],
  },
  execute: (args, ctx) => {
    ctx.uiEffects.playSound(String(args.sound_id));
    return { ok: true };
  },
};

export const UI_SKILLS: SkillTool[] = [show_visual_effect, play_sound];
