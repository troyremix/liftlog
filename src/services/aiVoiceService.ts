import { File } from 'expo-file-system';
import { ExerciseDefinition, MuscleGroup, ReminderSettings } from '../types/models';
import {
  inferMuscleGroup,
  ParsedBodyMetricDraft,
  ParsedExerciseDraft,
  ParsedVoiceWorkoutResult,
  parseVoiceWorkoutText,
} from './voiceWorkoutParser';

export interface AIVoiceProcessOutput {
  transcript: string;
  parsed: ParsedVoiceWorkoutResult;
  engineLabel: string;
}

const VALID_GROUPS: MuscleGroup[] = ['胸', '背', '腿', '肩', '手臂', '核心', '其他'];

const WHISPER_GYM_PROMPT =
  '健身力量训练记录：卧推、平板杠铃卧推、上斜哑铃卧推、龙门架夹胸、双杠臂屈伸、深蹲、杠铃深蹲、倒蹬腿举、硬拉、罗马尼亚硬拉、引体向上、高位下拉、杠铃划船、坐姿划船、哑铃推举、哑铃侧平举、绳索面拉、二头弯举、锤式弯举、绳索三头下压、悬垂举腿、卷腹、体重、体脂、腰围、胸围、公斤、磅、组、次。Bench press, incline press, squat, deadlift, RDL, pull-ups, lat pulldown, barbell row, overhead press, lateral raise, bicep curl, tricep pushdown, kg, lbs, sets, reps.';

function formatDateLabel(dateISO: string, now: Date): { label: string; startedAtISO: string } {
  const parts = dateISO.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return { label: '今天', startedAtISO: now.toISOString() };
  }
  const dt = new Date(parts[0], parts[1] - 1, parts[2], now.getHours(), now.getMinutes(), 0, 0);
  const startNow = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startTarget = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
  const diffDays = Math.round((startNow.getTime() - startTarget.getTime()) / 86400000);

  let label = `${dt.getMonth() + 1}月${dt.getDate()}日`;
  if (diffDays === 0) label = '今天';
  else if (diffDays === 1) label = '昨天';
  else if (diffDays === 2) label = '前天';
  else if (diffDays > 2 && diffDays <= 7) label = `${diffDays}天前 · ${dt.getMonth() + 1}月${dt.getDate()}日`;

  return { label, startedAtISO: dt.toISOString() };
}

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`;
}

function cleanupTempAudio(uri: string): void {
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // ignore cleanup error
  }
}

export function hasConfiguredVoiceAI(settings: ReminderSettings): boolean {
  if (settings.voiceProvider === 'gemini') {
    return Boolean(settings.geminiApiKey?.trim());
  }
  if (settings.voiceProvider === 'groq' || settings.voiceProvider === 'openai') {
    return Boolean(settings.whisperApiKey?.trim());
  }
  return false;
}

export function getActiveVoiceEngineTitle(settings: ReminderSettings): string {
  if (settings.voiceProvider === 'gemini' && settings.geminiApiKey.trim()) {
    return `Gemini 原声直出 (${settings.geminiModel || 'gemini-2.5-flash'})`;
  }
  if (settings.voiceProvider === 'groq' && settings.whisperApiKey.trim()) {
    return 'Groq Whisper 极速语音';
  }
  if (settings.voiceProvider === 'openai' && settings.whisperApiKey.trim()) {
    return 'OpenAI Whisper 语音';
  }
  return '离线同音容错模式';
}

interface GeminiRawSchema {
  transcript?: string;
  dateISO?: string;
  title?: string;
  durationMinutes?: number | null;
  vo2Max?: number | null;
  bodyMetric?: ParsedBodyMetricDraft | null;
  exercises?: {
    exerciseId?: string | null;
    exerciseName: string;
    muscleGroup?: string;
    sets: { weightKg: number; reps: number; fromLbs?: boolean }[];
  }[];
}

async function processWithGeminiAudio(
  audioUri: string,
  settings: ReminderSettings,
  exercises: ExerciseDefinition[],
  now: Date
): Promise<AIVoiceProcessOutput> {
  const apiKey = settings.geminiApiKey.trim();
  const model = (settings.geminiModel || 'gemini-2.5-flash').trim();
  if (!apiKey) {
    throw new Error('请先在「设置 → AI 语音识别引擎」中填入免费的 Gemini API Key。');
  }

  const audioFile = new File(audioUri);
  const base64Audio = await audioFile.base64();
  if (!base64Audio || base64Audio.length < 100) {
    throw new Error('录音内容过短，请按住说话至少 1 秒后再松开。');
  }

  const weekdayCN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][now.getDay()];
  const todayISO = toISODate(now);
  const catalog = exercises
    .map((e) => `${e.id}: ${e.name} [${e.muscleGroup}]`)
    .join('\n');

  const systemPrompt = `你是专业健身记录 App "LiftLog" 的中英双语音频理解助手。
