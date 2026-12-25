import { ExerciseDefinition, MuscleGroup } from '../types/models';

export interface ParsedSetDraft {
  weightKg: number;
  reps: number;
  unitSource?: 'kg' | 'lbs' | 'bw';
}

export interface ParsedExerciseDraft {
  id: string;
  exerciseId?: string; // undefined when it's a brand-new custom exercise
  exerciseName: string;
  muscleGroup: MuscleGroup;
  isNewExercise: boolean;
  restSeconds: number;
  sets: ParsedSetDraft[];
}

export interface ParsedBodyMetricDraft {
  weightKg?: number;
  bodyFatPct?: number;
  chestCm?: number;
  waistCm?: number;
  armCm?: number;
  thighCm?: number;
}

export interface ParsedVoiceWorkoutResult {
  rawText: string;
  dateISO: string; // YYYY-MM-DD
  dateLabel: string; // e.g., "今天", "昨天", "12月20日"
  startedAtISO: string;
  title: string;
  durationMinutes?: number;
  exercises: ParsedExerciseDraft[];
  bodyMetric: ParsedBodyMetricDraft | null;
  vo2Max?: number;
}

// --- Bilingual Exercise Alias Map (maps rich CN + EN spoken forms to default exercise IDs) ---
interface AliasEntry {
  alias: string;
  exerciseId: string;
}

