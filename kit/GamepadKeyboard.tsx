import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "./i18n/i18n.ts";
import { platform } from "platform";
import { getFocusedNode, host, type HostNode } from "bureau/host";
import { Box, Field, Layer, Scroll, Text } from "bureau/primitives";
import { normalizeLanguage } from "./i18n/language.ts";
import {
  createDpadStepper,
  GamepadPriority,
  useGamepadFrame,
  usePadContext,
} from "./input/useGamepad.ts";
import {
  appendHangul,
  changeLastKana,
  deleteHangul,
  hiragana,
  katakana,
  PAD_LANGUAGE_NAMES,
  type PadKeyboard,
  padKeyboards,
  shiftedKey,
} from "./input/pad_text.ts";
import {
  type Direction,
  type KeyPlace,
  keySpan,
  nextKey,
  type PadKey,
  type PadKeyboardPage,
  type PadKeyRow,
  padKeyRows,
} from "./input/pad_keyboard.ts";
import { Button } from "./Bureau.tsx";
import { InputPrompt } from "./InputPrompt.tsx";
import type { MarkName } from "./Mark.tsx";
import { markPopoverOpen } from "./popoverState.ts";

interface GamepadKeyboardProps {
  initialValue?: string;
  maxLength?: number;
  capitalize?: boolean;
  /** Only ASCII fits the field (a city's name): ABC is its one keyboard. */
  ascii?: boolean;
  title?: string;
  onSubmit: (value: string) => void;
  onCancel: () => void;
}

type Readings = Record<"zh" | "zh-TW" | "ja", Record<string, string>>;
let readingsRequest: Promise<Readings> | undefined;
const CANDIDATES_PER_PAGE = 8;
/** A letter key's width with the gap after it, and the gap. */
const KEY_PITCH = 44;
const KEY_GAP = 4;
const DIRECTIONS = [
  ["menu_up", "up"],
  ["menu_down", "down"],
  ["menu_left", "left"],
  ["menu_right", "right"],
] as const satisfies readonly (readonly [string, Direction])[];
/** What the page key back to the letters says, per keyboard. */
const LETTERS_LABEL: Record<PadKeyboard, string> = {
  abc: "ABC",
  accents: "ABC",
  pinyin: "ABC",
  cyrillic: "АБВ",
  hiragana: "あいう",
  katakana: "アイウ",
  hangul: "한글",
};
/** A phone's two keys whose words would not fit: drawn, not written. */
const KEY_MARKS: Partial<Record<PadKey["kind"], MarkName>> = {
  shift: "shift",
  backspace: "backspace",
};
const SCRIPT_TITLE = {
  pinyin: "keyboardPinyin",
  hiragana: "keyboardKana",
  katakana: "keyboardKatakana",
  hangul: "keyboardHangul",
} as const;

/**
 * A phone's keyboard for a pad: the game's language picks the keyboards, its
 * own first, and LT and RT cycle them with ABC. The D-pad walks the keys row
 * by row (pad_keyboard.ts), A types, Y erases, Start enters and B cancels.
 * Native keyboards own full IMEs; this offers scripts and character
 * conversion.
 */