当前本地日期：${todayISO}（${weekdayCN}）。

任务：直接听取用户的中文、英文或中英混说语音，理解用户提到的健身训练动作、重量、组数/次数、日期、训练时长以及顺带提到的体态数据（体重、体脂、围度），并严格返回 JSON。

重要纠错规则：
1. 用户处于健身房力量训练语境，务必把同音词正确理解为健身术语（例如 wò tuī = "卧推/平板杠铃卧推"，不是"我推/我退"；yìng lā = "硬拉"；shēn dūn = "深蹲"；yǐn tǐ = "引体向上"；cè píng jǔ = "侧平举"）。
2. 如果动作匹配下方已有动作库，请填入对应的 exerciseId 和标准名称；如果是动作库里没有的新动作，exerciseId 填 null，给出规范名称并推断 muscleGroup（只能是：胸/背/腿/肩/手臂/核心/其他）。
3. 单位换算：lbs / 磅 乘以 0.453592 四舍五入到 0.5kg（并标 fromLbs: true）；斤 除以 2 转为 kg；徒手自重动作 weightKg 填 0。
4. 多组展开：如"80公斤4组每组8次"或"80kg 4x8"，在 sets 数组中展开为 4 个元素；如"60kg 10次、70kg 8次、80kg 6次"或"前三组8次最后一组6次"，按实际每组分别列出！
5. 日期归类：根据今天 ${todayISO}（${weekdayCN}），准确推算"今天/昨天/前天/上周五/12月20号/yesterday/two days ago"对应的 YYYY-MM-DD。

已有动作库：
${catalog}