const BILINGUAL_ALIASES: AliasEntry[] = [
  // 胸 (+ Chinese ASR homophone typo tolerance for 卧推 -> 我推/握推/卧退/我退/沃推/窝推)
  { alias: '平板杠铃卧推', exerciseId: 'ex-bench-barbell' },
  { alias: '杠铃平板卧推', exerciseId: 'ex-bench-barbell' },
  { alias: '杠铃卧推', exerciseId: 'ex-bench-barbell' },
  { alias: '杠铃我推', exerciseId: 'ex-bench-barbell' },
  { alias: '杠铃握推', exerciseId: 'ex-bench-barbell' },
  { alias: '平板卧推', exerciseId: 'ex-bench-barbell' },
  { alias: '平板我推', exerciseId: 'ex-bench-barbell' },
  { alias: '平板握推', exerciseId: 'ex-bench-barbell' },
  { alias: '平板推', exerciseId: 'ex-bench-barbell' },
  { alias: '卧推', exerciseId: 'ex-bench-barbell' },
  { alias: '我推', exerciseId: 'ex-bench-barbell' },
  { alias: '握推', exerciseId: 'ex-bench-barbell' },
  { alias: '卧退', exerciseId: 'ex-bench-barbell' },
  { alias: '我退', exerciseId: 'ex-bench-barbell' },
  { alias: '沃推', exerciseId: 'ex-bench-barbell' },
  { alias: '窝推', exerciseId: 'ex-bench-barbell' },
  { alias: '俄推', exerciseId: 'ex-bench-barbell' },
  { alias: '卧腿', exerciseId: 'ex-bench-barbell' },
  { alias: '平推', exerciseId: 'ex-bench-barbell' },
  { alias: 'flat barbell bench press', exerciseId: 'ex-bench-barbell' },
  { alias: 'barbell bench press', exerciseId: 'ex-bench-barbell' },
  { alias: 'flat bench press', exerciseId: 'ex-bench-barbell' },
  { alias: 'bench press', exerciseId: 'ex-bench-barbell' },
  { alias: 'flat bench', exerciseId: 'ex-bench-barbell' },
  { alias: 'bench', exerciseId: 'ex-bench-barbell' },

  { alias: '上斜哑铃卧推', exerciseId: 'ex-incline-db' },
  { alias: '哑铃上斜卧推', exerciseId: 'ex-incline-db' },
  { alias: '上斜卧推', exerciseId: 'ex-incline-db' },
  { alias: '上斜我推', exerciseId: 'ex-incline-db' },
  { alias: '上斜握推', exerciseId: 'ex-incline-db' },
  { alias: '上鞋卧推', exerciseId: 'ex-incline-db' },
  { alias: '上写卧推', exerciseId: 'ex-incline-db' },
  { alias: '上斜哑铃', exerciseId: 'ex-incline-db' },
  { alias: '上斜推', exerciseId: 'ex-incline-db' },
  { alias: 'incline dumbbell bench press', exerciseId: 'ex-incline-db' },
  { alias: 'incline dumbbell press', exerciseId: 'ex-incline-db' },
  { alias: 'incline db press', exerciseId: 'ex-incline-db' },
  { alias: 'incline bench press', exerciseId: 'ex-incline-db' },
  { alias: 'incline bench', exerciseId: 'ex-incline-db' },
  { alias: 'incline press', exerciseId: 'ex-incline-db' },

  { alias: '龙门架夹胸', exerciseId: 'ex-cable-fly' },
  { alias: '绳索夹胸', exerciseId: 'ex-cable-fly' },
  { alias: '器械夹胸', exerciseId: 'ex-cable-fly' },
  { alias: '蝴蝶机夹胸', exerciseId: 'ex-cable-fly' },
  { alias: '夹胸', exerciseId: 'ex-cable-fly' },
  { alias: '飞鸟', exerciseId: 'ex-cable-fly' },
  { alias: 'cable chest fly', exerciseId: 'ex-cable-fly' },
  { alias: 'cable flyes', exerciseId: 'ex-cable-fly' },
  { alias: 'cable fly', exerciseId: 'ex-cable-fly' },
  { alias: 'chest fly', exerciseId: 'ex-cable-fly' },
  { alias: 'pec deck', exerciseId: 'ex-cable-fly' },

  { alias: '双杠臂屈伸', exerciseId: 'ex-dips' },
  { alias: '臂屈伸', exerciseId: 'ex-dips' },
  { alias: 'chest dips', exerciseId: 'ex-dips' },
  { alias: 'parallel bar dips', exerciseId: 'ex-dips' },
  { alias: 'dips', exerciseId: 'ex-dips' },

  // 背 (+ Chinese ASR homophones)
  { alias: '传统杠铃硬拉', exerciseId: 'ex-deadlift' },
  { alias: '传统硬拉', exerciseId: 'ex-deadlift' },
  { alias: '杠铃硬拉', exerciseId: 'ex-deadlift' },
  { alias: '杠铃应拉', exerciseId: 'ex-deadlift' },
  { alias: '硬拉', exerciseId: 'ex-deadlift' },
  { alias: '应拉', exerciseId: 'ex-deadlift' },
  { alias: '影拉', exerciseId: 'ex-deadlift' },
  { alias: '印拉', exerciseId: 'ex-deadlift' },
  { alias: '硬啦', exerciseId: 'ex-deadlift' },
  { alias: 'conventional deadlift', exerciseId: 'ex-deadlift' },
  { alias: 'barbell deadlift', exerciseId: 'ex-deadlift' },
  { alias: 'deadlifts', exerciseId: 'ex-deadlift' },
  { alias: 'deadlift', exerciseId: 'ex-deadlift' },

  { alias: '引体向上', exerciseId: 'ex-pullup' },
  { alias: '隐体向上', exerciseId: 'ex-pullup' },
  { alias: '影体向上', exerciseId: 'ex-pullup' },
  { alias: '印体向上', exerciseId: 'ex-pullup' },
  { alias: '引题向上', exerciseId: 'ex-pullup' },
  { alias: '正手引体', exerciseId: 'ex-pullup' },
  { alias: '反手引体', exerciseId: 'ex-pullup' },
  { alias: '引体', exerciseId: 'ex-pullup' },
  { alias: '隐体', exerciseId: 'ex-pullup' },
  { alias: '影体', exerciseId: 'ex-pullup' },
  { alias: 'pull-ups', exerciseId: 'ex-pullup' },
  { alias: 'pull ups', exerciseId: 'ex-pullup' },
  { alias: 'pullups', exerciseId: 'ex-pullup' },
  { alias: 'pull-up', exerciseId: 'ex-pullup' },
  { alias: 'pull up', exerciseId: 'ex-pullup' },
  { alias: 'chin-ups', exerciseId: 'ex-pullup' },
  { alias: 'chin ups', exerciseId: 'ex-pullup' },

  { alias: '宽握高位下拉', exerciseId: 'ex-lat-pulldown' },
  { alias: '高位下拉', exerciseId: 'ex-lat-pulldown' },
  { alias: '高位下啦', exerciseId: 'ex-lat-pulldown' },
  { alias: '高危下拉', exerciseId: 'ex-lat-pulldown' },
  { alias: '高维下拉', exerciseId: 'ex-lat-pulldown' },
  { alias: '下拉', exerciseId: 'ex-lat-pulldown' },
  { alias: 'lat pulldowns', exerciseId: 'ex-lat-pulldown' },
  { alias: 'lat pulldown', exerciseId: 'ex-lat-pulldown' },
  { alias: 'pulldown', exerciseId: 'ex-lat-pulldown' },

  { alias: '俯身杠铃划船', exerciseId: 'ex-barbell-row' },
  { alias: '杠铃划船', exerciseId: 'ex-barbell-row' },
  { alias: '杠铃花船', exerciseId: 'ex-barbell-row' },
  { alias: '俯身划船', exerciseId: 'ex-barbell-row' },
  { alias: 'bent over barbell row', exerciseId: 'ex-barbell-row' },
  { alias: 'bent over row', exerciseId: 'ex-barbell-row' },
  { alias: 'barbell rows', exerciseId: 'ex-barbell-row' },
  { alias: 'barbell row', exerciseId: 'ex-barbell-row' },

  { alias: '坐姿绳索划船', exerciseId: 'ex-seated-row' },
  { alias: '坐姿划船', exerciseId: 'ex-seated-row' },
  { alias: '绳索划船', exerciseId: 'ex-seated-row' },
  { alias: '划船', exerciseId: 'ex-seated-row' },
  { alias: '花船', exerciseId: 'ex-seated-row' },
  { alias: '华船', exerciseId: 'ex-seated-row' },
  { alias: '画船', exerciseId: 'ex-seated-row' },
  { alias: 'seated cable row', exerciseId: 'ex-seated-row' },
  { alias: 'seated row', exerciseId: 'ex-seated-row' },
  { alias: 'cable row', exerciseId: 'ex-seated-row' },
  { alias: 'rows', exerciseId: 'ex-seated-row' },

  // 腿 (+ homophones)
  { alias: '杠铃深蹲', exerciseId: 'ex-squat' },
  { alias: '杠铃身蹲', exerciseId: 'ex-squat' },
  { alias: '颈后深蹲', exerciseId: 'ex-squat' },
  { alias: '自由深蹲', exerciseId: 'ex-squat' },
  { alias: '深蹲', exerciseId: 'ex-squat' },
  { alias: '身蹲', exerciseId: 'ex-squat' },
  { alias: '申蹲', exerciseId: 'ex-squat' },
  { alias: '神蹲', exerciseId: 'ex-squat' },
  { alias: '深顿', exerciseId: 'ex-squat' },
  { alias: 'barbell back squat', exerciseId: 'ex-squat' },
  { alias: 'barbell squat', exerciseId: 'ex-squat' },
  { alias: 'back squats', exerciseId: 'ex-squat' },
  { alias: 'back squat', exerciseId: 'ex-squat' },
  { alias: 'squats', exerciseId: 'ex-squat' },
  { alias: 'squat', exerciseId: 'ex-squat' },

  { alias: '倒蹬腿举', exerciseId: 'ex-leg-press' },
  { alias: '腿举', exerciseId: 'ex-leg-press' },
  { alias: '倒蹬', exerciseId: 'ex-leg-press' },
  { alias: 'leg presses', exerciseId: 'ex-leg-press' },
  { alias: 'leg press', exerciseId: 'ex-leg-press' },

  { alias: '罗马尼亚硬拉', exerciseId: 'ex-rdl' },
  { alias: '罗马尼亚应拉', exerciseId: 'ex-rdl' },
  { alias: '直腿硬拉', exerciseId: 'ex-rdl' },
  { alias: 'romanian deadlifts', exerciseId: 'ex-rdl' },
  { alias: 'romanian deadlift', exerciseId: 'ex-rdl' },
  { alias: 'rdls', exerciseId: 'ex-rdl' },
  { alias: 'rdl', exerciseId: 'ex-rdl' },

  { alias: '坐姿腿屈伸', exerciseId: 'ex-leg-extension' },
  { alias: '腿屈伸', exerciseId: 'ex-leg-extension' },
  { alias: 'leg extensions', exerciseId: 'ex-leg-extension' },
  { alias: 'leg extension', exerciseId: 'ex-leg-extension' },

  { alias: '站姿提踵', exerciseId: 'ex-calf-raise' },
  { alias: '坐姿提踵', exerciseId: 'ex-calf-raise' },
  { alias: '提踵', exerciseId: 'ex-calf-raise' },
  { alias: '提重', exerciseId: 'ex-calf-raise' },
  { alias: '提中', exerciseId: 'ex-calf-raise' },
  { alias: 'calf raises', exerciseId: 'ex-calf-raise' },
  { alias: 'calf raise', exerciseId: 'ex-calf-raise' },

  // 肩 (+ homophones)
  { alias: '坐姿哑铃推举', exerciseId: 'ex-ohp' },
  { alias: '哑铃推举', exerciseId: 'ex-ohp' },
  { alias: '杠铃推举', exerciseId: 'ex-ohp' },
  { alias: '站姿推举', exerciseId: 'ex-ohp' },
  { alias: '肩推', exerciseId: 'ex-ohp' },
  { alias: '肩退', exerciseId: 'ex-ohp' },
  { alias: '推举', exerciseId: 'ex-ohp' },
  { alias: '退举', exerciseId: 'ex-ohp' },
  { alias: '推局', exerciseId: 'ex-ohp' },
  { alias: 'seated dumbbell shoulder press', exerciseId: 'ex-ohp' },
  { alias: 'dumbbell shoulder press', exerciseId: 'ex-ohp' },
  { alias: 'shoulder press', exerciseId: 'ex-ohp' },
  { alias: 'overhead press', exerciseId: 'ex-ohp' },
  { alias: 'military press', exerciseId: 'ex-ohp' },
  { alias: 'ohp', exerciseId: 'ex-ohp' },

  { alias: '哑铃侧平举', exerciseId: 'ex-lateral-raise' },
  { alias: '侧平举', exerciseId: 'ex-lateral-raise' },
  { alias: '测平举', exerciseId: 'ex-lateral-raise' },
  { alias: '策平举', exerciseId: 'ex-lateral-raise' },
  { alias: '册平举', exerciseId: 'ex-lateral-raise' },
  { alias: '侧瓶举', exerciseId: 'ex-lateral-raise' },
  { alias: 'dumbbell lateral raises', exerciseId: 'ex-lateral-raise' },
  { alias: 'lateral raises', exerciseId: 'ex-lateral-raise' },
  { alias: 'lateral raise', exerciseId: 'ex-lateral-raise' },
  { alias: 'side raises', exerciseId: 'ex-lateral-raise' },
  { alias: 'side raise', exerciseId: 'ex-lateral-raise' },

  { alias: '绳索面拉', exerciseId: 'ex-face-pull' },
  { alias: '面拉', exerciseId: 'ex-face-pull' },
  { alias: 'face pulls', exerciseId: 'ex-face-pull' },
  { alias: 'face pull', exerciseId: 'ex-face-pull' },

  // 手臂 (+ homophones)
  { alias: '杠铃二头弯举', exerciseId: 'ex-barbell-curl' },
  { alias: '哑铃二头弯举', exerciseId: 'ex-barbell-curl' },
  { alias: '二头弯举', exerciseId: 'ex-barbell-curl' },
  { alias: '二头万举', exerciseId: 'ex-barbell-curl' },
  { alias: '杠铃弯举', exerciseId: 'ex-barbell-curl' },
  { alias: '弯举', exerciseId: 'ex-barbell-curl' },
  { alias: '万举', exerciseId: 'ex-barbell-curl' },
  { alias: '晚举', exerciseId: 'ex-barbell-curl' },
  { alias: '玩举', exerciseId: 'ex-barbell-curl' },
  { alias: 'barbell bicep curls', exerciseId: 'ex-barbell-curl' },
  { alias: 'barbell curls', exerciseId: 'ex-barbell-curl' },
  { alias: 'barbell curl', exerciseId: 'ex-barbell-curl' },
  { alias: 'bicep curls', exerciseId: 'ex-barbell-curl' },
  { alias: 'bicep curl', exerciseId: 'ex-barbell-curl' },
  { alias: 'curls', exerciseId: 'ex-barbell-curl' },

  { alias: '哑铃锤式弯举', exerciseId: 'ex-hammer-curl' },
  { alias: '锤式弯举', exerciseId: 'ex-hammer-curl' },
  { alias: 'hammer curls', exerciseId: 'ex-hammer-curl' },
  { alias: 'hammer curl', exerciseId: 'ex-hammer-curl' },

  { alias: '绳索三头下压', exerciseId: 'ex-tricep-pushdown' },
  { alias: '三头下压', exerciseId: 'ex-tricep-pushdown' },
  { alias: '三头下呀', exerciseId: 'ex-tricep-pushdown' },
  { alias: '绳索下压', exerciseId: 'ex-tricep-pushdown' },
  { alias: '下压', exerciseId: 'ex-tricep-pushdown' },
  { alias: 'tricep pushdowns', exerciseId: 'ex-tricep-pushdown' },
  { alias: 'tricep pushdown', exerciseId: 'ex-tricep-pushdown' },
  { alias: 'cable pushdown', exerciseId: 'ex-tricep-pushdown' },
  { alias: 'pushdowns', exerciseId: 'ex-tricep-pushdown' },
  { alias: 'pushdown', exerciseId: 'ex-tricep-pushdown' },

  // 核心 (+ homophones)
  { alias: '悬垂举腿', exerciseId: 'ex-hanging-raise' },
  { alias: '玄垂举腿', exerciseId: 'ex-hanging-raise' },
  { alias: '悬锤举腿', exerciseId: 'ex-hanging-raise' },
  { alias: '举腿', exerciseId: 'ex-hanging-raise' },
  { alias: 'hanging leg raises', exerciseId: 'ex-hanging-raise' },
  { alias: 'hanging leg raise', exerciseId: 'ex-hanging-raise' },
  { alias: 'leg raises', exerciseId: 'ex-hanging-raise' },

  { alias: '跪姿绳索卷腹', exerciseId: 'ex-cable-crunch' },
  { alias: '绳索卷腹', exerciseId: 'ex-cable-crunch' },
  { alias: '卷腹', exerciseId: 'ex-cable-crunch' },
  { alias: '卷付', exerciseId: 'ex-cable-crunch' },
  { alias: '卷服', exerciseId: 'ex-cable-crunch' },
  { alias: 'cable crunches', exerciseId: 'ex-cable-crunch' },
  { alias: 'cable crunch', exerciseId: 'ex-cable-crunch' },
  { alias: 'crunches', exerciseId: 'ex-cable-crunch' },
];

