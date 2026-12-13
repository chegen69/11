const DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200C\u200D\s]/g;
const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function normalizePersian(input: string): string {
  if (!input) return '';
  const cleaned = input.replace(DIACRITICS_REGEX, '');
  let out = '';
  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    switch (ch) {
      case '\u0643':
        out += '\u06A9';
        break;
      case '\u064A':
      case '\u0649':
      case '\u0626':
      case '\u06CC':
      case '\u06D0':
        out += '\u06CC';
        break;
      case '\u0622':
      case '\u0623':
      case '\u0625':
      case '\u0671':
        out += '\u0627';
        break;
      case '\u0624':
        out += '\u0648';
        break;
      case '\u0629':
      case '\u06C0':
      case '\u06BE':
        out += '\u0647';
        break;
      default:
        out += ch;
    }
  }
  return out;
}

export function normalizePersianDisplay(input: string): string {
  if (!input) return '';
  const cleaned = input.replace(DIACRITICS_REGEX, '');
  let out = '';
  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    switch (ch) {
      case '\u0643':
        out += '\u06A9';
        break;
      case '\u064A':
      case '\u0649':
      case '\u06CC':
      case '\u06D0':
        out += '\u06CC';
        break;
      case '\u0623':
      case '\u0625':
      case '\u0671':
        out += '\u0627';
        break;
      case '\u0629':
      case '\u06C0':
      case '\u06BE':
        out += '\u0647';
        break;
      default:
        out += ch;
    }
  }
  return out;
}

export function splitPersianLetters(word: string): string[] {
  return Array.from(normalizePersianDisplay(word));
}

export function toPersianDigits(value: number | string): string {
  const str = String(value);
  let out = '';
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code >= 48 && code <= 57) {
      out += PERSIAN_DIGITS[code - 48];
    } else {
      out += str[i];
    }
  }
  return out;
}

export function canFormWord(word: string, availableLetters: string[]): boolean {
  const normWord = normalizePersian(word);
  if (normWord.length < 2) return false;

  const pool = new Map<string, number>();
  for (const letter of availableLetters) {
    const normLetter = normalizePersian(letter);
    for (const ch of normLetter) {
      pool.set(ch, (pool.get(ch) ?? 0) + 1);
    }
  }

  for (const ch of normWord) {
    const count = pool.get(ch) ?? 0;
    if (count <= 0) return false;
    pool.set(ch, count - 1);
  }
  return true;
}
