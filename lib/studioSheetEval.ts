import type { SheetCellFormat, SheetSpec } from '../components/bgremove/elementSpecs';

export function colIndexToLetters(index: number): string {
  let n = index;
  let out = '';
  while (n >= 0) {
    out = String.fromCharCode((n % 26) + 65) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

export function lettersToColIndex(letters: string): number {
  const clean = letters.trim().toUpperCase();
  if (!/^[A-Z]+$/.test(clean)) return -1;
  let col = 0;
  for (let i = 0; i < clean.length; i += 1) {
    col = col * 26 + (clean.charCodeAt(i) - 64);
  }
  return col - 1;
}

/** Parses e.g. "B3" or "$B$3" into 0-based { row, col } where row 0 = header columns, row >= 1 = data rows. */
export function parseCellAddress(ref: string): { row: number; col: number } | null {
  const match = ref.trim().toUpperCase().match(/^\$?([A-Z]+)\$?(\d+)$/);
  if (!match) return null;
  const col = lettersToColIndex(match[1]);
  const row = Number.parseInt(match[2], 10) - 1;
  if (col < 0 || row < 0) return null;
  return { row, col };
}

export function formatCellAddress(row: number, col: number): string {
  return `${colIndexToLetters(col)}${row + 1}`;
}

export function getRawCellInput(spec: SheetSpec, row: number, col: number): string {
  const formula = spec.formulas?.[`${row}:${col}`];
  if (formula) return formula.startsWith('=') ? formula : `=${formula}`;
  if (row === 0) return spec.columns[col] ?? '';
  return spec.rows[row - 1]?.[col] ?? '';
}

function parseNumericToken(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const isPct = trimmed.endsWith('%');
  const cleaned = trimmed.replace(/[$,%\s,]/g, '');
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) return null;
  return isPct ? parsed / 100 : parsed;
}

function expandRangeValues(
  spec: SheetSpec,
  startRef: string,
  endRef: string,
  visited: Set<string>
): (string | number)[] {
  const start = parseCellAddress(startRef);
  const end = parseCellAddress(endRef);
  if (!start || !end) return [];
  const r0 = Math.min(start.row, end.row);
  const r1 = Math.max(start.row, end.row);
  const c0 = Math.min(start.col, end.col);
  const c1 = Math.max(start.col, end.col);
  const out: (string | number)[] = [];
  for (let r = r0; r <= r1; r += 1) {
    for (let c = c0; c <= c1; c += 1) {
      out.push(evaluateSheetCellRaw(spec, r, c, visited));
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Formula internals                                                   */
/* ------------------------------------------------------------------ */

class FormulaError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

type EvalValue = string | number | boolean;

function errorCodeOf(v: unknown): string | null {
  return typeof v === 'string' && v.startsWith('#') ? v : null;
}

function assertNoError(v: EvalValue): EvalValue {
  const err = errorCodeOf(v);
  if (err) throw new FormulaError(err);
  return v;
}

function matchRangeArg(arg: string): [string, string] | null {
  const m = arg
    .trim()
    .match(/^\$?([A-Za-z]+)\$?(\d+)\s*:\s*\$?([A-Za-z]+)\$?(\d+)$/);
  if (!m) return null;
  return [`${m[1]}${m[2]}`, `${m[3]}${m[4]}`];
}

function toSheetNumber(v: EvalValue): number {
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new FormulaError('#NUM!');
    return v;
  }
  if (typeof v === 'boolean') return v ? 1 : 0;
  const err = errorCodeOf(v);
  if (err) throw new FormulaError(err);
  const trimmed = v.trim();
  if (trimmed === '') return 0;
  const n = parseNumericToken(trimmed);
  if (n !== null) return n;
  throw new FormulaError('#VALUE!');
}

function toSheetBoolean(v: EvalValue): boolean {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new FormulaError('#NUM!');
    return v !== 0;
  }
  const err = errorCodeOf(v);
  if (err) throw new FormulaError(err);
  const t = v.trim().toLowerCase();
  return !(t === '' || t === 'false' || t === '0');
}

function concatDisplay(v: EvalValue): string {
  assertNoError(v);
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (typeof v === 'number') {
    return Number.isInteger(v) ? String(v) : String(Math.round(v * 1e10) / 1e10);
  }
  return v;
}

function compareSheetValues(left: EvalValue, right: EvalValue, op: string): boolean {
  assertNoError(left);
  assertNoError(right);
  const ln =
    typeof left === 'number'
      ? left
      : typeof left === 'boolean'
        ? left
          ? 1
          : 0
        : parseNumericToken(left);
  const rn =
    typeof right === 'number'
      ? right
      : typeof right === 'boolean'
        ? right
          ? 1
          : 0
        : parseNumericToken(right);
  let cmp: number;
  if (ln !== null && rn !== null) {
    cmp = ln === rn ? 0 : ln < rn ? -1 : 1;
  } else {
    const ls =
      typeof left === 'boolean' ? (left ? 'true' : 'false') : String(left).trim().toLowerCase();
    const rs =
      typeof right === 'boolean' ? (right ? 'true' : 'false') : String(right).trim().toLowerCase();
    cmp = ls === rs ? 0 : ls < rs ? -1 : 1;
  }
  switch (op) {
    case '=':
      return cmp === 0;
    case '<>':
    case '!=':
      return cmp !== 0;
    case '>':
      return cmp > 0;
    case '>=':
      return cmp >= 0;
    case '<':
      return cmp < 0;
    case '<=':
      return cmp <= 0;
    default:
      return false;
  }
}

function roundTo(value: number, decimals: number, mode: 'round' | 'up' | 'down'): number {
  const factor = 10 ** decimals;
  const scaled = value * factor;
  const sign = scaled < 0 ? -1 : 1;
  const abs = Math.abs(scaled);
  let out: number;
  if (mode === 'up') out = Math.ceil(abs - 1e-12);
  else if (mode === 'down') out = Math.floor(abs + 1e-12);
  else out = Math.floor(abs + 0.5 + 1e-12);
  return (sign * out) / factor;
}

function evalArgNumbers(spec: SheetSpec, args: string[], visited: Set<string>): number[] {
  const nums: number[] = [];
  for (const arg of args) {
    const trimmed = arg.trim();
    if (!trimmed) continue;
    const range = matchRangeArg(trimmed);
    if (range) {
      expandRangeValues(spec, range[0], range[1], visited).forEach((v) => {
        const err = errorCodeOf(v);
        if (err) throw new FormulaError(err);
        const n = parseNumericToken(v);
        if (n !== null) nums.push(n);
      });
    } else {
      const res = evaluateExpression(spec, trimmed, visited);
      const err = errorCodeOf(res);
      if (err) throw new FormulaError(err);
      const n = parseNumericToken(res);
      if (n !== null) nums.push(n);
    }
  }
  return nums;
}

function evalArgValues(spec: SheetSpec, args: string[], visited: Set<string>): (string | number)[] {
  const values: (string | number)[] = [];
  for (const arg of args) {
    const trimmed = arg.trim();
    if (trimmed === '') continue;
    const range = matchRangeArg(trimmed);
    if (range) {
      expandRangeValues(spec, range[0], range[1], visited).forEach((v) => {
        const err = errorCodeOf(v);
        if (err) throw new FormulaError(err);
        values.push(v);
      });
    } else {
      const res = evaluateExpression(spec, trimmed, visited);
      const err = errorCodeOf(res);
      if (err) throw new FormulaError(err);
      values.push(res);
    }
  }
  return values;
}

function escapeRegExp(ch: string): string {
  return ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function wildcardToRegExp(pattern: string): RegExp | null {
  let out = '^';
  let hasWildcard = false;
  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i];
    if (ch === '~' && i + 1 < pattern.length) {
      out += escapeRegExp(pattern[i + 1]);
      i += 1;
    } else if (ch === '*') {
      hasWildcard = true;
      out += '.*';
    } else if (ch === '?') {
      hasWildcard = true;
      out += '.';
    } else {
      out += escapeRegExp(ch);
    }
  }
  if (!hasWildcard) return null;
  return new RegExp(`${out}$`, 'i');
}

/** Evaluates a COUNTIF/SUMIF/AVERAGEIF criteria expression against a cell value. */
function matchesCriteria(
  spec: SheetSpec,
  cellValue: string | number,
  criteriaRaw: string,
  visited: Set<string>
): boolean {
  const raw = (criteriaRaw ?? '').trim();
  let critText: string;
  if (raw.startsWith('"') || raw.startsWith("'") || !/^(>=|<=|<>|!=|=|>|<)/.test(raw)) {
    const evaluated = evaluateExpression(spec, raw, visited);
    if (errorCodeOf(evaluated)) return false;
    critText = String(evaluated ?? '');
  } else {
    critText = raw;
  }
  let op = '=';
  for (const candidate of ['>=', '<=', '<>', '!=', '>', '<', '=']) {
    if (critText.startsWith(candidate)) {
      op = candidate === '!=' ? '<>' : candidate;
      critText = critText.slice(candidate.length).trim();
      break;
    }
  }
  const rest = critText.trim();
  const cellStr = String(cellValue ?? '').trim();

  if (rest === '') {
    if (op === '=') return cellStr === '';
    if (op === '<>') return cellStr !== '';
  }

  const wildcard = wildcardToRegExp(rest);
  if (wildcard && (op === '=' || op === '<>')) {
    const matched = wildcard.test(cellStr);
    return op === '=' ? matched : !matched;
  }

  const cellNum = parseNumericToken(cellValue);
  const rhsNum = parseNumericToken(rest);
  if (cellNum !== null && rhsNum !== null) {
    switch (op) {
      case '>':
        return cellNum > rhsNum;
      case '>=':
        return cellNum >= rhsNum;
      case '<':
        return cellNum < rhsNum;
      case '<=':
        return cellNum <= rhsNum;
      case '<>':
        return cellNum !== rhsNum;
      default:
        return cellNum === rhsNum;
    }
  }
  if (op === '=' || op === '<>') {
    const matched = cellStr.toLowerCase() === rest.toLowerCase();
    return op === '=' ? matched : !matched;
  }
  return false;
}

function callSheetFunction(
  spec: SheetSpec,
  fnName: string,
  args: string[],
  visited: Set<string>
): EvalValue {
  switch (fnName) {
    case 'SUM':
      return evalArgNumbers(spec, args, visited).reduce((a, b) => a + b, 0);
    case 'PRODUCT':
      return evalArgNumbers(spec, args, visited).reduce((a, b) => a * b, 1);
    case 'AVERAGE':
    case 'AVG': {
      const nums = evalArgNumbers(spec, args, visited);
      return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
    }
    case 'MEDIAN': {
      const nums = evalArgNumbers(spec, args, visited).sort((a, b) => a - b);
      if (!nums.length) return 0;
      const mid = Math.floor(nums.length / 2);
      return nums.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
    }
    case 'MIN': {
      const nums = evalArgNumbers(spec, args, visited);
      return nums.length ? Math.min(...nums) : 0;
    }
    case 'MAX': {
      const nums = evalArgNumbers(spec, args, visited);
      return nums.length ? Math.max(...nums) : 0;
    }
    case 'COUNT': {
      let count = 0;
      for (const arg of args) {
        const trimmed = arg.trim();
        if (!trimmed) continue;
        const range = matchRangeArg(trimmed);
        if (range) {
          expandRangeValues(spec, range[0], range[1], visited).forEach((v) => {
            if (parseNumericToken(v) !== null) count += 1;
          });
        } else {
          const v = evaluateExpression(spec, trimmed, visited);
          if (parseNumericToken(v) !== null) count += 1;
        }
      }
      return count;
    }
    case 'COUNTA': {
      let count = 0;
      for (const arg of args) {
        const trimmed = arg.trim();
        if (trimmed === '') continue;
        const range = matchRangeArg(trimmed);
        if (range) {
          expandRangeValues(spec, range[0], range[1], visited).forEach((v) => {
            if (String(v).trim() !== '') count += 1;
          });
        } else {
          const v = evaluateExpression(spec, trimmed, visited);
          if (String(v ?? '').trim() !== '') count += 1;
        }
      }
      return count;
    }
    case 'ABS':
      return Math.abs(toSheetNumber(evaluateExpression(spec, args[0] ?? '0', visited)));
    case 'SQRT': {
      const n = toSheetNumber(evaluateExpression(spec, args[0] ?? '0', visited));
      if (n < 0) throw new FormulaError('#NUM!');
      return Math.sqrt(n);
    }
    case 'INT':
      return Math.floor(toSheetNumber(evaluateExpression(spec, args[0] ?? '0', visited)));
    case 'ROUND':
    case 'ROUNDUP':
    case 'ROUNDDOWN': {
      const n = toSheetNumber(evaluateExpression(spec, args[0] ?? '0', visited));
      const dec = Math.max(
        0,
        Math.min(8, Math.round(toSheetNumber(evaluateExpression(spec, args[1] ?? '0', visited))))
      );
      return roundTo(n, dec, fnName === 'ROUND' ? 'round' : fnName === 'ROUNDUP' ? 'up' : 'down');
    }
    case 'POWER':
    case 'POW': {
      const base = toSheetNumber(evaluateExpression(spec, args[0] ?? '0', visited));
      const exp = toSheetNumber(evaluateExpression(spec, args[1] ?? '1', visited));
      const out = base ** exp;
      if (!Number.isFinite(out)) throw new FormulaError('#NUM!');
      return out;
    }
    case 'MOD': {
      const a = toSheetNumber(evaluateExpression(spec, args[0] ?? '0', visited));
      const b = toSheetNumber(evaluateExpression(spec, args[1] ?? '1', visited));
      if (b === 0) throw new FormulaError('#DIV/0!');
      return a - b * Math.floor(a / b);
    }
    case 'IF': {
      const cond = toSheetBoolean(evaluateExpression(spec, args[0] ?? '', visited));
      return evaluateExpression(spec, cond ? args[1] ?? '' : args[2] ?? '', visited);
    }
    case 'IFERROR': {
      const primary = evaluateExpression(spec, args[0] ?? '', visited);
      if (errorCodeOf(primary)) return evaluateExpression(spec, args[1] ?? '', visited);
      return primary;
    }
    case 'AND':
    case 'OR': {
      let any = false;
      for (const arg of args) {
        const trimmed = arg.trim();
        if (trimmed === '') continue;
        const range = matchRangeArg(trimmed);
        const values: (string | number)[] = range
          ? expandRangeValues(spec, range[0], range[1], visited)
          : [evaluateExpression(spec, trimmed, visited)];
        for (const v of values) {
          if (range && String(v).trim() === '') continue;
          any = true;
          const b = toSheetBoolean(v);
          if (fnName === 'AND' && !b) return 0;
          if (fnName === 'OR' && b) return 1;
        }
      }
      if (!any) return 0;
      return fnName === 'AND' ? 1 : 0;
    }
    case 'NOT':
      return toSheetBoolean(evaluateExpression(spec, args[0] ?? '', visited)) ? 0 : 1;
    case 'SUMIF':
    case 'COUNTIF':
    case 'AVERAGEIF': {
      const rangeArg = (args[0] || '').trim();
      const range = matchRangeArg(rangeArg);
      const rangeVals: (string | number)[] = range
        ? expandRangeValues(spec, range[0], range[1], visited)
        : [evaluateExpression(spec, rangeArg, visited)];
      rangeVals.forEach((v) => {
        const err = errorCodeOf(v);
        if (err) throw new FormulaError(err);
      });
      const sumArg = (args[2] || '').trim();
      const sumRange = matchRangeArg(sumArg);
      const sumVals: (string | number)[] = sumRange
        ? expandRangeValues(spec, sumRange[0], sumRange[1], visited)
        : rangeVals;
      sumVals.forEach((v) => {
        const err = errorCodeOf(v);
        if (err) throw new FormulaError(err);
      });
      const matched: number[] = [];
      let count = 0;
      rangeVals.forEach((v, i) => {
        if (!matchesCriteria(spec, v, args[1] ?? '""', visited)) return;
        count += 1;
        const n = parseNumericToken(sumVals[i] ?? v);
        if (n !== null) matched.push(n);
      });
      if (fnName === 'COUNTIF') return count;
      if (fnName === 'AVERAGEIF') {
        return matched.length ? matched.reduce((a, b) => a + b, 0) / matched.length : 0;
      }
      return matched.reduce((a, b) => a + b, 0);
    }
    case 'CONCAT':
    case 'CONCATENATE':
      return evalArgValues(spec, args, visited).map((v) => concatDisplay(v)).join('');
    case 'TEXTJOIN': {
      const delimiter = concatDisplay(evaluateExpression(spec, args[0] ?? '""', visited));
      let ignoreEmpty = true;
      if (args[1] !== undefined && args[1].trim() !== '') {
        ignoreEmpty = toSheetBoolean(evaluateExpression(spec, args[1], visited));
      }
      const rest = evalArgValues(spec, args.slice(2), visited)
        .map((v) => concatDisplay(v))
        .filter((s) => !ignoreEmpty || s !== '');
      return rest.join(delimiter);
    }
    case 'LEN':
      return String(evaluateExpression(spec, args[0] ?? '""', visited) ?? '').length;
    case 'UPPER':
    case 'LOWER':
    case 'TRIM': {
      const s = String(evaluateExpression(spec, args[0] ?? '""', visited) ?? '');
      return fnName === 'UPPER'
        ? s.toUpperCase()
        : fnName === 'LOWER'
          ? s.toLowerCase()
          : s.trim();
    }
    case 'LEFT':
    case 'RIGHT': {
      const s = String(evaluateExpression(spec, args[0] ?? '""', visited) ?? '');
      const n = Math.max(
        0,
        Math.round(toSheetNumber(evaluateExpression(spec, args[1] ?? '1', visited)))
      );
      if (fnName === 'LEFT') return s.slice(0, n);
      return n === 0 ? '' : s.slice(-n);
    }
    case 'MID': {
      const s = String(evaluateExpression(spec, args[0] ?? '""', visited) ?? '');
      const start = Math.max(
        1,
        Math.round(toSheetNumber(evaluateExpression(spec, args[1] ?? '1', visited)))
      );
      const n = Math.max(
        0,
        Math.round(toSheetNumber(evaluateExpression(spec, args[2] ?? '0', visited)))
      );
      return s.slice(start - 1, start - 1 + n);
    }
    case 'SUBSTITUTE': {
      const s = String(evaluateExpression(spec, args[0] ?? '""', visited) ?? '');
      const oldText = String(evaluateExpression(spec, args[1] ?? '""', visited) ?? '');
      const newText = String(evaluateExpression(spec, args[2] ?? '""', visited) ?? '');
      if (!oldText) return s;
      return s.split(oldText).join(newText);
    }
    case 'TRUE':
      return true;
    case 'FALSE':
      return false;
    default:
      throw new FormulaError('#NAME?');
  }
}

/** Reads a function call's raw argument list starting at the opening "(" index. */
function readFunctionArgs(
  source: string,
  openParenPos: number
): { args: string[]; endPos: number } {
  let depth = 0;
  let inQuotes = false;
  let quoteChar = '';
  let start = openParenPos + 1;
  const args: string[] = [];
  for (let i = openParenPos; i < source.length; i += 1) {
    const ch = source[i];
    if (inQuotes) {
      if (ch === '\\') {
        i += 1;
        continue;
      }
      if (ch === quoteChar) {
        if (source[i + 1] === quoteChar) i += 1;
        else inQuotes = false;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuotes = true;
      quoteChar = ch;
      continue;
    }
    if (ch === '(') {
      depth += 1;
    } else if (ch === ')') {
      depth -= 1;
      if (depth === 0) {
        const tail = source.slice(start, i).trim();
        if (tail !== '' || args.length > 0) args.push(tail);
        return { args, endPos: i + 1 };
      }
    } else if (ch === ',' && depth === 1) {
      args.push(source.slice(start, i).trim());
      start = i + 1;
    }
  }
  throw new FormulaError('#ERR!');
}

/** Recursive-descent formula parser for cells and function arguments. */
function parseFormulaValue(spec: SheetSpec, source: string, visited: Set<string>): EvalValue {
  let pos = 0;
  const length = source.length;

  const skipWs = () => {
    while (pos < length && /\s/.test(source[pos])) pos += 1;
  };

  const parseComparison = (): EvalValue => {
    let left = parseConcat();
    for (;;) {
      skipWs();
      let op = '';
      for (const candidate of ['>=', '<=', '<>', '!=', '=', '>', '<']) {
        if (source.startsWith(candidate, pos)) {
          op = candidate;
          break;
        }
      }
      if (!op) break;
      pos += op.length;
      const right = parseConcat();
      left = compareSheetValues(left, right, op);
    }
    return left;
  };

  const parseConcat = (): EvalValue => {
    let left = parseAdditive();
    for (;;) {
      skipWs();
      if (source[pos] !== '&') break;
      pos += 1;
      const right = parseAdditive();
      left = concatDisplay(left) + concatDisplay(right);
    }
    return left;
  };

  const parseAdditive = (): EvalValue => {
    let val = parseMultiplicative();
    for (;;) {
      skipWs();
      const ch = source[pos];
      if (ch !== '+' && ch !== '-') break;
      pos += 1;
      const right = parseMultiplicative();
      const a = toSheetNumber(val);
      const b = toSheetNumber(right);
      val = ch === '+' ? a + b : a - b;
    }
    return val;
  };

  const parseMultiplicative = (): EvalValue => {
    let val = parseUnary();
    for (;;) {
      skipWs();
      const ch = source[pos];
      if (ch !== '*' && ch !== '/') break;
      pos += 1;
      const right = parseUnary();
      const a = toSheetNumber(val);
      const b = toSheetNumber(right);
      if (ch === '/' && b === 0) throw new FormulaError('#DIV/0!');
      val = ch === '*' ? a * b : a / b;
    }
    return val;
  };

  const parseUnary = (): EvalValue => {
    skipWs();
    if (source[pos] === '+') {
      pos += 1;
      return toSheetNumber(parseUnary());
    }
    if (source[pos] === '-') {
      pos += 1;
      return -toSheetNumber(parseUnary());
    }
    return parsePower();
  };

  const parsePower = (): EvalValue => {
    const base = parsePrimary();
    skipWs();
    if (source[pos] === '^') {
      pos += 1;
      const exp = parseUnary();
      const out = toSheetNumber(base) ** toSheetNumber(exp);
      if (!Number.isFinite(out)) throw new FormulaError('#NUM!');
      return out;
    }
    return base;
  };

  const parsePrimary = (): EvalValue => {
    skipWs();
    if (pos >= length) throw new FormulaError('#ERR!');
    const ch = source[pos];
    if (ch === '(') {
      pos += 1;
      const inner = parseComparison();
      skipWs();
      if (source[pos] !== ')') throw new FormulaError('#ERR!');
      pos += 1;
      return inner;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      pos += 1;
      let out = '';
      while (pos < length) {
        if (source[pos] === quote) {
          if (source[pos + 1] === quote) {
            out += quote;
            pos += 2;
            continue;
          }
          pos += 1;
          return out;
        }
        if (source[pos] === '\\' && pos + 1 < length) {
          out += source[pos + 1];
          pos += 2;
          continue;
        }
        out += source[pos];
        pos += 1;
      }
      throw new FormulaError('#ERR!');
    }
    if (/[0-9.]/.test(ch)) {
      const numMatch = source.slice(pos).match(/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i);
      if (!numMatch) throw new FormulaError('#ERR!');
      pos += numMatch[0].length;
      let num = Number(numMatch[0]);
      if (source[pos] === '%') {
        pos += 1;
        num /= 100;
      }
      return num;
    }
    const identMatch = source.slice(pos).match(/^\$?[A-Za-z_][A-Za-z0-9_$]*/);
    if (identMatch) {
      const ident = identMatch[0];
      pos += ident.length;
      skipWs();
      if (source[pos] === '(') {
        const { args, endPos } = readFunctionArgs(source, pos);
        pos = endPos;
        return callSheetFunction(spec, ident.replace(/\$/g, '').toUpperCase(), args, visited);
      }
      const upper = ident.replace(/\$/g, '').toUpperCase();
      if (upper === 'TRUE') return true;
      if (upper === 'FALSE') return false;
      const addr = parseCellAddress(ident);
      if (addr) {
        return evaluateSheetCellRaw(spec, addr.row, addr.col, visited);
      }
      throw new FormulaError('#NAME?');
    }
    throw new FormulaError('#ERR!');
  };

  const value = parseComparison();
  skipWs();
  if (pos < length) throw new FormulaError('#ERR!');
  return value;
}

function evaluateExpression(
  spec: SheetSpec,
  expr: string,
  visited: Set<string>
): string | number {
  const trimmed = expr.trim();
  if (!trimmed) return '';
  try {
    const value = parseFormulaValue(spec, trimmed, visited);
    if (typeof value === 'boolean') return value ? 1 : 0;
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) return '#NUM!';
      return Math.round(value * 1e6) / 1e6;
    }
    return value;
  } catch (err) {
    if (err instanceof FormulaError) return err.code;
    return '#ERR!';
  }
}

