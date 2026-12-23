/**
 * What the Rathaus page sets besides the poems: scripts and figures in one
 * line, letters that are easily taken for each other, and the forms the
 * font keeps for a language or a feature.
 */
export interface Setting {
  text: string;
  language?: string;
}

/** Latin, other scripts, figures and symbols, side by side. */
export const MIXED: Setting[] = [
  { text: "U6 → 市政厅 12:45", language: "zh" },
  { text: "Ратуша × 市役所 × 시청", language: "ja" },
  { text: "3 coins, 3 монеты, コイン3枚, 동전 3개", language: "ko" },
  { text: "北京 2026年12月22日 −4℃", language: "zh" },
  { text: "€74,50 ≈ £64.20 ≈ ¥12,800", language: "en" },
  { text: "Łódź 7°, Győr −2°, 臺北 22°", language: "zh-TW" },
  { text: "№ 1047/Б, 2.º piso, 1.ª puerta", language: "es" },
  { text: "서울 4층 B동 #1207 (85㎡)", language: "ko" },
  { text: "「Rathaus」v0.300『試用版』", language: "ja" },
  { text: "ＡＣ１００Ｖ　消費税１０％", language: "ja" },
  { text: "f(x) = 2x² + {a|b} [H₂O]", language: "en" },
  { text: "⚡ 98% ⚠ 2 💰 1,240 🔒 0 ✅", language: "en" },
];

/** Characters a reader must be able to tell apart. */
export const PAIRS: string[] = [
  "Il1|",
  "O0QD",
  "5S 8B",
  "2Z 7?",
  "rn m",
  "cl d",
  "iıİI",
  "ЗЭ3",
  "ニ二",
  "ロ口",
  "カ力",
  "エ工",
  "ソンツシ",
  "未末",
  "己已巳",
  "“„”",
];

/** The regions that draw REGIONAL's characters their own way: OpenType's `locl`. */
export const REGIONS: { language: string; name: string }[] = [
  { language: "ja", name: "Japan" },
  { language: "zh", name: "Mainland China" },
  { language: "zh-TW", name: "Taiwan" },
  { language: "ko", name: "Korea" },
];
export const REGIONAL = "骨直角今誤";

/** The sizes the waterfall runs down, in CSS pixels. */
export const WATERFALL = [
  160,
  112,
  80,
  56,
  40,
  32,
  28,
  24,
  20,
  18,
  16,
  15,
  14,
  13,
  12,
  11,
  10,
  9,
  8,
];