// --- Helper: Convert Chinese Spoken Numbers to Arabic Digits ---
const CN_DIGIT: Record<string, number> = {
  零: 0,
  〇: 0,
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
};

function chineseTokenToNumber(token: string): number | null {
  if (!token) return null;
  if (token.includes('点')) {
    const [intPart, decPart] = token.split('点');
    const intVal = intPart ? chineseTokenToNumber(intPart) : 0;
    if (intVal === null || !decPart) return null;
    let decStr = '';
    for (const ch of decPart) {
      if (ch in CN_DIGIT) decStr += String(CN_DIGIT[ch]);
      else return null;
    }
    return parseFloat(`${intVal}.${decStr}`);
  }

  let total = 0;
  let current = 0;
  let hasUnit = false;
  for (const ch of token) {
    if (ch in CN_DIGIT) {
      current = CN_DIGIT[ch];
    } else if (ch === '十') {
      hasUnit = true;
      total += (current === 0 ? 1 : current) * 10;
      current = 0;
    } else if (ch === '百') {
      hasUnit = true;
      total += (current === 0 ? 1 : current) * 100;
      current = 0;
    } else {
      return null;
    }
  }
  if (!hasUnit && token.length > 1) {
    // e.g. "一二" shouldn't convert blindly unless digits
    let joined = '';
    for (const ch of token) {
      if (ch in CN_DIGIT) joined += String(CN_DIGIT[ch]);
      else return null;
    }
    return parseInt(joined, 10);
  }
  return total + current;
}