必须严格输出如下 JSON 结构（不要包含 Markdown 代码块）：
{
  "transcript": "纠错后的清晰中英文原文",
  "dateISO": "YYYY-MM-DD",
  "title": "简洁中文训练标题，例如 胸肩分化训练",
  "durationMinutes": 45,
  "vo2Max": 47.2,
  "bodyMetric": {
    "weightKg": 71.5,
    "bodyFatPct": 16.8,
    "chestCm": null,
    "waistCm": 79.5,
    "armCm": null,
    "thighCm": null
  },
  "exercises": [
    {
      "exerciseId": "ex-bench-barbell",
      "exerciseName": "平板杠铃卧推",
      "muscleGroup": "胸",
      "sets": [
        { "weightKg": 80, "reps": 8, "fromLbs": false }
      ]
    }
  ]
}
如果未提到体态数据，bodyMetric 设为 null；如果未提到 VO2max/最大摄氧量，vo2Max 设为 null；如果未提到时长，durationMinutes 设为 null。`;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType: 'audio/mp4',
                data: base64Audio,
              },
            },
            { text: systemPrompt },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      throw new Error(`Gemini API 鉴权或请求失败（HTTP ${res.status}），请检查 API Key 是否正确。`);
    }
    if (res.status === 429) {
      throw new Error('Gemini 免费额度当前请求过于频繁（429），请稍等几秒再试。');
    }
    throw new Error(`Gemini 请求失败（HTTP ${res.status}）：${errText.slice(0, 100)}`);
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const rawJsonText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!rawJsonText) {
    throw new Error('Gemini 未返回有效识别结果，请靠近麦克风重说一次。');
  }

  let parsedRaw: GeminiRawSchema;
  try {
    const stripped = rawJsonText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
    parsedRaw = JSON.parse(stripped) as GeminiRawSchema;
  } catch {
    // Graceful fallback: treat response as transcript and run local parser
    const fallback = parseVoiceWorkoutText(rawJsonText, exercises, now);
    return {
      transcript: rawJsonText,
      parsed: fallback,
      engineLabel: `Gemini (${model})`,
    };
  }

  const libById = new Map(exercises.map((e) => [e.id, e]));
  const dateISO = parsedRaw.dateISO && /^\d{4}-\d{2}-\d{2}$/.test(parsedRaw.dateISO)
    ? parsedRaw.dateISO
    : todayISO;
  const { label: dateLabel, startedAtISO } = formatDateLabel(dateISO, now);

  const normalizedExercises: ParsedExerciseDraft[] = (parsedRaw.exercises || [])
    .filter((ex) => ex && ex.exerciseName && Array.isArray(ex.sets) && ex.sets.length > 0)
    .map((ex, idx) => {
      const matched = ex.exerciseId ? libById.get(ex.exerciseId) : undefined;
      const group: MuscleGroup =
        matched?.muscleGroup ||
        (VALID_GROUPS.includes(ex.muscleGroup as MuscleGroup)
          ? (ex.muscleGroup as MuscleGroup)
          : inferMuscleGroup(ex.exerciseName));

      return {
        id: `ai_ex_${idx}_${Date.now()}`,
        exerciseId: matched?.id,
        exerciseName: matched?.name || ex.exerciseName.trim(),
        muscleGroup: group,
        isNewExercise: !matched,
        restSeconds: matched?.defaultRestSeconds || 90,
        sets: ex.sets.map((s) => ({
          weightKg: Math.max(0, Math.round((Number(s.weightKg) || 0) * 10) / 10),
          reps: Math.max(1, Math.round(Number(s.reps) || 1)),
          unitSource: s.fromLbs ? 'lbs' : Number(s.weightKg) === 0 ? 'bw' : 'kg',
        })),
      };
    });

  let cleanBody: ParsedBodyMetricDraft | null = null;
  if (parsedRaw.bodyMetric) {
    const bm: ParsedBodyMetricDraft = {};
    const keys: (keyof ParsedBodyMetricDraft)[] = [
      'weightKg',
      'bodyFatPct',
      'chestCm',
      'waistCm',
      'armCm',
      'thighCm',
    ];
    for (const k of keys) {
      const v = parsedRaw.bodyMetric[k];
      if (typeof v === 'number' && !Number.isNaN(v) && v > 0) {
        bm[k] = Math.round(v * 10) / 10;
      }
    }
    if (Object.keys(bm).length > 0) cleanBody = bm;
  }

  const vo2Val =
    typeof parsedRaw.vo2Max === 'number' && parsedRaw.vo2Max >= 15 && parsedRaw.vo2Max <= 95
      ? Math.round(parsedRaw.vo2Max * 10) / 10
      : undefined;

  const transcript = (parsedRaw.transcript || '').trim();
  const parsed: ParsedVoiceWorkoutResult = {
    rawText: transcript || '语音录入',
    dateISO,
    dateLabel,
    startedAtISO,
    title: parsedRaw.title?.trim() || `${dateLabel} 力量训练`,
    durationMinutes:
      typeof parsedRaw.durationMinutes === 'number' && parsedRaw.durationMinutes > 0
        ? Math.round(parsedRaw.durationMinutes)
        : undefined,
    exercises: normalizedExercises,
    bodyMetric: cleanBody,
    vo2Max: vo2Val,
  };

  return {
    transcript,
    parsed,
    engineLabel: `Gemini 原声直出`,
  };
}

async function processWithWhisperCompatible(
  audioUri: string,
  settings: ReminderSettings,
  exercises: ExerciseDefinition[],
  now: Date
): Promise<AIVoiceProcessOutput> {
  const apiKey = settings.whisperApiKey.trim();
  if (!apiKey) {
    throw new Error('请先在「设置 → AI 语音识别引擎」中填入 Groq 或 OpenAI API Key。');
  }

  const isGroq = settings.voiceProvider === 'groq';
  const baseUrl = (
    settings.whisperBaseUrl?.trim() ||
    (isGroq ? 'https://api.groq.com/openai/v1' : 'https://api.openai.com/v1')
  ).replace(/\/+$/, '');
  const model =
    settings.whisperModel?.trim() ||
    (isGroq ? 'whisper-large-v3-turbo' : 'whisper-1');

  const form = new FormData();
  form.append('file', {
    uri: audioUri,
    name: 'liftlog_voice.m4a',
    type: 'audio/m4a',
  } as unknown as Blob);
  form.append('model', model);
  form.append('prompt', WHISPER_GYM_PROMPT);
  form.append('response_format', 'json');
  form.append('temperature', '0');

  const res = await fetch(`${baseUrl}/audio/transcriptions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    if (res.status === 401 || res.status === 403) {
      throw new Error(`API Key 无效或无权限（HTTP ${res.status}），请检查设置里的密钥。`);
    }
    throw new Error(`Whisper 转写失败（HTTP ${res.status}）：${errText.slice(0, 100)}`);
  }

  const json = (await res.json()) as { text?: string };
  const transcript = (json.text || '').trim();
  if (!transcript) {
    throw new Error('未识别到清晰语音，请靠近麦克风重试。');
  }

  const parsed = parseVoiceWorkoutText(transcript, exercises, now);
  return {
    transcript,
    parsed,
    engineLabel: isGroq ? 'Groq Whisper' : 'OpenAI Whisper',
  };
}

