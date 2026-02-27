import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { Search, ChevronRight, AlertCircle, Zap, X } from "lucide-react-native";
import { Business } from "../Detail/BusinessDetailScreen.types";
import { API_ENDPOINTS } from "../../constants/network";

interface SearchScreenProps {
  onBusinessSelect: (b: Business) => void;
}

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════════════════

/** Safely get a unique key from a business — handles both id and _id */
const bizKey = (b: Business): string => String(b._id ?? b.id ?? "");

// ══════════════════════════════════════════════════════════════════════════════
// ALGORITHM 1 — DAMERAU-LEVENSHTEIN
// ══════════════════════════════════════════════════════════════════════════════
function damerauLevenshtein(a: string, b: string): number {
  const m = a.length,
    n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const maxDist = m + n;
  const d: number[][] = Array.from({ length: m + 2 }, () =>
    new Array(n + 2).fill(0),
  );
  d[0][0] = maxDist;
  for (let i = 0; i <= m; i++) {
    d[i + 1][0] = maxDist;
    d[i + 1][1] = i;
  }
  for (let j = 0; j <= n; j++) {
    d[0][j + 1] = maxDist;
    d[1][j + 1] = j;
  }
  const charMap: Record<string, number> = {};
  for (let i = 1; i <= m; i++) {
    let db = 0;
    for (let j = 1; j <= n; j++) {
      const i1 = charMap[b[j - 1]] ?? 0;
      const j1 = db;
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      if (cost === 0) db = j;
      d[i + 1][j + 1] = Math.min(
        d[i][j] + cost,
        d[i + 1][j] + 1,
        d[i][j + 1] + 1,
        d[i1][j1] + (i - i1 - 1) + 1 + (j - j1 - 1),
      );
    }
    charMap[a[i - 1]] = i;
  }
  return d[m + 1][n + 1];
}

function dlSim(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  return maxLen === 0 ? 1 : 1 - damerauLevenshtein(a, b) / maxLen;
}

// ══════════════════════════════════════════════════════════════════════════════
// ALGORITHM 2 — SMITH-WATERMAN LOCAL ALIGNMENT
// ══════════════════════════════════════════════════════════════════════════════
function smithWaterman(a: string, b: string): number {
  const MATCH = 2,
    MISMATCH = -1,
    GAP = -1;
  const m = a.length,
    n = b.length;
  if (m === 0 || n === 0) return 0;
  let maxScore = 0;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array(n + 1).fill(0),
  );
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const diag =
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? MATCH : MISMATCH);
      dp[i][j] = Math.max(0, diag, dp[i - 1][j] + GAP, dp[i][j - 1] + GAP);
      if (dp[i][j] > maxScore) maxScore = dp[i][j];
    }
  }
  const perfect = Math.min(m, n) * MATCH;
  return perfect > 0 ? Math.min(maxScore / perfect, 1) : 0;
}

// ══════════════════════════════════════════════════════════════════════════════
// ALGORITHM 3 — JARO-WINKLER
// ══════════════════════════════════════════════════════════════════════════════
function jaroWinkler(s1: string, s2: string): number {
  if (s1 === s2) return 1;
  const l1 = s1.length,
    l2 = s2.length;
  if (l1 === 0 || l2 === 0) return 0;
  const matchDist = Math.max(Math.floor(Math.max(l1, l2) / 2) - 1, 0);
  const s1m = new Array(l1).fill(false);
  const s2m = new Array(l2).fill(false);
  let matches = 0,
    transpositions = 0;
  for (let i = 0; i < l1; i++) {
    const lo = Math.max(0, i - matchDist);
    const hi = Math.min(i + matchDist + 1, l2);
    for (let j = lo; j < hi; j++) {
      if (s2m[j] || s1[i] !== s2[j]) continue;
      s1m[i] = true;
      s2m[j] = true;
      matches++;
      break;
    }
  }
  if (!matches) return 0;
  let k = 0;
  for (let i = 0; i < l1; i++) {
    if (!s1m[i]) continue;
    while (!s2m[k]) k++;
    if (s1[i] !== s2[k]) transpositions++;
    k++;
  }
  const jaro =
    (matches / l1 + matches / l2 + (matches - transpositions / 2) / matches) /
    3;
  let prefix = 0;
  for (let i = 0; i < Math.min(4, l1, l2); i++) {
    if (s1[i] === s2[i]) prefix++;
    else break;
  }
  return jaro + prefix * 0.1 * (1 - jaro);
}