function normalizeSpokenNumbers(text: string): string {
  // Fix common Chinese speech-recognition typos for fitness units first
  let out = text
    .replace(/功斤|公金|公进/g, '公斤')
    .replace(/(\d+|[零一二两三四五六七八九十百]+)\s*[绑帮](?![助忙])/g, '$1磅');

  // English basic spoken numbers before units/sets/reps/days
  const enWords: Record<string, string> = {
    one: '1',
    two: '2',
    three: '3',
    four: '4',
    five: '5',
    six: '6',
    seven: '7',
    eight: '8',
    nine: '9',
    ten: '10',
    eleven: '11',
    twelve: '12',
    fifteen: '15',
    twenty: '20',
  };
  out = out.replace(
    /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty)\b(?=\s*(?:sets?|reps?|times?|x|×|days?|hours?|mins?|minutes?|kg|lbs?|pounds?))/gi,
    (m) => enWords[m.toLowerCase()] ?? m
  );

  // Chinese spoken numbers followed by units (公斤/千克/斤/磅/kg/组/次/个/下/分钟/小时/厘米/cm/天/乘)
  out = out.replace(
    /([零〇一二两三四五六七八九十百]+(?:点[零〇一二三四五六七八九]+)?)(?=\s*(?:公斤|千克|kg|斤|磅|lbs?|组|次|个|下|分|分钟|小时|厘米|cm|天前|乘|×|x|%))/gi,
    (match) => {
      const val = chineseTokenToNumber(match);
      return val !== null ? String(val) : match;
    }
  );

  // Also convert Chinese number right after 乘 / 每组 (e.g., "5乘5" or "四乘八" or "每组十次")
  out = out.replace(/(乘|每组)\s*([零〇一二两三四五六七八九十百]+)/g, (_, prefix, numStr) => {
    const val = chineseTokenToNumber(numStr);
    return val !== null ? `${prefix}${val}` : `${prefix}${numStr}`;
  });

  // Handle "半小时" -> "30分钟"
  out = out.replace(/半(?:个)?小时/g, '30分钟');
  return out;
}