export async function processRecordedAudioWithAI(params: {
  audioUri: string;
  settings: ReminderSettings;
  exercises: ExerciseDefinition[];
  now?: Date;
}): Promise<AIVoiceProcessOutput> {
  const { audioUri, settings, exercises, now = new Date() } = params;
  try {
    if (settings.voiceProvider === 'gemini') {
      return await processWithGeminiAudio(audioUri, settings, exercises, now);
    }
    if (settings.voiceProvider === 'groq' || settings.voiceProvider === 'openai') {
      return await processWithWhisperCompatible(audioUri, settings, exercises, now);
    }
    throw new Error('当前为离线模式，请在设置中配置免费 Gemini 或 Groq Key 以开启 App 内原声直录。');
  } finally {
    cleanupTempAudio(audioUri);
  }
}

export async function testVoiceAIConnection(settings: ReminderSettings): Promise<{ ok: boolean; message: string }> {
  try {
    if (settings.voiceProvider === 'gemini') {
      const key = settings.geminiApiKey.trim();
      const model = (settings.geminiModel || 'gemini-2.5-flash').trim();
      if (!key) return { ok: false, message: '请先填入 Gemini API Key' };
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}?key=${encodeURIComponent(key)}`
      );
      if (res.ok) return { ok: true, message: `连接成功！模型 ${model} 可用于原声直出解析。` };
      return { ok: false, message: `连接失败（HTTP ${res.status}），请检查 Key 或网络代理。` };
    }

    if (settings.voiceProvider === 'groq' || settings.voiceProvider === 'openai') {
      const key = settings.whisperApiKey.trim();
      if (!key) return { ok: false, message: '请先填入 API Key' };
      const baseUrl = (
        settings.whisperBaseUrl?.trim() ||
        (settings.voiceProvider === 'groq'
          ? 'https://api.groq.com/openai/v1'
          : 'https://api.openai.com/v1')
      ).replace(/\/+$/, '');
      const res = await fetch(`${baseUrl}/models`, {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (res.ok) return { ok: true, message: '连接成功！Whisper 语音引擎已就绪。' };
      return { ok: false, message: `连接失败（HTTP ${res.status}），请检查 API Key 和接口地址。` };
    }

    return { ok: true, message: '离线同音容错模式无需联网即可工作。' };
  } catch (e) {
    return { ok: false, message: `网络异常：${e instanceof Error ? e.message : '无法连接服务器'}` };
  }
}