export function evaluateSheetCellRaw(
  spec: SheetSpec,
  row: number,
  col: number,
  visited = new Set<string>()
): string | number {
  const key = `${row}:${col}`;
  if (visited.has(key)) return '#CIRC!';
  const formula = spec.formulas?.[key];
  const rawText = row === 0 ? spec.columns[col] ?? '' : spec.rows[row - 1]?.[col] ?? '';
  const candidate = formula || rawText;

  if (typeof candidate === 'string' && candidate.trim().startsWith('=')) {
    const nextVisited = new Set(visited);
    nextVisited.add(key);
    return evaluateExpression(spec, candidate.trim().slice(1), nextVisited);
  }
  return rawText;
}

export function formatSheetCellDisplay(
  value: string | number,
  fmt?: SheetCellFormat
): string {
  if (typeof value === 'string' && value.startsWith('#')) return value;
  const numVal = parseNumericToken(value);
  if (fmt?.type === 'currency' && numVal !== null) {
    const sym = fmt.currency || '$';
    const dec = fmt.decimals ?? (Number.isInteger(numVal) ? 0 : 2);
    return `${sym}${numVal.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec })}`;
  }
  if (fmt?.type === 'percent' && numVal !== null) {
    const dec = fmt.decimals ?? 1;
    const pct = Math.abs(numVal) <= 1 ? numVal * 100 : numVal;
    return `${pct.toFixed(dec)}%`;
  }
  if (fmt?.type === 'date' && typeof value === 'string' && value.trim()) {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
  }
  if (fmt?.type === 'number' && numVal !== null) {
    const dec = fmt.decimals ?? (Number.isInteger(numVal) ? 0 : 2);
    return numVal.toLocaleString('en-US', {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    });
  }
  if (typeof value === 'number') {
    return Number.isInteger(value) ? String(value) : String(Math.round(value * 100) / 100);
  }
  return String(value ?? '');
}

export function evaluateSheetCellDisplay(spec: SheetSpec, row: number, col: number): string {
  const raw = evaluateSheetCellRaw(spec, row, col);
  const fmt = spec.cellFormats?.[`${row}:${col}`];
  return formatSheetCellDisplay(raw, fmt);
}
