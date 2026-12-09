/**
 * The words a game's own catalog adds to the kit's: here, what the on-screen
 * keyboard says, which kit/i18n/kit_strings.ts does not carry yet. The mount
 * loads it in the language each picture is drawn in.
 */
export const CATALOG = {
  en: {
    controller: {
      textEntry: "Enter text",
      select: "Select",
      keyboardLanguage: "Language",
      keyboardLatin: "ABC",
      keyboardKana: "Hiragana",
      keyboardKatakana: "Katakana",
      keyboardPinyin: "Pinyin",
      keyboardHangul: "Hangul",
      keyboardShift: "Shift",
      keyboardSymbols: "Symbols",
      keyboardAccents: "Accents",
      keyboardReading: "Reading",
      keyboardCommit: "Insert",
      keyboardComposeHint: "Enter one reading, then choose a character.",
      keyboardNoCandidates: "No characters for this reading",
      keyboardLoading: "Loading character readings…",
      keyboardUnavailable: "Character readings unavailable",
      keyboardPrevious: "Previous",
      keyboardNext: "Next",
    },
  },
  ja: {
    common: { cancel: "キャンセル" },
    controller: {
      disconnected: "コントローラーが切断されました",
      reconnect:
        "コントローラーを再接続して決定するか、キーを押すかクリックして続けてください。",
      resume: "続ける",
      unbound: "未割り当て",
      textEntry: "テキストを入力",
      select: "選択",
      keyboardLanguage: "言語",
      keyboardLatin: "英字",
      keyboardKana: "ひらがな",
      keyboardKatakana: "カタカナ",
      keyboardShift: "シフト",
      keyboardSymbols: "記号",
      keyboardReading: "読み",
      keyboardCommit: "確定",
      keyboardComposeHint: "1文字分の読みを入力して、文字を選んでください。",
      keyboardNoCandidates: "この読みに対応する文字がありません",
      keyboardLoading: "文字の読みを読み込み中…",
      keyboardUnavailable: "文字の読みを利用できません",
      keyboardPrevious: "前へ",
      keyboardNext: "次へ",
    },
    titlescreen: {
      keyboard: {
        charactersHint: "{count} ／ {max} 文字",
        backspace: "削除",
        enter: "決定",
        space: "スペース",
      },
    },
  },
};