function toDateISO(d: Date): string {
  return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`;
}

function formatDateLabel(d: Date, now: Date): string {
  const startNow = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startTarget = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round((startNow.getTime() - startTarget.getTime()) / (24 * 60 * 60 * 1000));
  if (diffDays === 0) return '今天';
  if (diffDays === 1) return '昨天';
  if (diffDays === 2) return '前天';
  if (diffDays > 2 && diffDays <= 7) return `${diffDays}天前 · ${d.getMonth() + 1}月${d.getDate()}日`;
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

function extractDateAndDuration(
  rawInput: string,
  now: Date
): { date: Date; durationMinutes?: number; cleanedText: string } {
  let text = rawInput;
  const target = new Date(now);
  let dateFound = false;

  const setDaysAgo = (n: number) => {
    target.setDate(now.getDate() - n);
    dateFound = true;
  };

  // 1. Explicit Chinese date: (2026年)?12月20号/日
  const cnExplicit = text.match(/(?:(\d{4})年)?(\d{1,2})月(\d{1,2})[日号]?/);
  if (cnExplicit) {
    const y = cnExplicit[1] ? parseInt(cnExplicit[1], 10) : now.getFullYear();
    const m = parseInt(cnExplicit[2], 10) - 1;
    const day = parseInt(cnExplicit[3], 10);
    if (m >= 0 && m <= 11 && day >= 1 && day <= 31) {
      target.setFullYear(y, m, day);
      if (!cnExplicit[1] && target.getTime() - now.getTime() > 7 * 86400000) {
        target.setFullYear(y - 1);
      }
      dateFound = true;
      text = text.replace(cnExplicit[0], ' ');
    }
  }

  // 2. Explicit English date: Dec 20 / December 20th
  if (!dateFound) {
    const months: Record<string, number> = {
      jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
      jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11,
    };
    const enExplicit = text.match(
      /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/i
    );
    if (enExplicit) {
      const m = months[enExplicit[1].toLowerCase()];
      const day = parseInt(enExplicit[2], 10);
      if (m !== undefined && day >= 1 && day <= 31) {
        target.setFullYear(now.getFullYear(), m, day);
        if (target.getTime() - now.getTime() > 7 * 86400000) {
          target.setFullYear(now.getFullYear() - 1);
        }
        dateFound = true;
        text = text.replace(enExplicit[0], ' ');
      }
    }
  }

  // 3. Relative Chinese / English phrases
  if (!dateFound) {
    const cnDaysAgo = text.match(/(\d+)\s*天前/);
    const enDaysAgo = text.match(/\b(\d+)\s*days?\s*ago\b/i);
    if (/大前天/.test(text)) {
      setDaysAgo(3);
      text = text.replace(/大前天/g, ' ');
    } else if (/前天|day\s+before\s+yesterday/i.test(text)) {
      setDaysAgo(2);
      text = text.replace(/前天|day\s+before\s+yesterday/gi, ' ');
    } else if (/昨天|昨日|\byesterday\b/i.test(text)) {
      setDaysAgo(1);
      text = text.replace(/昨天|昨日|\byesterday\b/gi, ' ');
    } else if (cnDaysAgo) {
      setDaysAgo(parseInt(cnDaysAgo[1], 10));
      text = text.replace(cnDaysAgo[0], ' ');
    } else if (enDaysAgo) {
      setDaysAgo(parseInt(enDaysAgo[1], 10));
      text = text.replace(enDaysAgo[0], ' ');
    } else {
      // Weekday parsing (CN: 上周五 / 本周一 / 周三; EN: last friday / on monday)
      const cnWd = text.match(/(上周|本周|这周|星期|周)([一二三四五六日天])/);
      const enWd = text.match(
        /\b(last\s+|this\s+|on\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i
      );
      if (cnWd) {
        const wdMap: Record<string, number> = { 日: 0, 天: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 };
        const want = wdMap[cnWd[2]];
        const cur = now.getDay();
        let diff = (cur - want + 7) % 7;
        if (cnWd[1] === '上周') {
          diff = diff === 0 ? 7 : diff + (cur < want ? 0 : 7);
          if (diff > 13) diff -= 7;
        }
        setDaysAgo(diff);
        text = text.replace(cnWd[0], ' ');
      } else if (enWd) {
        const wdMap: Record<string, number> = {
          sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6,
        };
        const want = wdMap[enWd[2].toLowerCase()];
        const cur = now.getDay();
        let diff = (cur - want + 7) % 7;
        if (enWd[1]?.trim().toLowerCase() === 'last' && diff === 0) diff = 7;
        setDaysAgo(diff);
        text = text.replace(enWd[0], ' ');
      }
    }
  }

  // Strip "今天" / "today" / "刚刚"
  text = text.replace(/今天|今日|刚刚|刚才|\btoday\b|\bjust now\b/gi, ' ');

  // 4. Extract Duration
  let durationMinutes: number | undefined;
  const cnHourMin = text.match(/(?:练了|用了|时长)?\s*(\d+(?:\.\d+)?)\s*(?:个)?小时(?:\s*(\d+)\s*分(?:钟)?)?/);
  const enHourMin = text.match(/\b(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)(?:\s*(\d+)\s*(?:mins?|minutes?))?\b/i);
  const cnMin = text.match(/(?:练了|用了|时长)?\s*(\d+)\s*分钟/);
  const enMin = text.match(/\b(\d+)\s*(?:mins?|minutes?)\b/i);

  if (cnHourMin) {
    durationMinutes = Math.round(parseFloat(cnHourMin[1]) * 60 + (cnHourMin[2] ? parseInt(cnHourMin[2], 10) : 0));
    text = text.replace(cnHourMin[0], ' ');
  } else if (enHourMin) {
    durationMinutes = Math.round(parseFloat(enHourMin[1]) * 60 + (enHourMin[2] ? parseInt(enHourMin[2], 10) : 0));
    text = text.replace(enHourMin[0], ' ');
  } else if (cnMin) {
    durationMinutes = parseInt(cnMin[1], 10);
    text = text.replace(cnMin[0], ' ');
  } else if (enMin) {
    durationMinutes = parseInt(enMin[1], 10);
    text = text.replace(enMin[0], ' ');
  }

  return { date: target, durationMinutes, cleanedText: text };
}

function toKg(value: number, unit?: string): { kg: number; source: 'kg' | 'lbs' } {
  const u = (unit || '').toLowerCase();
  if (u === 'lbs' || u === 'lb' || u === 'pounds' || u === 'pound' || u === '磅') {
    return { kg: Math.round(value * 0.453592 * 2) / 2, source: 'lbs' };
  }
  if (u === '斤') {
    return { kg: Math.round((value / 2) * 10) / 10, source: 'kg' };
  }
  return { kg: Math.round(value * 10) / 10, source: 'kg' };
}

function extractBodyMetrics(input: string): {
  metric: ParsedBodyMetricDraft | null;
  vo2Max?: number;
  cleanedText: string;
} {
  let text = input;
  const metric: ParsedBodyMetricDraft = {};
  let vo2Max: number | undefined;

  const vo2Re =
    /(?:vo2\s*max|v\s*o\s*2\s*max|最大摄氧量|摄氧量|心肺适能|cardio\s*fitness)\s*(?:是|为|到了|:|=)?\s*(\d+(?:\.\d+)?)/i;
  const vo2Match = text.match(vo2Re);
  if (vo2Match) {
    const val = parseFloat(vo2Match[1]);
    if (!Number.isNaN(val) && val >= 15 && val <= 95) {
      vo2Max = Math.round(val * 10) / 10;
      text = text.replace(vo2Match[0], ' , ');
    }
  }

  const weightRe =
    /(?:体重|称重|body\s*weight|weight|bw)\s*(?:是|为|到了|降到|涨到|:|=)?\s*(\d+(?:\.\d+)?)\s*(kg|公斤|千克|斤|lbs?|pounds?|磅)?/i;
  const wMatch = text.match(weightRe);
  if (wMatch) {
    const val = parseFloat(wMatch[1]);
    if (!Number.isNaN(val) && val > 20 && val < 400) {
      metric.weightKg = toKg(val, wMatch[2]).kg;
      text = text.replace(wMatch[0], ' , ');
    }
  }

  const bfRe = /(?:体脂率|体脂|body\s*fat|bf)\s*(?:是|为|:|=)?\s*(\d+(?:\.\d+)?)\s*%?/i;
  const bfMatch = text.match(bfRe);
  if (bfMatch) {
    const val = parseFloat(bfMatch[1]);
    if (!Number.isNaN(val) && val >= 3 && val <= 60) {
      metric.bodyFatPct = Math.round(val * 10) / 10;
      text = text.replace(bfMatch[0], ' , ');
    }
  }

  const measureSpecs: { key: keyof ParsedBodyMetricDraft; re: RegExp }[] = [
    { key: 'chestCm', re: /(?:胸围|chest)\s*(?:是|为|:|=)?\s*(\d+(?:\.\d+)?)\s*(?:cm|厘米)?/i },
    { key: 'waistCm', re: /(?:腰围|waist)\s*(?:是|为|:|=)?\s*(\d+(?:\.\d+)?)\s*(?:cm|厘米)?/i },
    { key: 'armCm', re: /(?:臂围|手臂围|arm)\s*(?:是|为|:|=)?\s*(\d+(?:\.\d+)?)\s*(?:cm|厘米)?/i },
    { key: 'thighCm', re: /(?:腿围|大腿围|thigh)\s*(?:是|为|:|=)?\s*(\d+(?:\.\d+)?)\s*(?:cm|厘米)?/i },
  ];

  for (const spec of measureSpecs) {
    const m = text.match(spec.re);
    if (m) {
      const val = parseFloat(m[1]);
      if (!Number.isNaN(val) && val >= 15 && val <= 200) {
        metric[spec.key] = Math.round(val * 10) / 10;
        text = text.replace(m[0], ' , ');
      }
    }
  }

  const hasAny = Object.values(metric).some((v) => typeof v === 'number');
  return { metric: hasAny ? metric : null, vo2Max, cleanedText: text };
}

export function inferMuscleGroup(name: string): MuscleGroup {
  const n = name.toLowerCase();
  if (/胸|卧推|夹胸|飞鸟|俯卧撑|bench|chest|pec|fly|push[\s-]?up/.test(n)) return '胸';
  if (/背|硬拉|引体|下拉|划船|deadlift|row|pull[\s-]?up|chin[\s-]?up|lat|back/.test(n)) return '背';
  if (/腿|蹲|腿举|倒蹬|提踵|臀|弓步|squat|leg|lunge|calf|rdl|glute|hip\s*thrust/.test(n)) return '腿';
  if (/肩|推举|平举|面拉|三角肌|shoulder|ohp|overhead|delt|lateral|face\s*pull/.test(n)) return '肩';
  if (/臂|弯举|二头|三头|下压|臂屈伸|curl|tricep|bicep|pushdown|dip|arm/.test(n)) return '手臂';
  if (/腹|核心|卷腹|举腿|平板支撑|ab|core|crunch|plank|sit[\s-]?up/.test(n)) return '核心';
  return '其他';
}

function parseSetsFromSegment(segment: string, isBodyweightDefault: boolean): ParsedSetDraft[] {
  const sets: ParsedSetDraft[] = [];

  // Pattern A: Progressive multi-set in same exercise, e.g. "60kg 10次 70kg 8次 80kg 6次"
  const progressiveRe =
    /(\d+(?:\.\d+)?)\s*(kg|公斤|千克|斤|lbs?|pounds?|磅)\s*(?:做了|×|x|\*|乘)?\s*(\d+)\s*(?:次|个|下|reps?)(?!\s*(?:每组|一组))/gi;
  const progressiveMatches = Array.from(segment.matchAll(progressiveRe));

  // Only treat as progressive individual sets if there are 2+ matches AND no explicit "N组 / N sets"
  const hasExplicitSetCount = /(\d+)\s*(?:组|sets?)|(\d+)\s*[x×\*乘]\s*(\d+)/i.test(segment);
  if (progressiveMatches.length >= 2 && !hasExplicitSetCount) {
    for (const m of progressiveMatches) {
      const conv = toKg(parseFloat(m[1]), m[2]);
      const reps = parseInt(m[3], 10);
      if (reps > 0 && reps <= 100) {
        sets.push({ weightKg: conv.kg, reps, unitSource: conv.source });
      }
    }
    return sets;
  }

  // Pattern B: Weight + Sets x Reps (or Sets + Weight + Reps)
  let weightKg = 0;
  let unitSource: 'kg' | 'lbs' | 'bw' = isBodyweightDefault ? 'bw' : 'kg';
  let restOfSeg = segment;

  const weightMatch = restOfSeg.match(/(\d+(?:\.\d+)?)\s*(kg|公斤|千克|斤|lbs?|pounds?|磅)/i);
  if (weightMatch) {
    const conv = toKg(parseFloat(weightMatch[1]), weightMatch[2]);
    weightKg = conv.kg;
    unitSource = conv.source;
    restOfSeg = restOfSeg.replace(weightMatch[0], ' ');
  }

  let setCount = 0;
  let reps = 0;

  // Match "4x8" / "5*5" / "4×10" / "5乘5"
  const xMatch = restOfSeg.match(/(\d+)\s*[x×\*乘]\s*(\d+)/i);
  // Match "4 sets of 8" / "4 sets 8 reps" / "4组 每组8次" / "4组8次" / "4组10个"
  const cnSetRepMatch = restOfSeg.match(
    /(\d+)\s*(?:组|sets?)\s*(?:of|每组|各|做了)?\s*(\d+)\s*(?:次|个|下|reps?)?/i
  );
  // Match separate "4组" / "4 sets" and "8次" / "8 reps"
  const setOnlyMatch = restOfSeg.match(/(\d+)\s*(?:组|sets?)/i);
  const repOnlyMatch = restOfSeg.match(/(?:每组|做了|各)?\s*(\d+)\s*(?:次|个|下|reps?)/i);

  if (xMatch) {
    setCount = parseInt(xMatch[1], 10);
    reps = parseInt(xMatch[2], 10);
  } else if (cnSetRepMatch) {
    setCount = parseInt(cnSetRepMatch[1], 10);
    reps = parseInt(cnSetRepMatch[2], 10);
  } else {
    if (setOnlyMatch) setCount = parseInt(setOnlyMatch[1], 10);
    if (repOnlyMatch) reps = parseInt(repOnlyMatch[1], 10);
  }

  // Fallback: if still no weight found, look for bare numbers like "卧推 80 4组 8次"
  if (weightKg === 0 && !isBodyweightDefault) {
    let cleanedForBare = restOfSeg
      .replace(/(\d+)\s*[x×\*乘]\s*(\d+)/gi, ' ')
      .replace(/(\d+)\s*(?:组|sets?|次|个|下|reps?)/gi, ' ');
    const bareNum = cleanedForBare.match(/\b(\d+(?:\.\d+)?)\b/);
    if (bareNum) {
      const n = parseFloat(bareNum[1]);
      if (n >= 2 && n <= 400) {
        weightKg = n;
        unitSource = 'kg';
      }
    }
  }

  // Sensible defaults when user spoke partial info (easily editable in preview!)
  if (setCount <= 0 && (weightKg > 0 || reps > 0)) {
    setCount = reps > 0 && !setOnlyMatch ? 1 : 3;
  }
  if (reps <= 0 && setCount > 0) {
    reps = 10;
  }

  setCount = Math.min(Math.max(setCount, 1), 12);
  reps = Math.min(Math.max(reps, 1), 100);

  for (let i = 0; i < setCount; i++) {
    sets.push({ weightKg, reps, unitSource });
  }
  return sets;
}

function buildSmartTitle(exercises: ParsedExerciseDraft[], dateLabel: string): string {
  if (exercises.length === 0) return `${dateLabel} 力量训练`;
  const groups = Array.from(new Set(exercises.map((e) => e.muscleGroup).filter((g) => g !== '其他')));
  if (groups.length === 1) {
    return groups[0].length === 1 ? `${groups[0]}部力量训练` : `${groups[0]}力量训练`;
  }
  if (groups.length === 2) {
    return groups[0].length === 1 && groups[1].length === 1
      ? `${groups[0]}${groups[1]}分化训练`
      : `${groups[0]}与${groups[1]}训练`;
  }
  if (groups.length >= 3) {
    return '综合力量训练';
  }
  return `${exercises[0].exerciseName}等训练`;
}

export function parseVoiceWorkoutText(
  rawText: string,
  library: ExerciseDefinition[],
  now = new Date()
): ParsedVoiceWorkoutResult {
  const trimmed = rawText.trim();
  const dateISO = toDateISO(now);
  if (!trimmed) {
    return {
      rawText: '',
      dateISO,
      dateLabel: '今天',
      startedAtISO: now.toISOString(),
      title: '力量训练',
      exercises: [],
      bodyMetric: null,
    };
  }

  // Step 1: Extract dates BEFORE normalizing Chinese numbers (protects "周一/周五/两天前" etc.)
  // First normalize numbers right before "天前" / "days ago" so "两天前" / "two days ago" parse cleanly
  const enDayWords: Record<string, string> = {
    one: '1', two: '2', three: '3', four: '4', five: '5',
    six: '6', seven: '7', eight: '8', nine: '9', ten: '10',
  };
  const preDateNorm = trimmed
    .replace(/([一二两三四五六七八九十]+)(?=天前)/g, (m) => {
      const v = chineseTokenToNumber(m);
      return v !== null ? String(v) : m;
    })
    .replace(
      /\b(one|two|three|four|five|six|seven|eight|nine|ten)\b(?=\s*days?\s*ago\b)/gi,
      (m) => enDayWords[m.toLowerCase()] ?? m
    );
  const { date, durationMinutes, cleanedText: afterDate } = extractDateAndDuration(preDateNorm, now);

  // Step 2: Normalize remaining spoken Chinese & English numbers
  const normalized = normalizeSpokenNumbers(afterDate);

  // Step 3: Extract body metrics & VO2max if mentioned
  const { metric: bodyMetric, vo2Max, cleanedText: workoutText } = extractBodyMetrics(normalized);

  // Step 4: Build combined lookup list (user's custom exercises + bilingual alias dictionary)
  const libById = new Map(library.map((ex) => [ex.id, ex]));
  const lookupItems: { alias: string; exercise: ExerciseDefinition }[] = [];

  for (const ex of library) {
    lookupItems.push({ alias: ex.name, exercise: ex });
  }
  for (const a of BILINGUAL_ALIASES) {
    const ex = libById.get(a.exerciseId);
    if (ex) {
      lookupItems.push({ alias: a.alias, exercise: ex });
    }
  }
  // Longest alias first so "上斜哑铃卧推" matches before "卧推", "romanian deadlift" before "deadlift"
  lookupItems.sort((a, b) => b.alias.length - a.alias.length);

  // Find non-overlapping matches across workoutText
  interface FoundMatch {
    start: number;
    end: number;
    exercise: ExerciseDefinition;
  }
  const lower = workoutText.toLowerCase();
  const matches: FoundMatch[] = [];

  const isOccupied = (s: number, e: number) =>
    matches.some((m) => Math.max(m.start, s) < Math.min(m.end, e));

  for (const item of lookupItems) {
    const needle = item.alias.toLowerCase();
    const isAscii = /^[a-z0-9\s-]+$/.test(needle);
    let searchFrom = 0;
    while (searchFrom < lower.length) {
      const idx = lower.indexOf(needle, searchFrom);
      if (idx === -1) break;
      const end = idx + needle.length;
      let validBoundary = true;
      if (isAscii) {
        const before = idx > 0 ? lower[idx - 1] : ' ';
        const after = end < lower.length ? lower[end] : ' ';
        if (/[a-z0-9]/.test(before) || /[a-z0-9]/.test(after)) {
          validBoundary = false;
        }
      }
      if (validBoundary && !isOccupied(idx, end)) {
        matches.push({ start: idx, end, exercise: item.exercise });
      }
      searchFrom = idx + needle.length;
    }
  }

  matches.sort((a, b) => a.start - b.start);

  const parsedExercises: ParsedExerciseDraft[] = [];

  if (matches.length > 0) {
    for (let i = 0; i < matches.length; i++) {
      const cur = matches[i];
      const segEnd = i + 1 < matches.length ? matches[i + 1].start : workoutText.length;
      const trailingSegment = workoutText.slice(cur.end, segEnd);
      const isBW =
        cur.exercise.id === 'ex-pullup' ||
        cur.exercise.id === 'ex-dips' ||
        cur.exercise.id === 'ex-hanging-raise';
      const sets = parseSetsFromSegment(trailingSegment, isBW);

      parsedExercises.push({
        id: `pv_${i}_${cur.exercise.id}`,
        exerciseId: cur.exercise.id,
        exerciseName: cur.exercise.name,
        muscleGroup: cur.exercise.muscleGroup,
        isNewExercise: false,
        restSeconds: cur.exercise.defaultRestSeconds || 90,
        sets,
      });
    }
  } else {
    // Fallback for unknown / custom exercises: split by Chinese/English clause separators
    const clauses = workoutText
      .split(/[，,。；;\n]+|\s+(?:and|then|plus)\s+|还有|然后|接着|以及|加上/i)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2 && /\d/.test(s));

    for (let i = 0; i < clauses.length; i++) {
      const clause = clauses[i];
      const firstNumIdx = clause.search(/\d/);
      if (firstNumIdx <= 0) continue;
      const rawName = clause
        .slice(0, firstNumIdx)
        .replace(
          /^(?:我|刚|刚才|今天|昨天|练了|做了|拉了|推了|蹲了|举了|加了|i\s+|did\s+|finished\s+|trained\s+|worked\s+on\s+|some\s+|the\s+)+/gi,
          ''
        )
        .replace(/[\s:：\-]+$/g, '')
        .trim();
      if (rawName.length < 2 || rawName.length > 36) continue;

      const restPart = clause.slice(firstNumIdx);
      const sets = parseSetsFromSegment(restPart, false);
      if (sets.length > 0) {
        parsedExercises.push({
          id: `pv_custom_${i}`,
          exerciseName: rawName,
          muscleGroup: inferMuscleGroup(rawName),
          isNewExercise: true,
          restSeconds: 90,
          sets,
        });
      }
    }
  }

  const resolvedDateISO = toDateISO(date);
  const dateLabel = formatDateLabel(date, now);

  return {
    rawText: trimmed,
    dateISO: resolvedDateISO,
    dateLabel,
    startedAtISO: date.toISOString(),
    title: buildSmartTitle(parsedExercises, dateLabel),
    durationMinutes,
    exercises: parsedExercises,
    bodyMetric,
    vo2Max,
  };
}
