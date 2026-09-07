// ============================================================
// 老存档清理：前端侧的 customStats 黑名单 & 去重
// ----------------------------------------------------------
// 与 `src/ai/partyStateSync/validators.ts` 保持一致，
// 在 GameRoom 首次挂载时用于清理历史存档里被污染的属性。
// ============================================================

/** 是否是合法的、能进入属性面板的自定义数值属性（前端本地版）。 */
export function isLegitCustomStatLocal(
  key: string,
  v: { label?: string; current?: number; max?: number }
): boolean {
  const text = `${key} ${v.label ?? ''}`;
  const lowerText = text.toLowerCase();

  // 1. 颜色 / 外观 / 身份 / 装备 等描述性关键词
  const blacklist =
    /(eye|hair|skin|iris|pupil|nail|lip|fur|scale)[\s_-]?(colou?r|tint|shade|hue|tone|tinge)|appearance|cosmetic|aesthetic|physique|色泽|色调|色彩|颜色|色感|色相|纯度|饱和度|明度|光泽|质感|眼瞳|瞳色|瞳孔|眼色|眼颜|眼睛|眼眸|眸色|眸子|虹膜|眼神|眉色|眉形|发色|发型|头发|脸型|脸色|肤色|肌肤|纹身|刺青|疤痕|胎记|印记|装扮|穿着|衣着|服饰|妆容|外貌|相貌|长相|外形|身材|体型|身高|体重|年龄|性别|血型|生日|生辰|出生|籍贯|姓名|名字|代号|称号|绰号|头衔|阶级|军衔|职业|职务|宗派|教派|信仰|出身|背景|履历|档案号|编号|序列号|代码|种族|物种|血统|家族|家乡|故乡|住所|装备|武器|护甲|装具|载具|金币|金钱|现金|余额|剧情|台词|口头禅|爱好|喜好|宠物|座右铭/i;
  if (blacklist.test(lowerText)) return false;

  // 2. current / max 必须是合法数值
  if (typeof v.current !== 'number' || !Number.isFinite(v.current)) return false;
  const max =
    typeof v.max === 'number' && Number.isFinite(v.max) && v.max > 0 ? v.max : 100;
  if (max < 5) return false;

  // 3. 标签不能过长
  if ((v.label ?? key).length > 14) return false;

  // 4. max < 20 且不像是游戏内资源槽的，拒绝
  if (max < 20) {
    const statLike =
      /(度|值|进度|计|计数|计量|槽|条|数|点|charge|level|count|gauge|meter|score|stack|stress|infection|corruption|insanity|exhaustion|exhaust|hunger|thirst|threat|tension|momentum|focus|stamina|wound|heat|cooldown|dose|残量|剩余|储量|充能|余量|耐力|疲劳|疲惫|压力|狂热|信仰|狂怒|愤怒|腐化|腐蚀|污染|污秽|净化|圣怒|血怒|警觉|察觉|隐匿|声望|声誉|敌意|友善|信任|警戒|警惕)/i;
    if (!statLike.test(text)) return false;
  }
  return true;
}

/** 老存档去重：把 label 相同 / 相互包含的 customStats 合并到第一个 key。 */
export function dedupeCustomStatsLocal(
  cur: Record<string, { label?: string; current: number; max: number }>
) {
  const fp = (s: string) =>
    String(s || '')
      .toLowerCase()
      .replace(/[\s·・\-_/／（）()、，,。.:：!！?？]/g, '');

  const keys = Object.keys(cur);
  const groups = new Map<string, string[]>();
  for (const k of keys) {
    const f = fp(cur[k].label || k);
    let groupKey = f;
    for (const existing of groups.keys()) {
      if (
        existing === f ||
        (existing.length >= 2 &&
          f.length >= 2 &&
          (existing.includes(f) || f.includes(existing)))
      ) {
        groupKey = existing;
        break;
      }
    }
    const arr = groups.get(groupKey) ?? [];
    arr.push(k);
    groups.set(groupKey, arr);
  }

  for (const arr of groups.values()) {
    if (arr.length <= 1) continue;
    const keepKey = arr[0];
    const keep = cur[keepKey];
    for (let i = 1; i < arr.length; i++) {
      const dupKey = arr[i];
      const dup = cur[dupKey];
      keep.current = Math.max(keep.current, dup.current);
      keep.max = Math.max(keep.max, dup.max);
      delete cur[dupKey];
    }
  }
}
