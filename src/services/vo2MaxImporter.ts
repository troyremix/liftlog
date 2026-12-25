import { colors } from '../theme/appleTheme';

export interface ImportedVO2Sample {
  dateISO: string;
  value: number;
}

const MONTH_MAP: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

function pad2(n: number): string {
  return `${n}`.padStart(2, '0');
}

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function parseFlexibleDate(raw: string, fallbackNow: Date): string | null {
  const s = raw.trim();
  if (!s) return null;

  // YYYY-MM-DD or YYYY/MM/DD (including ISO timestamps like 2026-12-20T08:30:00+08:00)
  const isoMatch = s.match(/(\d{4})[-/年](\d{1,2})[-/月](\d{1,2})/);
  if (isoMatch) {
    const y = parseInt(isoMatch[1], 10);
    const m = parseInt(isoMatch[2], 10);
    const d = parseInt(isoMatch[3], 10);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }

  // English shortcut dates: "Dec 20, 2026" or "20 Dec 2026"
  const en1 = s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?/i);
  if (en1) {
    const m = MONTH_MAP[en1[1].toLowerCase()];
    const d = parseInt(en1[2], 10);
    const y = en1[3] ? parseInt(en1[3], 10) : fallbackNow.getFullYear();
    if (m && d >= 1 && d <= 31) return `${y}-${pad2(m)}-${pad2(d)}`;
  }

  const en2 = s.match(/(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?(?:,?\s*(\d{4}))?/i);
  if (en2) {
    const d = parseInt(en2[1], 10);
    const m = MONTH_MAP[en2[2].toLowerCase()];
    const y = en2[3] ? parseInt(en2[3], 10) : fallbackNow.getFullYear();
    if (m && d >= 1 && d <= 31) return `${y}-${pad2(m)}-${pad2(d)}`;
  }

  // MM/DD/YYYY (US Apple Shortcuts short date format)
  const usMatch = s.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/);
  if (usMatch) {
    const m = parseInt(usMatch[1], 10);
    const d = parseInt(usMatch[2], 10);
    let y = parseInt(usMatch[3], 10);
    if (y < 100) y += 2000;
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${pad2(m)}-${pad2(d)}`;
    }
  }

  return null;
}

function isValidVO2(v: number): boolean {
  return !Number.isNaN(v) && v >= 15 && v <= 95;
}

/**
 * Parses VO2max samples copied from Apple Health via iOS Shortcuts, CSV, JSON,
 * Apple Health XML records, or single numbers.
 */
export function parseAppleHealthVO2Text(rawInput: string, now = new Date()): ImportedVO2Sample[] {
  const trimmed = rawInput.trim();
  if (!trimmed) return [];

  const byDate = new Map<string, number>();

  // 1. Apple Health XML export snippet: <Record type="HKQuantityTypeIdentifierVO2Max" ... startDate="..." value="46.8"/>
  if (trimmed.includes('HKQuantityTypeIdentifierVO2Max')) {
    const recordRe = /<Record[^>]*HKQuantityTypeIdentifierVO2Max[^>]*>/gi;
    const matches = trimmed.match(recordRe) || [];
    for (const tag of matches) {
      const dateAttr = tag.match(/startDate="([^"]+)"/i)?.[1] || '';
      const valAttr = tag.match(/value="([0-9.]+)"/i)?.[1] || '';
      const dateISO = parseFlexibleDate(dateAttr, now);
      const val = parseFloat(valAttr);
      if (dateISO && isValidVO2(val)) {
        byDate.set(dateISO, Math.round(val * 10) / 10);
      }
    }
  }

  // 2. JSON array or object
  if (byDate.size === 0 && (trimmed.startsWith('[') || trimmed.startsWith('{'))) {
    try {
      const parsed = JSON.parse(trimmed);
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        const dRaw = String(item.dateISO || item.date || item.startDate || '');
        const vRaw = Number(item.value ?? item.vo2max ?? item.vo2Max);
        const dateISO = parseFlexibleDate(dRaw, now) || toISODate(now);
        if (isValidVO2(vRaw)) {
          byDate.set(dateISO, Math.round(vRaw * 10) / 10);
        }
      }
    } catch {
      // fall through to line parser
    }
  }

  // 3. Line-by-line (iOS Shortcuts standard output, CSV, TSV, or bare number)
  if (byDate.size === 0) {
    const lines = trimmed
      .split(/\r?\n|;/)
      .map((l) => l.trim())
      .filter(Boolean);

    for (const line of lines) {
      const dateISO = parseFlexibleDate(line, now);
      // Remove matched date string so date numbers don't get confused with VO2max value
      const withoutDate = line
        .replace(/\d{4}[-/年]\d{1,2}[-/月]\d{1,2}[日号]?(?:[T\s]\d{1,2}:\d{2}(?::\d{2})?(?:[+-]\d{2}:?\d{2}|Z)?)?/g, ' ')
        .replace(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s*\d{4})?(?:\s+at\s+\d{1,2}:\d{2}\s*(?:AM|PM)?)?/gi, ' ')
        .replace(/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g, ' ')
        .replace(/\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM)?/gi, ' ');

      const numMatches = withoutDate.match(/\d+(?:\.\d+)?/g) || [];
      for (let i = numMatches.length - 1; i >= 0; i--) {
        const val = parseFloat(numMatches[i]);
        if (isValidVO2(val)) {
          byDate.set(dateISO || toISODate(now), Math.round(val * 10) / 10);
          break;
        }
      }
    }
  }

  return Array.from(byDate.entries())
    .map(([dateISO, value]) => ({ dateISO, value }))
    .sort((a, b) => a.dateISO.localeCompare(b.dateISO));
}

export function getCardioFitnessLevel(vo2: number): {
  label: string;
  color: string;
  softBg: string;
} {
  if (vo2 >= 50) {
    return { label: '高 · 优秀', color: colors.green, softBg: colors.greenSoft };
  }
  if (vo2 >= 42) {
    return { label: '高于平均', color: '#FF2D55', softBg: '#FFEBF0' };
  }
  if (vo2 >= 35) {
    return { label: '平均水平', color: colors.orange, softBg: colors.orangeSoft };
  }
  return { label: '待提升', color: colors.secondaryLabel, softBg: colors.fill };
}