// ══════════════════════════════════════════════════════════════════════════════
// ALGORITHM 4 — DOUBLE METAPHONE
// ══════════════════════════════════════════════════════════════════════════════
function doubleMetaphone(word: string): [string, string] {
  const input = word.toUpperCase().replace(/[^A-Z]/g, "");
  if (!input) return ["", ""];
  let pri = "",
    sec = "";
  let i = 0;
  const at = (pos: number, ...chars: string[]): boolean =>
    chars.some((c) => input.slice(pos, pos + c.length) === c);
  const isVowel = (pos: number): boolean => "AEIOU".includes(input[pos] ?? "");
  const add = (p: string, s = p) => {
    pri += p;
    sec += s;
  };
  if (at(0, "AE", "GN", "KN", "PN", "WR")) i = 1;
  if (input[0] === "I" || input[0] === "E") add("A");
  while (i < input.length) {
    if ("AEIOUHWY".includes(input[i])) {
      if (i === 0) add("A");
      i++;
      continue;
    }
    switch (input[i]) {
      case "B":
        add("P");
        i += input[i - 1] === "M" ? 2 : 1;
        break;
      case "C":
        if (
          i > 1 &&
          !isVowel(i - 2) &&
          at(i - 1, "ACH") &&
          !at(i + 2, "I", "E")
        ) {
          add("K");
          i += 2;
          break;
        }
        if (at(i, "CIA")) {
          add("X");
          i += 3;
          break;
        }
        if (at(i, "CH")) {
          if (i === 0 && isVowel(2)) {
            add("K", "X");
          } else {
            add("X");
          }
          i += 2;
          break;
        }
        if (at(i, "CZ") || at(i, "CS")) {
          add("S");
          i += 2;
          break;
        }
        if (at(i + 1, "I", "E", "Y")) {
          add("S");
          i += 2;
          break;
        }
        add("K");
        i += at(i, "CK") ? 2 : 1;
        break;
      case "D":
        if (at(i, "DG", "DJ")) {
          add("J");
          i += 2;
          break;
        }
        add("T");
        i += at(i, "DT", "DD") ? 2 : 1;
        break;
      case "F":
        add("F");
        i += at(i, "FF") ? 2 : 1;
        break;
      case "G":
        if (at(i, "GH")) {
          if (i === 0 && isVowel(2)) {
            add("K");
          }
          i += 2;
          break;
        }
        if (at(i + 1, "E", "I", "Y") && !at(i - 1, "G")) {
          add("J", "K");
          i += 2;
          break;
        }
        add("K");
        i += at(i, "GG") ? 2 : 1;
        break;
      case "H":
        if ((i === 0 || isVowel(i - 1)) && isVowel(i + 1)) {
          add("H");
        }
        i++;
        break;
      case "J":
        add("J");
        i++;
        break;
      case "K":
        add("K");
        i += at(i, "KK") ? 2 : 1;
        break;
      case "L":
        add("L");
        i += at(i, "LL") ? 2 : 1;
        break;
      case "M":
        add("M");
        i += at(i, "MM") ? 2 : 1;
        break;
      case "N":
        add("N");
        i += at(i, "NN") ? 2 : 1;
        break;
      case "P":
        if (at(i, "PH")) {
          add("F");
          i += 2;
          break;
        }
        add("P");
        i += at(i, "PP") ? 2 : 1;
        break;
      case "Q":
        add("K");
        i++;
        break;
      case "R":
        add("R");
        i += at(i, "RR") ? 2 : 1;
        break;
      case "S":
        if (at(i, "SH") || at(i, "SIO") || at(i, "SIA")) {
          add("X");
          i += 2;
          break;
        }
        if (at(i, "SCH")) {
          add("SK");
          i += 3;
          break;
        }
        add("S");
        i += at(i, "SS") ? 2 : 1;
        break;
      case "T":
        if (at(i, "TIA") || at(i, "TCH")) {
          add("X");
          i += 3;
          break;
        }
        if (at(i, "TH")) {
          add("0");
          i += 2;
          break;
        }
        add("T");
        i += at(i, "TT", "TD") ? 2 : 1;
        break;
      case "V":
        add("F");
        i += at(i, "VV") ? 2 : 1;
        break;
      case "W":
        if (at(i, "WR")) {
          add("R");
          i += 2;
          break;
        }
        if (isVowel(i + 1)) {
          add("A", "F");
        }
        i++;
        break;
      case "X":
        add("S");
        i++;
        break;
      case "Z":
        if (at(i, "ZH")) {
          add("J");
          i += 2;
          break;
        }
        add("S");
        i += at(i, "ZZ") ? 2 : 1;
        break;
      default:
        i++;
        break;
    }
  }
  return [pri.slice(0, 6), sec.slice(0, 6)];
}

