import { normalizePersian, splitPersianLetters } from './persian';

export type CrosswordMode = 'CROSSWORD' | 'ROWS';
export type WordDirection = 'H' | 'V';

export interface CellMembership {
  answerIndex: number;
  charIndex: number;
  word: string;
}

export interface CrosswordCell {
  row: number;
  col: number;
  displayLetter: string;
  normLetter: string;
  memberships: CellMembership[];
}

export interface PlacedWord {
  word: string;
  answerIndex: number;
  row: number;
  col: number;
  direction: WordDirection;
  length: number;
}

export interface UnplacedWord {
  word: string;
  answerIndex: number;
}

export interface CrosswordLayoutResult {
  mode: CrosswordMode;
  rows: number;
  cols: number;
  cells: CrosswordCell[];
  cellMap: Map<string, CrosswordCell>;
  placedWords: PlacedWord[];
  unplacedWords: UnplacedWord[];
}

interface PreparedWord {
  word: string;
  answerIndex: number;
  letters: string[];
  norms: string[];
}

interface InternalCell {
  row: number;
  col: number;
  displayLetter: string;
  normLetter: string;
  hasH: boolean;
  hasV: boolean;
  memberships: CellMembership[];
}

interface AttemptResult {
  grid: Map<string, InternalCell>;
  placed: PlacedWord[];
  unplaced: UnplacedWord[];
  minRow: number;
  maxRow: number;
  minCol: number;
  maxCol: number;
}

export function cellKey(row: number, col: number): string {
  return `${row},${col}`;
}

export function buildCrosswordLayout(
  answers: string[],
  preferredMode: CrosswordMode = 'CROSSWORD',
): CrosswordLayoutResult {
  if (preferredMode === 'ROWS') {
    return {
      mode: 'ROWS',
      rows: 0,
      cols: 0,
      cells: [],
      cellMap: new Map(),
      placedWords: [],
      unplacedWords: answers.map((word, answerIndex) => ({ word, answerIndex })),
    };
  }

  const prepared: PreparedWord[] = answers.map((word, answerIndex) => {
    const letters = splitPersianLetters(word);
    return {
      word,
      answerIndex,
      letters,
      norms: letters.map((l) => normalizePersian(l)),
    };
  });

  const longestFirst = [...prepared].sort((a, b) => {
    if (b.letters.length !== a.letters.length) return b.letters.length - a.letters.length;
    return a.answerIndex - b.answerIndex;
  });

  const scoreAttempt = (a: AttemptResult): number => {
    const w = a.maxCol - a.minCol + 1;
    const h = a.maxRow - a.minRow + 1;
    return a.placed.length * 1000 - w * h - (w > 9 ? 200 : 0);
  };

  let chosen = attemptBuild(longestFirst, 'H');
  let bestScore = scoreAttempt(chosen);

  const evalCandidate = (wordsOrder: PreparedWord[], dir: WordDirection) => {
    const cand = attemptBuild(wordsOrder, dir);
    const s = scoreAttempt(cand);
    if (s > bestScore) {
      bestScore = s;
      chosen = cand;
    }
  };

  evalCandidate(longestFirst, 'V');

  // If any words remained unplaced, try cyclic anchor rotations and shortest-first orderings
  if (chosen.unplaced.length > 0 && longestFirst.length > 1) {
    for (let shift = 1; shift < longestFirst.length; shift += 1) {
      const rotated = [...longestFirst.slice(shift), ...longestFirst.slice(0, shift)];
      evalCandidate(rotated, 'H');
      evalCandidate(rotated, 'V');
      if (chosen.unplaced.length === 0) break;
    }
    if (chosen.unplaced.length > 0) {
      const shortestFirst = [...longestFirst].reverse();
      evalCandidate(shortestFirst, 'H');
      evalCandidate(shortestFirst, 'V');
    }
  }

  if (chosen.placed.length < 2) {
    return {
      mode: 'ROWS',
      rows: 0,
      cols: 0,
      cells: [],
      cellMap: new Map(),
      placedWords: [],
      unplacedWords: answers.map((word, answerIndex) => ({ word, answerIndex })),
    };
  }

  const rows = chosen.maxRow - chosen.minRow + 1;
  const cols = chosen.maxCol - chosen.minCol + 1;
  const cells: CrosswordCell[] = [];
  const cellMap = new Map<string, CrosswordCell>();

  for (const raw of chosen.grid.values()) {
    const normRow = raw.row - chosen.minRow;
    const normCol = raw.col - chosen.minCol;
    const cell: CrosswordCell = {
      row: normRow,
      col: normCol,
      displayLetter: raw.displayLetter,
      normLetter: raw.normLetter,
      memberships: [...raw.memberships],
    };
    cells.push(cell);
    cellMap.set(cellKey(normRow, normCol), cell);
  }

  const placedWords = chosen.placed
    .map((p) => ({
      ...p,
      row: p.row - chosen.minRow,
      col: p.col - chosen.minCol,
    }))
    .sort((a, b) => a.answerIndex - b.answerIndex);

  return {
    mode: 'CROSSWORD',
    rows,
    cols,
    cells,
    cellMap,
    placedWords,
    unplacedWords: chosen.unplaced,
  };
}

