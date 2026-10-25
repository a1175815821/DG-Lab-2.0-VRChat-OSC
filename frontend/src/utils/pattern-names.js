// 波形中文名映射与波形数据的形状处理。
// 此前这份映射表和「取首个变体」的形状判断在 coyote-pattern.js 与
// StepWaveform.js 各抄了一份，改一处漏一处就会两边显示不一致。

// Pattern 中文名映射表：技术命名 → 中文友好名称
export const PATTERN_NAME_MAP = {
  // 震动类
  vibrator:    '震动·全系列',
  vibrator_1:  '震动·轻柔',
  vibrator_2:  '震动·中等',
  vibrator_3:  '震动·强烈',
  vibrator_4:  '震动·快速',
  vibrator_5:  '震动·极强',
  // 武器冲击类
  arrow:       '箭矢·穿刺',
  axe:         '斧头·劈砍',
  blade:       '刀剑·切割',
  blunt:       '钝器·重击',
  unarmed:     '徒手·拳击',
  // 场景专用类
  untyped_sex: '通用·亲密',
  anal:        '专用·后庭',
  vaginal:     '专用·阴道',
  oral:        '专用·口',
  fisting:     '专用·拳交',
  masturbation: '专用·自慰',
  boobjob:     '专用·胸交',
  // 通用
  random:  '随机',
  default: '默认',
};

export const getPatternDisplayName = (name) => PATTERN_NAME_MAP[name] || name;

// 取预览用的状态列表。patterns 数据结构有两种：
//   - list of states: [[pulse, pause, amp], ...]（普通 pattern，由 estim.py extend 拼接）
//   - list of variants: [[[pulse, pause, amp], ...], ...]（default pattern）
// 通过判断第一个元素是否为 array 来区分。
export const getFirstVariant = (patternData) => {
  if (!patternData || patternData.length === 0) return [];
  const first = patternData[0];
  if (!Array.isArray(first)) return [];
  // first 是 state [pulse, pause, amp] → patternData 是 list of states，直接返回
  // first 是 variant [[pulse, pause, amp], ...] → patternData 是 list of variants，返回 first
  return Array.isArray(first[0]) ? first : patternData;
};