function doubleMetaphoneMatch(a: string, b: string): boolean {
  if (!a || !b) return false;
  const [ap, as_] = doubleMetaphone(a);
  const [bp, bs] = doubleMetaphone(b);
  return !!(
    (ap && bp && ap === bp) ||
    (ap && bs && ap === bs) ||
    (as_ && bp && as_ === bp) ||
    (as_ && bs && as_ === bs)
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ALGORITHM 5 — N-GRAM SIMILARITY
// ══════════════════════════════════════════════════════════════════════════════
function getNgrams(s: string, n: number): Set<string> {
  const grams = new Set<string>();
  const padded = "_".repeat(n - 1) + s + "_".repeat(n - 1);
  for (let i = 0; i <= padded.length - n; i++)
    grams.add(padded.slice(i, i + n));
  return grams;
}

function ngramSim(a: string, b: string, n: number): number {
  if (!a || !b) return 0;
  const ga = getNgrams(a, n),
    gb = getNgrams(b, n);
  let inter = 0;
  ga.forEach((g) => {
    if (gb.has(g)) inter++;
  });
  return (2 * inter) / (ga.size + gb.size);
}

// ══════════════════════════════════════════════════════════════════════════════
// ALGORITHM 6 — OKAPI BM25
// ══════════════════════════════════════════════════════════════════════════════
const BM25_K1 = 1.5,
  BM25_B = 0.75,
  AVG_FIELD_LEN = 3;

function bm25Score(queryTokens: string[], fieldTokens: string[]): number {
  const tf: Record<string, number> = {};
  for (const t of fieldTokens) tf[t] = (tf[t] ?? 0) + 1;
  const fieldLen = fieldTokens.length;
  let score = 0;
  for (const qt of queryTokens) {
    const freq = tf[qt] ?? 0;
    if (freq === 0) continue;
    const idf = Math.log(1.5 / (freq + 0.5) + 1);
    const tfNorm =
      (freq * (BM25_K1 + 1)) /
      (freq + BM25_K1 * (1 - BM25_B + (BM25_B * fieldLen) / AVG_FIELD_LEN));
    score += idf * tfNorm;
  }
  return score;
}

// ══════════════════════════════════════════════════════════════════════════════
// ALGORITHM 7 — KEYBOARD PROXIMITY
// ══════════════════════════════════════════════════════════════════════════════
const KB: Record<string, string> = {
  q: "wa",
  w: "qeasd",
  e: "wrsd",
  r: "etdf",
  t: "ryfg",
  y: "tugh",
  u: "yihj",
  i: "uojk",
  o: "ipkl",
  p: "ol",
  a: "qwszx",
  s: "wedxzac",
  d: "erfcxsv",
  f: "rtgvcd",
  g: "tyhbvf",
  h: "yujnbg",
  j: "uikmnh",
  k: "iolmj",
  l: "opk",
  z: "asx",
  x: "zsdc",
  c: "xdfv",
  v: "cfgb",
  b: "vghn",
  n: "bhjm",
  m: "njk",
};
function keyboardSim(a: string, b: string): number {
  if (a.length !== b.length) return 0;
  let m = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) {
      m++;
      continue;
    }
    if ((KB[a[i]] ?? "").includes(b[i])) m += 0.7;
  }
  return m / a.length;
}

// ══════════════════════════════════════════════════════════════════════════════
// ALGORITHM 8 — ACRONYM DETECTION
// ══════════════════════════════════════════════════════════════════════════════
const STOP_WORDS = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "of",
  "in",
  "on",
  "at",
  "to",
  "for",
  "is",
  "are",
  "was",
  "were",
  "be",
  "been",
  "by",
  "with",
  "as",
  "that",
  "this",
  "it",
  "its",
  "inc",
  "llc",
  "ltd",
  "co",
  "corp",
  "group",
  "&",
]);