export function GamepadKeyboard({
  initialValue = "",
  maxLength = 256,
  capitalize = false,
  ascii = false,
  title,
  onSubmit,
  onCancel,
}: GamepadKeyboardProps) {
  const { t } = useTranslation("titlescreen");
  const { t: controllerText, i18n } = useTranslation("controller");
  const language = normalizeLanguage(i18n.resolvedLanguage ?? i18n.language);
  const keyboards: PadKeyboard[] = ascii ? ["abc"] : padKeyboards(language);
  const [keyboard, setKeyboard] = useState(keyboards[0]!);
  const [page, setPage] = useState<PadKeyboardPage>("letters");
  const [text, setText] = useState(initialValue);
  const [composition, setComposition] = useState("");
  const [shift, setShift] = useState(false);
  const [readings, setReadings] = useState<Readings | null>(null);
  const [readingsFailed, setReadingsFailed] = useState(false);
  const [candidatePage, setCandidatePage] = useState(0);
  const nodes = useRef(new Map<string, HostNode>());
  // The key to stand on when the focused one goes, as a reading's
  // candidates do once one is chosen.
  const homeKey = useRef("key:0:0");
  const previousFocus = useRef(getFocusedNode());
  const dpad = useRef(createDpadStepper()).current;
  const isKana = keyboard === "hiragana" || keyboard === "katakana";
  const composes = isKana || keyboard === "pinyin";
  const converting = composes && page === "letters";
  const characters = Array.from(text);

  usePadContext("menu", true, GamepadPriority.MODAL + 10);
  useEffect(() => markPopoverOpen(), []);
  useLayoutEffect(() => {
    const previous = previousFocus.current;
    host.focus(nodes.current.get(homeKey.current) ?? null);
    return () => host.focus(previous);
  }, []);
  useEffect(() => {
    if (!composes) return;
    let active = true;
    readingsRequest ??= platform.assets.text("/keyboards/readings.json").then(
      (data) => {
        if (!data) throw new Error("Missing controller character readings");
        const parsed = JSON.parse(data) as Readings;
        const valid = [parsed?.zh, parsed?.["zh-TW"], parsed?.ja].every((map) =>
          map !== null && typeof map === "object" && !Array.isArray(map) &&
          Object.values(map).every((value) => typeof value === "string")
        );
        if (!valid) throw new Error("Invalid controller character readings");
        return parsed;
      },
    ).catch((error) => {
      readingsRequest = undefined;
      throw error;
    });
    void readingsRequest.then((data) => {
      if (active) {
        setReadings(data);
        setReadingsFailed(false);
      }
    }).catch(() => {
      if (active) setReadingsFailed(true);
    });
    return () => {
      active = false;
    };
  }, [composes]);

  const insert = (value: string): boolean => {
    if (Array.from(text + value).length > maxLength) return false;
    setText(text + value);
    setComposition("");
    setCandidatePage(0);
    return true;
  };
  const type = (char: string) => {
    setShift(false);
    if (converting) {
      if (composition.length >= 24) return;
      setComposition(composition + char);
      setCandidatePage(0);
      return;
    }
    if (keyboard === "hangul" && page === "letters") {
      const value = appendHangul(text, char);
      if (Array.from(value).length <= maxLength) setText(value);
      return;
    }
    const startsWord = text === "" || /[ .-]$/.test(text);
    const value = capitalize && startsWord ? shiftedKey(char, language) : char;
    insert(composition + value);
  };
  const backspace = () => {
    if (composition) {
      setComposition(Array.from(composition).slice(0, -1).join(""));
      setCandidatePage(0);
      return;
    }
    setText(
      keyboard === "hangul"
        ? deleteHangul(text)
        : characters.slice(0, -1).join(""),
    );
  };
  const submit = () => {
    if (composition) insert(composition);
    else onSubmit(text);
  };
  const chooseKeyboard = (value: PadKeyboard) => {
    if (composition && !insert(composition)) return;
    setReadingsFailed(false);
    setKeyboard(value);
    setPage("letters");
    setShift(false);
  };
  const cycleKeyboard = (step: 1 | -1) => {
    const at = keyboards.indexOf(keyboard);
    chooseKeyboard(
      keyboards[(at + step + keyboards.length) % keyboards.length]!,
    );
  };

  const query = keyboard === "pinyin"
    ? composition.toLowerCase().replaceAll("ü", "v")
    : hiragana(composition);
  const readingLanguage = keyboard !== "pinyin"
    ? "ja"
    : language === "zh-TW"
    ? "zh-TW"
    : "zh";
  const candidates = Array.from(readings?.[readingLanguage][query] ?? "");
  const pageCount = Math.max(
    1,
    Math.ceil(candidates.length / CANDIDATES_PER_PAGE),
  );
  const shownPage = Math.min(candidatePage, pageCount - 1);
  const pageCandidates = candidates.slice(
    shownPage * CANDIDATES_PER_PAGE,
    (shownPage + 1) * CANDIDATES_PER_PAGE,
  );
  const turns: PadKey[] = [{ kind: "turn", step: -1 }, {
    kind: "turn",
    step: 1,
  }];
  const candidateRow: PadKeyRow | null = composition
    ? {
      indent: 0,
      keys: [
        { kind: "commit" },
        ...pageCandidates.map((char): PadKey => ({ kind: "candidate", char })),
        ...(pageCount > 1 ? turns : []),
      ],
    }
    : null;
  const keyRows = padKeyRows(keyboard, page, language);
  // What the D-pad walks: a reading's candidates over the keys.
  const rows = candidateRow ? [candidateRow, ...keyRows] : keyRows;
  const firstKeyRow = candidateRow ? 1 : 0;
  const idOf = (row: number, col: number) =>
    row < firstKeyRow ? `candidate:${col}` : `key:${row - firstKeyRow}:${col}`;

  const placeOfFocus = (): KeyPlace | null => {
    const focused = getFocusedNode();
    for (let row = 0; row < rows.length; row++) {
      for (let col = 0; col < rows[row]!.keys.length; col++) {
        if (nodes.current.get(idOf(row, col)) === focused) return { row, col };
      }
    }
    return null;
  };
  const move = (direction: Direction) => {
    const at = placeOfFocus();
    const to = at ? nextKey(rows, at, direction) : { row: 0, col: 0 };
    host.focus(nodes.current.get(idOf(to.row, to.col)) ?? null);
  };
  // Focus starts on the first key and comes back to the last one typed
  // whenever the key it stood on goes.
  useLayoutEffect(() => {
    const focused = getFocusedNode();
    if (focused && host.connected(focused)) return;
    host.focus(
      nodes.current.get(homeKey.current) ?? nodes.current.get("key:0:0") ??
        null,
    );
  });

  useGamepadFrame((input) => {
    if (!input.connected) return;
    for (const [action, direction] of DIRECTIONS) {
      if (dpad(input, action, direction)) move(direction);
    }
    const focused = getFocusedNode();
    if (input.wasPressed("menu_confirm") && focused && placeOfFocus()) {
      host.press(focused);
    }
    if (input.wasPressed("menu_back")) onCancel();
    if (input.wasPressed("menu_tertiary")) backspace();
    if (input.wasPressed("menu_start")) submit();
    if (input.wasPressed("menu_keyboard_previous")) cycleKeyboard(-1);
    if (input.wasPressed("menu_keyboard_next")) cycleKeyboard(1);
  }, { priority: GamepadPriority.MODAL + 10 });

  const charLabel = (char: string) => {
    if (keyboard === "pinyin" && page === "letters" && char === "v") return "ü";
    if (keyboard === "katakana" && page === "letters") return katakana(char);
    return shift ? shiftedKey(char, language) : char;
  };
  const keyLabel = (key: PadKey): string => {
    switch (key.kind) {
      case "char":
        return charLabel(key.char);
      case "candidate":
        return key.char;
      case "page":
        return key.page === "letters"
          ? LETTERS_LABEL[keyboard]
          : key.page === "numbers"
          ? "123"
          : "#+=";
      case "shift":
      case "backspace":
        return "";
      case "space":
        return t("keyboard.space");
      case "enter":
        return t("keyboard.enter");
      case "voicing":
        return "゛゜";
      case "small":
        return "ぁあ";
      case "commit":
        return controllerText("keyboardCommit");
      case "turn":
        return controllerText(
          key.step < 0 ? "keyboardPrevious" : "keyboardNext",
        );
    }
  };
  const pressKey = (key: PadKey, id: string) => {
    switch (key.kind) {
      case "char":
        homeKey.current = id;
        return type(charLabel(key.char));
      case "candidate":
        return insert(key.char);
      case "page":
        setShift(false);
        return setPage(key.page);
      case "shift":
        return setShift(!shift);
      case "backspace":
        return backspace();
      case "space":
        return insert(composition + " ");
      case "enter":
        return submit();
      case "voicing":
      case "small":
        setComposition(changeLastKana(composition, key.kind === "small"));
        return setCandidatePage(0);
      case "commit":
        return insert(composition);
      case "turn":
        return setCandidatePage(shownPage + key.step);
    }
  };
  const keyboardName = (value: PadKeyboard) =>
    value === "abc"
      ? "ABC"
      : value === "accents" || value === "cyrillic"
      ? PAD_LANGUAGE_NAMES[language]
      : controllerText(SCRIPT_TITLE[value]);

  const renderRow = (row: number) => (
    <Box key={idOf(row, 0)} gap={KEY_GAP}>
      {rows[row]!.indent > 0 && (
        <Box width={rows[row]!.indent * KEY_PITCH - KEY_GAP} shrink={0} />
      )}
      {rows[row]!.keys.map((key, col) => {
        const id = idOf(row, col);
        const isWord = key.kind !== "char" && key.kind !== "candidate";
        const mark = KEY_MARKS[key.kind];
        return (
          <Box
            key={id}
            width={keySpan(key) * KEY_PITCH - KEY_GAP}
            shrink={0}
          >
            <Button
              fill
              flush
              mark={mark}
              pressed={key.kind === "shift" && shift}
              ref={(node) => {
                if (node) nodes.current.set(id, node);
                else nodes.current.delete(id);
              }}
              onPress={() => pressKey(key, id)}
            >
              {!mark && (
                <Text typeStyle={isWord ? "ui-12-solid" : "ui-18-solid"}>
                  {keyLabel(key)}
                </Text>
              )}
            </Button>
          </Box>
        );
      })}
    </Box>
  );

  return (
    <Layer stacking="popup" cover>
      <Box width="100%" height="100%" justify="center" align="center">
        <Box
          position="absolute"
          inset={{ top: 0, right: 0, bottom: 0, left: 0 }}
          fill="db32-black"
          opacity={0.7}
        />
        <Box
          surface="frame"
          fill="face"
          ink="ink"
          direction="column"
          padding={16}
          gap={10}
          width="94%"
          maxWidth={720}
          maxHeight="94%"
        >
          <Text typeStyle="ui-20-solid" align="center" role="heading">
            {title ?? controllerText("textEntry")}
          </Text>
          {keyboards.length > 1 && (
            <Box justify="center" align="center" gap={8}>
              <InputPrompt action="menu_keyboard_previous" device="gamepad" />
              {keyboards.map((value) => (
                <Button
                  key={value}
                  size="compact"
                  tabStop={false}
                  pressed={value === keyboard}
                  onPress={() => chooseKeyboard(value)}
                >
                  {keyboardName(value)}
                </Button>
              ))}
              <InputPrompt action="menu_keyboard_next" device="gamepad" />
            </Box>
          )}
          <Scroll
            direction="column"
            gap={8}
            shrink={1}
            minHeight={0}
            scrollbar="auto"
          >
            {/* This field is already inside the keyboard: activating it must not open another one. */}
            <Field
              value={text}
              onChange={(value) =>
                setText(Array.from(value).slice(0, maxLength).join(""))}
              width="100%"
              height={40}
              typeStyle="ui-20-solid"
            />
            <Box justify="between" align="center">
              <Text typeStyle="ui-12-solid" ink="ink-neutral">
                {t("keyboard.charactersHint", {
                  count: characters.length,
                  max: maxLength,
                })}
              </Text>
              {converting && (
                <Text typeStyle="ui-12-solid" ink="ink-neutral">
                  {controllerText("keyboardComposeHint")}
                </Text>
              )}
            </Box>
            {composition && (
              <Box
                direction="column"
                gap={4}
                surface="well"
                fill="paper"
                padding={6}
              >
                <Box gap={8} align="center">
                  <Text typeStyle="ui-14-solid">
                    {controllerText("keyboardReading")}
                  </Text>
                  <Text typeStyle="ui-20-solid">{composition}</Text>
                </Box>
                {renderRow(0)}
                {candidates.length === 0 && (
                  <Text typeStyle="ui-14-solid">
                    {controllerText(
                      readingsFailed
                        ? "keyboardUnavailable"
                        : readings
                        ? "keyboardNoCandidates"
                        : "keyboardLoading",
                    )}
                  </Text>
                )}
              </Box>
            )}
            {/* Rows start at their indents, the block centred. */}
            <Box justify="center">
              <Box direction="column" gap={KEY_GAP}>
                {keyRows.map((_, index) => renderRow(firstKeyRow + index))}
              </Box>
            </Box>
          </Scroll>
          <Box justify="center" gap={8} wrap>
            <Button
              size="compact"
              tabStop={false}
              onPress={backspace}
              disabled={!text && !composition}
            >
              <InputPrompt action="menu_tertiary" device="gamepad" />
              {t("keyboard.backspace")}
            </Button>
            <Button size="compact" tabStop={false} isDefault onPress={submit}>
              <InputPrompt action="menu_start" device="gamepad" />
              {composition
                ? controllerText("keyboardCommit")
                : t("keyboard.enter")}
            </Button>
            <Button size="compact" tabStop={false} onPress={onCancel}>
              <InputPrompt action="menu_back" device="gamepad" />
              {t("cancel")}
            </Button>
          </Box>
          <Box justify="center" align="center" gap={6}>
            <InputPrompt action="menu_confirm" device="gamepad" />
            <Text typeStyle="ui-14-solid">{controllerText("select")}</Text>
          </Box>
        </Box>
      </Box>
    </Layer>
  );
}
