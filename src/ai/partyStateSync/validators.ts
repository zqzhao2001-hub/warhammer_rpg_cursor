// ============================================================
// customStats 的合法性验证：
//   - 拒绝外观/身份/物品/情节等"不能当数值"的字段
//   - 拒绝 max 过小或 label 过长的伪属性
//   - 提供 labelFingerprint 供同义去重使用
// ============================================================

import type { CustomStat } from '../../types';

/**
 * 黑名单关键字（命中任一即直接拒绝）。
 * 这些是描述性/身份性内容，不应以数值形式出现在属性栏。
 */
export const CUSTOM_STAT_BLACKLIST: RegExp[] = [
  // 颜色/色泽/外观（含"颜色/色泽/色调/着色/色感/色纯度"）
  /(eye|hair|skin|iris|pupil|nail|lip|fur|scale)[\s_-]?(colou?r|tint|shade|hue|tone|tinge)/i,
  /(colou?r|tint|shade|hue)[\s_-]?(of[\s_-]?)?(eye|hair|skin|iris|pupil|nail|lip|fur|scale)/i,
  /\bappearance\b|\bcosmetic\b|\baesthetic\b|\blook[\s_-]?like\b|\bphysique\b/i,
  /(色泽|色调|色彩|颜色|色感|色相|纯度|饱和度|明度|光泽|质感)/,
  // 五官 / 身形描述
  /(眼瞳|瞳色|瞳孔|眼色|眼颜|眼睛|眼眸|眸色|眸子|虹膜|眼神|眉色|眉形|发色|发型|头发|脸型|脸色|肤色|肌肤|纹身|刺青|疤痕|胎记|印记|装扮|穿着|衣着|服饰|妆容|外貌|相貌|长相|外形|身材|体型|身高|体重|年龄|性别|血型|生日|生辰|出生|籍贯)/,
  // 身份 / 标签 / 关系
  /(姓名|名字|代号|称号|绰号|头衔|阶级|军衔|职业|职务|宗派|教派|信仰|出身|背景|履历|档案号|编号|序列号|代码)/,
  /(种族|物种|血统|家族|家乡|故乡|住所|住址|联系方式|联系人|关系网|关系)/,
  // 装备 / 物品（应该用背包系统）
  /(装备|装备清单|武器|护甲|装具|载具|载机|载舰|背包内容|物品清单|金币|金钱|现金|余额)/,
  // 情节 / 描述
  /(剧情|台词|口头禅|爱好|喜好|憎恶|食物|饮品|颜色偏好|宠物|座右铭|人生信条)/,
];

/**
 * "像游戏数值"的反向白名单。只要 label/key 带了这些词，就认为属于可量化属性，
 * 否则 max 又过小的会被拒绝。避免 AI 拿 "标记类型 1/2" "外观编号 1/3" 塞进来。
 */
export const STAT_LIKE_HINTS =
  /(度|值|进度|计|计数|计量|槽|条|数|点|charge|level|count|gauge|meter|score|stack|stress|infection|corruption|insanity|exhaustion|exhaust|hunger|thirst|threat|tension|momentum|focus|stamina|wound|heat|cooldown|dose|charge|残量|剩余|储量|充能|余量|耐力|疲劳|疲惫|压力|狂热|信仰|狂怒|愤怒|腐化|腐蚀|污染|污秽|净化|圣怒|血怒|警觉|察觉|隐匿|声望|声誉|敌意|友善|信任|警戒|警惕)/i;

/** 把标签压成指纹：去空格、标点、统一大小写，用于同义去重比较 */
export function labelFingerprint(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/[\s·・\-_/／（）()、，,。.:：!！?？]/g, '');
}

/**
 * 判断一个 AI 提议的自定义属性是否值得放进左侧栏。
 * 只接受"可量化、可推进、能影响游戏进程"的字段；
 * 拒绝外观、身份、爱好、宠物名等纯描述类字段。
 */
export function isAcceptableCustomStat(rawKey: string, patch: Partial<CustomStat>): boolean {
  const key = String(rawKey || '').trim();
  const label = String(patch.label || '').trim();
  if (!key && !label) return false;
  const text = `${key} ${label}`;

  // 1. 黑名单关键字（外观/身份/物品/描述）
  for (const re of CUSTOM_STAT_BLACKLIST) {
    if (re.test(key) || re.test(label)) return false;
  }

  // 2. 必须是可量化数值：current 必须是有限数字
  const cur = patch.current;
  if (cur === undefined || cur === null) return false;
  if (typeof cur !== 'number' || !Number.isFinite(cur)) return false;

  // 3. max 必须是合法数字且 ≥ 5（max 1/3 这种基本是描述性的）
  let max: number;
  if (patch.max !== undefined && patch.max !== null) {
    if (typeof patch.max !== 'number' || !Number.isFinite(patch.max) || patch.max <= 0)
      return false;
    max = patch.max;
  } else {
    max = 100;
  }
  if (max < 5) return false;

  // 4. label 长度合理（1~14 字），避免一整句描述被塞成属性名
  const labelLen = (label || key).length;
  if (labelLen > 14) return false;
  if (labelLen < 1) return false;

  // 5. 反向校验：max < 20 且 label 不带数值类关键词 → 拒绝
  if (max < 20 && !STAT_LIKE_HINTS.test(text)) {
    return false;
  }

  return true;
}