function acronymMatch(query: string, fieldText: string): boolean {
  const q = query.toLowerCase().replace(/[^a-z]/g, "");
  if (q.length < 2) return false;
  const acronym = fieldText
    .split(/\s+/)
    .filter((w) => !STOP_WORDS.has(w.toLowerCase()))
    .map((w) => w[0]?.toLowerCase() ?? "")
    .join("");
  return acronym.length >= q.length && acronym.startsWith(q);
}

// ══════════════════════════════════════════════════════════════════════════════
// TOKENISER + WEIGHTS
// ══════════════════════════════════════════════════════════════════════════════
const tokenise = (s: string): string[] =>
  s
    .toLowerCase()
    .split(/[\s,\-\/\.\(\)&'"]+/)
    .filter((w) => w.length > 0);

function tokenWeight(t: string): number {
  if (STOP_WORDS.has(t)) return 0.12;
  if (t.length <= 2) return 0.35;
  if (t.length <= 4) return 0.75;
  return 1.0;
}

// ══════════════════════════════════════════════════════════════════════════════
// MASTER SCORING ENGINE
// ══════════════════════════════════════════════════════════════════════════════
type MatchType = "exact" | "strong" | "close" | "possible" | "weak";
interface ScoreResult {
  total: number;
  matchType: MatchType;
}

function scoreMatch(business: Business, rawQuery: string): ScoreResult {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return { total: -1, matchType: "weak" };

  const fields = [
    { text: business.name, weight: 5.0 },
    { text: business.address, weight: 1.0 },
  ];

  const queryTokens = tokenise(query);
  let totalScore = 0;

  for (const { text, weight } of fields) {
    if (!text) continue;
    const fl = text.toLowerCase();
    const fieldTokens = tokenise(fl);
    let fieldScore = 0;

    if (fl === query) {
      fieldScore = 1000;
    } else if (fl.startsWith(query)) {
      fieldScore = Math.max(fieldScore, 900);
    } else if (fl.includes(query)) {
      const idx = fl.indexOf(query);
      fieldScore = Math.max(fieldScore, 900 - idx);
    }

    if (fieldTokens.some((ft) => ft === query)) {
      fieldScore = Math.max(fieldScore, 880);
    }
    if (queryTokens.some((qt) => fieldTokens.includes(qt))) {
      fieldScore = Math.max(fieldScore, 820);
    }

    if (acronymMatch(query, text)) fieldScore = Math.max(fieldScore, 660);

    const jwF = jaroWinkler(query, fl);
    if (jwF > 0.95) fieldScore = Math.max(fieldScore, jwF * 660);
    else if (jwF > 0.88) fieldScore = Math.max(fieldScore, jwF * 500);
    else if (jwF > 0.8) fieldScore = Math.max(fieldScore, jwF * 340);

    const swF = smithWaterman(query, fl);
    if (swF > 0.9) fieldScore = Math.max(fieldScore, swF * 620);
    else if (swF > 0.7) fieldScore = Math.max(fieldScore, swF * 440);
    else if (swF > 0.5) fieldScore = Math.max(fieldScore, swF * 280);

    const biF = ngramSim(query, fl, 2);
    const trF = ngramSim(query, fl, 3);
    if (biF > 0.78) fieldScore = Math.max(fieldScore, biF * 460);
    else if (biF > 0.58) fieldScore = Math.max(fieldScore, biF * 290);
    if (trF > 0.72) fieldScore = Math.max(fieldScore, trF * 400);

    const bm = bm25Score(queryTokens, fieldTokens);
    if (bm > 0) fieldScore = Math.max(fieldScore, Math.min(bm * 220, 540));

    let tokenScore = 0,
      tokenWeightSum = 0,
      matchedCount = 0;

    for (const qt of queryTokens) {
      const qw = tokenWeight(qt);
      tokenWeightSum += qw;
      let best = 0;

      for (const ft of fieldTokens) {
        let s = 0;

        if (ft === qt) {
          s = 500;
        } else if (ft.startsWith(qt)) {
          s = Math.max(s, 460 * (qt.length / ft.length));
        } else if (qt.startsWith(ft) && ft.length > 2) {
          s = Math.max(s, 430 * (ft.length / qt.length));
        } else if (ft.includes(qt)) {
          s = Math.max(s, 360);
        } else if (qt.includes(ft) && ft.length > 2) {
          s = Math.max(s, 330);
        } else {
          const jw = jaroWinkler(qt, ft);
          if (jw > 0.96) s = Math.max(s, jw * 480);
          else if (jw > 0.9) s = Math.max(s, jw * 380);
          else if (jw > 0.83) s = Math.max(s, jw * 260);

          const dl = damerauLevenshtein(qt, ft);
          const dls = dlSim(qt, ft);
          if (dl === 1) s = Math.max(s, dls * 440);
          else if (dl === 2 && qt.length > 4) s = Math.max(s, dls * 300);
          else if (dl === 3 && qt.length > 6) s = Math.max(s, dls * 180);

          const sw = smithWaterman(qt, ft);
          if (sw > 0.85) s = Math.max(s, sw * 380);
          else if (sw > 0.65) s = Math.max(s, sw * 250);

          const bi = ngramSim(qt, ft, 2);
          if (bi > 0.85) s = Math.max(s, bi * 350);
          else if (bi > 0.65) s = Math.max(s, bi * 220);

          if (qt.length > 4 && ft.length > 4) {
            const tr = ngramSim(qt, ft, 3);
            if (tr > 0.7) s = Math.max(s, tr * 290);
          }

          if (qt.length === ft.length) {
            const kb = keyboardSim(qt, ft);
            if (kb > 0.85) s = Math.max(s, kb * 310);
            else if (kb > 0.7) s = Math.max(s, kb * 200);
          }

          if (qt.length > 2 && doubleMetaphoneMatch(qt, ft))
            s = Math.max(s, 260);
        }

        best = Math.max(best, s);
      }

      tokenScore += best * qw;
      if (best > 80) matchedCount++;
    }

    if (tokenWeightSum > 0) {
      const avg = tokenScore / tokenWeightSum;
      const coverage = matchedCount / queryTokens.length;
      const bonus = coverage >= 1.0 ? 1.35 : 0.55 + coverage * 0.7;
      fieldScore = Math.max(fieldScore, avg * bonus);
    }

    totalScore += fieldScore * weight;
  }

  const maxPossible = fields.reduce((acc, f) => acc + f.weight * 1000, 0);
  const normalised = (totalScore / maxPossible) * 1000;

  let matchType: MatchType;
  if (normalised >= 760) matchType = "exact";
  else if (normalised >= 500) matchType = "strong";
  else if (normalised >= 230) matchType = "close";
  else if (normalised >= 70) matchType = "possible";
  else matchType = "weak";

  return { total: normalised >= 20 ? normalised : -1, matchType };
}

// ══════════════════════════════════════════════════════════════════════════════
// SMART QUERY EXPANSION
// ══════════════════════════════════════════════════════════════════════════════
function expandQuery(query: string): string[] {
  const variants = new Set<string>();
  const q = query.trim().toLowerCase();
  variants.add(q);

  const isLong = q.length > 6;

  if (isLong) {
    for (let i = 0; i < q.length - 1; i++) {
      const arr = q.split("");
      [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
      variants.add(arr.join(""));
    }
    for (let i = 0; i < q.length; i++) {
      const deleted = q.slice(0, i) + q.slice(i + 1);
      if (deleted.length > 4) variants.add(deleted);
    }
  }

  const subs: Array<[RegExp, string]> = [
    [/ph/g, "f"],
    [/ff/g, "f"],
    [/f\b/g, "ph"],
    [/ck/g, "k"],
    [/k/g, "ck"],
    [/tion/g, "sion"],
    [/sion/g, "tion"],
    [/er\b/g, "or"],
    [/or\b/g, "er"],
    [/ise\b/g, "ize"],
    [/ize\b/g, "ise"],
    [/our\b/g, "or"],
    [/ae/g, "e"],
    [/oe/g, "o"],
    [/y\b/g, "ie"],
    [/ie\b/g, "y"],
  ];
  for (const [pat, rep] of subs) {
    try {
      const v = q.replace(pat, rep);
      if (v !== q && v.length > 2) variants.add(v);
    } catch {
      /* skip */
    }
  }

  if (q.includes(" ")) {
    variants.add(q.replace(/\s+/g, ""));
    q.split(/\s+/)
      .filter((w) => w.length > 2)
      .forEach((w) => variants.add(w));
  }

  return [...variants].slice(0, 12);
}

// ══════════════════════════════════════════════════════════════════════════════
// IN-MEMORY SEARCH HISTORY
// ══════════════════════════════════════════════════════════════════════════════
const _history: string[] = [];
function pushHistory(q: string) {
  const i = _history.indexOf(q);
  if (i !== -1) _history.splice(i, 1);
  _history.unshift(q);
  if (_history.length > 8) _history.pop();
}

// ══════════════════════════════════════════════════════════════════════════════
// DEBOUNCE HOOK
// ══════════════════════════════════════════════════════════════════════════════
function useDebounce<T>(value: T, delay: number): T {
  const [deb, setDeb] = useState(value);
  useEffect(() => {
    const h = setTimeout(() => setDeb(value), delay);
    return () => clearTimeout(h);
  }, [value, delay]);
  return deb;
}

// ══════════════════════════════════════════════════════════════════════════════
// TYPES
// ══════════════════════════════════════════════════════════════════════════════
interface ScoredBusiness extends Business {
  _score: number;
  _matchType: MatchType;
}

// ══════════════════════════════════════════════════════════════════════════════
// API FETCHER — tries EVERY pagination strategy until we have all results
//
// The root cause of "only 1 result for cafe": your backend probably defaults
// to returning a small page (e.g. 10) and the current code only sends one
// request. This fetcher:
//   1. Fires the search query with many limit/page-size param variants at once
//   2. Also fires each query token as a separate request (so "cafe latte" also
//      searches "cafe" and "latte" independently)
//   3. Merges + deduplicates everything by _id/id
// ══════════════════════════════════════════════════════════════════════════════

/** Different param names backends use for "give me everything" */
const LIMIT_PARAMS = [
  "limit=200",
  "per_page=200",
  "pageSize=200",
  "size=200",
  "count=200",
  "take=200",
];

async function fetchAll(
  rawQuery: string,
  signal: AbortSignal,
): Promise<Business[]> {
  const seen = new Set<string>();
  const merged: Business[] = [];

  const add = (items: Business[]) => {
    for (const b of items) {
      const k = bizKey(b);
      if (k && !seen.has(k)) {
        seen.add(k);
        merged.push(b);
      }
    }
  };

  // ── Build the full set of (query, limitParam) combinations ───────────────
  const variants = expandQuery(rawQuery);

  // Also fire individual tokens (fixes "cafe" buried inside multi-word query)
  const tokens = tokenise(rawQuery).filter(
    (t) => t.length > 2 && !STOP_WORDS.has(t),
  );
  const allQueries = [...new Set([...variants, ...tokens])];

  // Each query × each limit param variant → fire all in parallel
  const requests = allQueries.flatMap((q) =>
    LIMIT_PARAMS.map((lp) => {
      const url = `${API_ENDPOINTS.BUSINESSES}?search=${encodeURIComponent(q)}&${lp}`;
      return fetch(url, { signal })
        .then((r) => (r.ok ? r.json() : []))
        .then((data: unknown) => {
          // Handle both array response and { data: [] } / { businesses: [] } wrappers
          if (Array.isArray(data)) return data as Business[];
          if (data && typeof data === "object") {
            const obj = data as Record<string, unknown>;
            if (Array.isArray(obj.data)) return obj.data as Business[];
            if (Array.isArray(obj.businesses))
              return obj.businesses as Business[];
            if (Array.isArray(obj.results)) return obj.results as Business[];
            if (Array.isArray(obj.items)) return obj.items as Business[];
          }
          return [];
        })
        .catch(() => [] as Business[]);
    }),
  );

  const settled = await Promise.allSettled(requests);
  for (const r of settled) {
    if (r.status === "fulfilled") add(r.value);
  }

  return merged;
}

// ══════════════════════════════════════════════════════════════════════════════
// COMPONENT
// ══════════════════════════════════════════════════════════════════════════════
export default function SearchScreen({ onBusinessSelect }: SearchScreenProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [results, setResults] = useState<ScoredBusiness[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([..._history]);
  const abortRef = useRef<AbortController | null>(null);
  const debouncedQ = useDebounce(searchQuery, 280);

  const doSearch = useCallback(async (query: string) => {
    if (!query.trim()) {
      setResults([]);
      return;
    }

    abortRef.current?.abort();
    abortRef.current = new AbortController();
    const { signal } = abortRef.current;

    setLoading(true);
    setError(null);

    try {
      const all = await fetchAll(query, signal);

      const scored: ScoredBusiness[] = all
        .map((b) => {
          const { total, matchType } = scoreMatch(b, query);
          return { ...b, _score: total, _matchType: matchType };
        })
        .filter((b) => b._score >= 0)
        .sort((a, b) => b._score - a._score);

      setResults(scored);
    } catch (e: any) {
      if (e?.name === "AbortError") return;
      setError("Search failed. Please check your connection and try again.");
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    doSearch(debouncedQ);
  }, [debouncedQ, doSearch]);

  const handleSelect = (b: Business) => {
    pushHistory(searchQuery.trim());
    setHistory([..._history]);
    onBusinessSelect(b);
  };

  const clearSearch = () => {
    setSearchQuery("");
    setResults([]);
    setError(null);
  };

  const showResults = searchQuery.trim().length > 0;

  const grouped = useMemo(
    () => ({
      best: results.filter(
        (r) => r._matchType === "exact" || r._matchType === "strong",
      ),
      close: results.filter((r) => r._matchType === "close"),
      possible: results.filter(
        (r) => r._matchType === "possible" || r._matchType === "weak",
      ),
    }),
    [results],
  );

  // ── Sub-components ────────────────────────────────────────────────────────

  const MatchPill = React.memo(({ type }: { type: MatchType }) => {
    if (type === "exact" || type === "strong") return null;
    const cfg =
      type === "close"
        ? {
            label: "≈ Close match",
            bg: "#fef9c3",
            text: "#a16207",
            border: "#fde047",
          }
        : {
            label: "~ Possible match",
            bg: "#f3f4f6",
            text: "#6b7280",
            border: "#d1d5db",
          };
    return (
      <View
        style={[
          styles.pill,
          { backgroundColor: cfg.bg, borderColor: cfg.border },
        ]}
      >
        <Text style={[styles.pillText, { color: cfg.text }]}>{cfg.label}</Text>
      </View>
    );
  });

  const SectionHeader = React.memo(
    ({ label, count }: { label: string; count: number }) => (
      <View style={styles.sectionRow}>
        <Text style={styles.sectionLabel}>{label}</Text>
        <View style={styles.sectionBadge}>
          <Text style={styles.sectionCount}>{count}</Text>
        </View>
      </View>
    ),
  );

  const ResultCard = React.memo(({ b }: { b: ScoredBusiness }) => (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={() => handleSelect(b)}
    >
      <View style={styles.cardLeft}>
        <View style={styles.cardIcon}>
          <Text style={styles.cardIconText}>
            {(b.name ?? "?")[0].toUpperCase()}
          </Text>
        </View>
      </View>
      <View style={styles.cardBody}>
        <View style={styles.cardTitleRow}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {b.name}
          </Text>
          {(b._matchType === "exact" || b._matchType === "strong") && (
            <Zap
              size={12}
              color="#2563eb"
              style={{ marginLeft: 5, marginTop: 1 }}
            />
          )}
        </View>
        <Text style={styles.cardAddress} numberOfLines={1}>
          {b.address}
        </Text>
        <MatchPill type={b._matchType} />
      </View>
      <ChevronRight size={18} color="#9ca3af" />
    </Pressable>
  ));

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <View style={styles.screen}>
      <Text style={styles.screenTitle}>Search</Text>

      <View style={styles.searchBox}>
        <Search size={18} color="#2563eb" />
        <TextInput
          placeholder="Search businesses…"
          style={styles.input}
          placeholderTextColor="#9ca3af"
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoFocus
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
        />
        {loading ? (
          <ActivityIndicator size="small" color="#2563eb" />
        ) : searchQuery.length > 0 ? (
          <Pressable onPress={clearSearch} style={styles.clearButton}>
            <X size={14} color="#9ca3af" />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {showResults ? (
          <>
            <View style={styles.statsBar}>
              <Text style={styles.statsText}>
                {loading
                  ? "Searching…"
                  : `${results.length} result${results.length !== 1 ? "s" : ""}`}
              </Text>
              {results.length > 0 && !loading && (
                <Text style={styles.statsRanked}>Ranked by relevance</Text>
              )}
            </View>

            {!!error && (
              <View style={styles.errorBox}>
                <AlertCircle size={15} color="#ef4444" />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {!loading && results.length === 0 && !error && (
              <View style={styles.emptyBox}>
                <Search size={36} color="#d1d5db" />
                <Text style={styles.emptyTitle}>No results found</Text>
              </View>
            )}

            {grouped.best.length > 0 && (
              <>
                <SectionHeader
                  label="Best Matches"
                  count={grouped.best.length}
                />
                {grouped.best.map((b) => (
                  <ResultCard key={bizKey(b)} b={b} />
                ))}
              </>
            )}
            {grouped.close.length > 0 && (
              <>
                <SectionHeader
                  label="Close Matches"
                  count={grouped.close.length}
                />
                {grouped.close.map((b) => (
                  <ResultCard key={bizKey(b)} b={b} />
                ))}
              </>
            )}
            {grouped.possible.length > 0 && (
              <>
                <SectionHeader
                  label="Possible Matches"
                  count={grouped.possible.length}
                />
                {grouped.possible.map((b) => (
                  <ResultCard key={bizKey(b)} b={b} />
                ))}
              </>
            )}
          </>
        ) : (
          <>
            {history.length > 0 && (
              <>
                <Text style={styles.recentTitle}>Recent Searches</Text>
                {history.map((q, i) => (
                  <Pressable
                    key={i}
                    style={styles.recentItem}
                    onPress={() => setSearchQuery(q)}
                  >
                    <Search size={14} color="#9ca3af" />
                    <Text style={styles.recentText}>{q}</Text>
                  </Pressable>
                ))}
              </>
            )}
            <View style={styles.placeholder}>
              <View style={styles.placeholderIcon}>
                <Search size={28} color="#93c5fd" />
              </View>
              <Text style={styles.placeholderTitle}>Find any business</Text>
            </View>
          </>
        )}
        <View style={{ height: 48 }} />
      </ScrollView>
    </View>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// STYLES
// ══════════════════════════════════════════════════════════════════════════════
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#f9fafb",
    paddingHorizontal: 20,
    paddingTop: 50,
  },
  screenTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: "#1f2937",
    marginBottom: 16,
    textAlign: "center",
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#fff",
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 14,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: "#2563eb",
    shadowColor: "#2563eb",
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: "#1f2937",
  },
  clearButton: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#e5e7eb",
    alignItems: "center",
    justifyContent: "center",
  },
  statsBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  statsText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#374151",
  },
  statsRanked: {
    fontSize: 11,
    color: "#9ca3af",
    fontStyle: "italic",
  },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 20,
    marginBottom: 10,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#6b7280",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  sectionBadge: {
    backgroundColor: "#dbeafe",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 20,
  },
  sectionCount: {
    fontSize: 11,
    fontWeight: "700",
    color: "#1d4ed8",
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  cardPressed: {
    backgroundColor: "#eff6ff",
    borderColor: "#bfdbfe",
  },
  cardLeft: {
    marginRight: 12,
  },
  cardIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#eff6ff",
    alignItems: "center",
    justifyContent: "center",
  },
  cardIconText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#2563eb",
  },
  cardBody: {
    flex: 1,
    marginRight: 8,
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 3,
  },
  cardTitle: {
    fontWeight: "700",
    fontSize: 15,
    color: "#111827",
    flexShrink: 1,
  },
  cardAddress: {
    fontSize: 13,
    color: "#6b7280",
    marginBottom: 3,
  },
  pill: {
    alignSelf: "flex-start",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 20,
    borderWidth: 1,
    marginTop: 3,
  },
  pillText: {
    fontSize: 10,
    fontWeight: "600",
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#fef2f2",
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#fecaca",
  },
  errorText: {
    flex: 1,
    color: "#ef4444",
    fontSize: 14,
  },
  emptyBox: {
    alignItems: "center",
    gap: 12,
    padding: 40,
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1f2937",
  },
  emptyBody: {
    fontSize: 13,
    color: "#9ca3af",
    textAlign: "center",
    lineHeight: 20,
  },
  recentTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: "#9ca3af",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  recentItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  recentText: {
    fontSize: 15,
    color: "#374151",
  },
  placeholder: {
    alignItems: "center",
    paddingTop: 52,
    gap: 14,
    paddingHorizontal: 20,
  },
  placeholderIcon: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: "#eff6ff",
    alignItems: "center",
    justifyContent: "center",
  },
  placeholderTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#9ca3af",
  },
  placeholderSub: {
    fontSize: 13,
    color: "#c4c9d4",
    textAlign: "center",
    lineHeight: 20,
  },
});