function attemptBuild(orderedWords: PreparedWord[], anchorDir: WordDirection): AttemptResult {
  const grid = new Map<string, InternalCell>();
  const placed: PlacedWord[] = [];
  const placedIndices = new Set<number>();

  let minRow = 0;
  let maxRow = 0;
  let minCol = 0;
  let maxCol = 0;

  const placeWord = (item: PreparedWord, row: number, col: number, dir: WordDirection) => {
    for (let i = 0; i < item.letters.length; i += 1) {
      const r = dir === 'H' ? row : row + i;
      const c = dir === 'H' ? col + i : col;
      const key = cellKey(r, c);
      const existing = grid.get(key);
      if (existing) {
        if (dir === 'H') existing.hasH = true;
        else existing.hasV = true;
        existing.memberships.push({ answerIndex: item.answerIndex, charIndex: i, word: item.word });
      } else {
        grid.set(key, {
          row: r,
          col: c,
          displayLetter: item.letters[i],
          normLetter: item.norms[i],
          hasH: dir === 'H',
          hasV: dir === 'V',
          memberships: [{ answerIndex: item.answerIndex, charIndex: i, word: item.word }],
        });
      }
      if (r < minRow) minRow = r;
      if (r > maxRow) maxRow = r;
      if (c < minCol) minCol = c;
      if (c > maxCol) maxCol = c;
    }
    placed.push({
      word: item.word,
      answerIndex: item.answerIndex,
      row,
      col,
      direction: dir,
      length: item.letters.length,
    });
    placedIndices.add(item.answerIndex);
  };

  if (orderedWords.length === 0) {
    return { grid, placed, unplaced: [], minRow: 0, maxRow: 0, minCol: 0, maxCol: 0 };
  }

  placeWord(orderedWords[0], 0, 0, anchorDir);

  const canPlace = (item: PreparedWord, startR: number, startC: number, dir: WordDirection) => {
    const len = item.letters.length;
    const beforeKey = dir === 'H' ? cellKey(startR, startC - 1) : cellKey(startR - 1, startC);
    const afterKey = dir === 'H' ? cellKey(startR, startC + len) : cellKey(startR + len, startC);
    if (grid.has(beforeKey) || grid.has(afterKey)) {
      return { ok: false, score: -Infinity };
    }

    let intersections = 0;
    let nextMinR = minRow;
    let nextMaxR = maxRow;
    let nextMinC = minCol;
    let nextMaxC = maxCol;

    for (let i = 0; i < len; i += 1) {
      const r = dir === 'H' ? startR : startR + i;
      const c = dir === 'H' ? startC + i : startC;

      if (r < nextMinR) nextMinR = r;
      if (r > nextMaxR) nextMaxR = r;
      if (c < nextMinC) nextMinC = c;
      if (c > nextMaxC) nextMaxC = c;

      const existing = grid.get(cellKey(r, c));
      if (existing) {
        if (existing.normLetter !== item.norms[i]) {
          return { ok: false, score: -Infinity };
        }
        if ((dir === 'H' && existing.hasH) || (dir === 'V' && existing.hasV)) {
          return { ok: false, score: -Infinity };
        }
        intersections += 1;
      } else {
        const perpA = dir === 'H' ? cellKey(r - 1, c) : cellKey(r, c - 1);
        const perpB = dir === 'H' ? cellKey(r + 1, c) : cellKey(r, c + 1);
        if (grid.has(perpA) || grid.has(perpB)) {
          return { ok: false, score: -Infinity };
        }
      }
    }

    if (intersections === 0) {
      return { ok: false, score: -Infinity };
    }

    const width = nextMaxC - nextMinC + 1;
    const height = nextMaxR - nextMinR + 1;
    if (width > 10 || height > 9) {
      return { ok: false, score: -Infinity };
    }

    const area = width * height;
    const aspectPenalty = Math.abs(width - height) * 2.5;
    const score = intersections * 45 - area - aspectPenalty;
    return { ok: true, score };
  };

  for (let pass = 0; pass < 3; pass += 1) {
    let addedInPass = false;
    for (const item of orderedWords) {
      if (placedIndices.has(item.answerIndex)) continue;

      let bestRow = 0;
      let bestCol = 0;
      let bestDir: WordDirection | null = null;
      let bestScore = -Infinity;

      const existingCells = Array.from(grid.values());
      for (const cell of existingCells) {
        for (let k = 0; k < item.norms.length; k += 1) {
          if (item.norms[k] !== cell.normLetter) continue;

          if (!cell.hasH) {
            const candC = cell.col - k;
            const check = canPlace(item, cell.row, candC, 'H');
            if (check.ok && (bestDir === null || check.score > bestScore)) {
              bestRow = cell.row;
              bestCol = candC;
              bestDir = 'H';
              bestScore = check.score;
            }
          }

          if (!cell.hasV) {
            const candR = cell.row - k;
            const check = canPlace(item, candR, cell.col, 'V');
            if (check.ok && (bestDir === null || check.score > bestScore)) {
              bestRow = candR;
              bestCol = cell.col;
              bestDir = 'V';
              bestScore = check.score;
            }
          }
        }
      }

      if (bestDir !== null) {
        placeWord(item, bestRow, bestCol, bestDir);
        addedInPass = true;
      }
    }
    if (!addedInPass) break;
  }

  const unplaced = orderedWords
    .filter((it) => !placedIndices.has(it.answerIndex))
    .map((it) => ({ word: it.word, answerIndex: it.answerIndex }))
    .sort((a, b) => a.answerIndex - b.answerIndex);

  return { grid, placed, unplaced, minRow, maxRow, minCol, maxCol };
}
