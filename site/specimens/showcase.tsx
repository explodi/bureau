/**
 * The pictures the home and foundations pages show: the kit's materials
 * (type, bevels, patterns, the two chromes) and one window in five
 * languages. The library's sections are in groups.ts.
 */
import { useState } from "react";
import { Box, Image, Text } from "bureau/primitives";
import type { Recipe, TypeStyle } from "bureau/primitives";
import type { Pattern } from "bureau/kit/tokens.ts";
import {
  BodyText,
  Button,
  CloseButton,
  Container,
  StatusBar,
  Toolbar,
  ToolbarSeparator,
  Well,
  Window,
} from "bureau/kit/Bureau.tsx";
import { MenuBar } from "bureau/kit/MenuBar.tsx";
import { List, ListLabel, ListRow } from "bureau/kit/List.tsx";
import { Meter } from "bureau/kit/Meter.tsx";
import {
  Instrument,
  InstrumentBody,
  InstrumentFooter,
  InstrumentFooterActions,
  InstrumentFooterInfo,
  InstrumentFooterLine,
  InstrumentMainKey,
  InstrumentScoreHeader,
  InstrumentSection,
} from "bureau/kit/Instrument.tsx";
import { StatList } from "bureau/kit/StatList.tsx";
import { Stamp } from "bureau/kit/Readouts.tsx";
import { HudKey, HudKeyRow } from "bureau/kit/HudKey.tsx";
import { Badge } from "bureau/kit/Badge.tsx";
import { InputPrompt } from "bureau/kit/InputPrompt.tsx";
import { formatMessage } from "bureau/kit/i18n/message_format.ts";
import { formatNumber } from "bureau/kit/i18n/format.ts";
import type { Specimen, SpecimenGroup } from "./specimen.ts";
import { Plate, Row } from "./plate.tsx";

/* ── One window, five languages ───────────────────────────────────────── */

type TreasuryStrings = {
  title: string;
  found: string;
  balance: string;
  keep: string;
  sell: string;
};

const TREASURY: Record<string, TreasuryStrings> = {
  en: {
    title: "Treasury",
    found: "You found {count, plural, one {# coin} other {# coins}}.",
    balance: "Balance: {balance}",
    keep: "Keep",
    sell: "Sell",
  },
  pl: {
    title: "Skarbiec",
    found:
      "Znaleziono {count, plural, one {# monetę} few {# monety} many {# monet} other {# monety}}.",
    balance: "Saldo: {balance}",
    keep: "Zatrzymaj",
    sell: "Sprzedaj",
  },
  ru: {
    title: "Казна",
    found:
      "Вы нашли {count, plural, one {# монету} few {# монеты} many {# монет} other {# монеты}}.",
    balance: "Баланс: {balance}",
    keep: "Оставить",
    sell: "Продать",
  },
  ja: {
    title: "金庫",
    found: "コインを{count, plural, other {#枚}}見つけた。",
    balance: "残高：{balance}",
    keep: "持っておく",
    sell: "売る",
  },
  zh: {
    title: "金库",
    found: "找到了{count, plural, other {#枚}}金币。",
    balance: "余额：{balance}",
    keep: "保留",
    sell: "出售",
  },
};

/** The same window in any language: its plurals and figures are the kit's. */
function Treasury({ language }: { language: string }) {
  const strings = TREASURY[language]!;
  return (
    <Window title={strings.title} width={300}>
      <Box direction="column" gap={6} padding={16}>
        {[1, 3, 5, 22].map((count) => (
          <BodyText key={count}>
            {formatMessage(strings.found, { count }, language)}
          </BodyText>
        ))}
        <BodyText>
          {formatMessage(strings.balance, {
            balance: formatNumber(1234567.5, language),
          }, language)}
        </BodyText>
      </Box>
      <Box gap={8} padding={[0, 16, 16, 16]} justify="end">
        <Button>{strings.keep}</Button>
        <Button>{strings.sell}</Button>
      </Box>
    </Window>
  );
}

function TreasuryEnglishSpecimen() {
  return <Treasury language="en" />;
}

function TreasuryPolishSpecimen() {
  return <Treasury language="pl" />;
}

function TreasuryRussianSpecimen() {
  return <Treasury language="ru" />;
}

function TreasuryJapaneseSpecimen() {
  return <Treasury language="ja" />;
}

function TreasuryChineseSpecimen() {
  return <Treasury language="zh" />;
}

/* ── Materials ────────────────────────────────────────────────────────── */

const TYPE_STYLES: TypeStyle[] = [
  "ui-32-solid",
  "ui-24-solid",
  "ui-18-solid",
  "ui-15-solid",
  "ui-13-solid",
  "bold-pixels-32-solid",
  "bold-pixels-ui-16",
  "mono-16-solid",
  "mono-12-solid",
  "serif-20-solid",
];

function TypeStylesSpecimen() {
  return (
    <Plate gap={10} width={640}>
      {TYPE_STYLES.map((style) => (
        <Box key={style} gap={16} align="baseline">
          <Box width={170} shrink={0}>
            <Text typeStyle="mono-12-solid" ink="ink-neutral">{style}</Text>
          </Box>
          <Text typeStyle={style} lines={1}>Harbour tolls rise by 4%</Text>
        </Box>
      ))}
    </Plate>
  );
}

const RECIPES: Recipe[] = [
  "raised",
  "pressed",
  "danger-raised",
  "plate",
  "well",
  "well-framed",
  "frame",
  "titlebar",
  "groupbox",
  "keycap",
  "thumb",
  "severity-tile",
];

function BevelsSpecimen() {
  return (
    <Plate direction="row" gap={14} width={640}>
      <Box direction="row" wrap gap={[18, 14]}>
        {RECIPES.map((recipe) => (
          <Box key={recipe} direction="column" gap={6} width={86}>
            <Box surface={recipe} fill="face" width={86} height={52} />
            <Text typeStyle="mono-11-solid" ink="ink-neutral">{recipe}</Text>
          </Box>
        ))}
      </Box>
    </Plate>
  );
}

const PATTERN_NAMES: Pattern[] = [
  "ledger",
  "stipple-shade",
  "stipple-mid",
  "hatch",
  "hatch-shade",
  "progress-blocks",
  "census-grid",
  "leader",
];

function PatternsSpecimen() {
  return (
    <Plate width={640}>
      <Box direction="row" wrap gap={[18, 14]}>
        {PATTERN_NAMES.map((pattern) => (
          <Box key={pattern} direction="column" gap={6} width={133}>
            <Box
              surface="well"
              fill="paper"
              pattern={pattern}
              width={133}
              height={64}
            />
            <Text typeStyle="mono-11-solid" ink="ink-neutral">{pattern}</Text>
          </Box>
        ))}
      </Box>
    </Plate>
  );
}

function ChromePanel({ chrome }: { chrome: "light" | "dark" }) {
  return (
    <Plate chrome={chrome === "dark" ? "dark" : undefined} width={300}>
      <Text typeStyle="ui-18-solid">Harbour district</Text>
      <Box
        direction="column"
        gap={4}
        padding={10}
        surface="well"
        fill="paper"
        width="100%"
      >
        <Row gap={6}>
          <Box grow={1}>
            <Text typeStyle="ui-15-solid">Ships docked</Text>
          </Box>
          <Text typeStyle="mono-14-solid">14</Text>
        </Row>
        <Row gap={6}>
          <Box grow={1}>
            <Text typeStyle="ui-15-solid" ink="ink-good">Tolls</Text>
          </Box>
          <Text typeStyle="mono-14-solid" ink="ink-good">+2,310</Text>
        </Row>
        <Row gap={6}>
          <Box grow={1}>
            <Text typeStyle="ui-15-solid" ink="ink-bad">Upkeep</Text>
          </Box>
          <Text typeStyle="mono-14-solid" ink="ink-bad">−860</Text>
        </Row>
      </Box>
      <Row>
        <Button>Inspect</Button>
        <Button variant="danger">Close port</Button>
      </Row>
    </Plate>
  );
}

function ChromesSpecimen() {
  return (
    <Box gap={16}>
      <ChromePanel chrome="light" />
      <ChromePanel chrome="dark" />
    </Box>
  );
}

/* ── The home page's hero ─────────────────────────────────────────────── */

/** The HUD's pictures, eleven pixels a side. */
const HUD_ART = {
  pause:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAsAAAALCAYAAACprHcmAAAAJklEQVR42mNgoBVgZGBgYPj///9/uAAjIyOMjS7ORIrJw14x7QAAI3IIDs9rSpAAAAAASUVORK5CYII=",
  play:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAsAAAALCAYAAACprHcmAAAANElEQVR42mNgIBf8////Pz55JlI0MJFiAxMpTmIixQ94FTMyMjISpRhdIU7F2BSSHM4kAQCJ7hgDm2/lDQAAAABJRU5ErkJggg==",
  fast:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAsAAAALCAYAAACprHcmAAAALUlEQVR42mNgoCn4////f2LEmEjRwESKDUykOAlDMSMjIyMuMSZiFZIcGrQDAALsJ/MvNWATAAAAAElFTkSuQmCC",
  layers:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAsAAAALCAYAAACprHcmAAAASklEQVR42mNkQAPReQ//M+AATAwkAEYYI/7sE5wm/ln4l3STWX5/MoOaGIQhmXJ7HfluJs0ZxChaOkmekfSgQ3gQE7DynWIk280A2uwTIvowg1wAAAAASUVORK5CYII=",
  mail:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAsAAAALCAYAAACprHcmAAAAQklEQVR42mNgIAEw/v///z+xipkYGBgY5qzbgVcRXP4/FMxeu/0/NoAszoBLAhufAZdJ2GxiIGQ1MiA9NGiimCQAAByOtGNJ2Gg8AAAAAElFTkSuQmCC",
} as const;

const BUDGET_MENUS = [
  { label: "Ledger", items: [{ label: "New budget" }, { label: "Save" }] },
  { label: "Edit", items: [{ label: "Undo" }] },
  { label: "View", items: [{ label: "Grid lines" }] },
  { label: "Reports", items: [{ label: "Year to date" }] },
];

const DEPARTMENTS = [
  { name: "Harbour", note: "6 piers, 14 ships docked", amount: "$48,200" },
  { name: "Schools", note: "12 buildings, 3,140 pupils", amount: "$31,750" },
  { name: "Waste", note: "Over budget by 8%", amount: "$22,900", bad: true },
  { name: "Parks", note: "4 squares, 2 fountains", amount: "$6,400" },
];

/** A harbour town's screen: a window opened over the map, an instrument kept
 * on it, the HUD's keys and the pad's prompts. */
function HeroSpecimen() {
  const [piers, setPiers] = useState(6);
  return (
    <Box width={1040} height={640} overflow="hidden">
      <Box position="absolute" inset={{ top: 0, left: 0 }}>
        <Image source="/art/world.png" pixelScale={2} />
      </Box>
      <Box position="absolute" inset={{ top: 24, left: 24 }}>
        <Window
          width={460}
          title="Budget, year 14"
          titleBarExtras={<CloseButton label="Close" />}
        >
          <MenuBar menus={BUDGET_MENUS} />
          <Toolbar>
            <Button variant="toolbar" mark="left" />
            <Button variant="toolbar" mark="right" />
            <ToolbarSeparator />
            <Button variant="toolbar" mark="minus" />
            <Button variant="toolbar" mark="plus" />
            <ToolbarSeparator />
            <Button>Put to vote</Button>
          </Toolbar>
          <Container layout={{ padding: 12, gap: 12, direction: "column" }}>
            <Well>
              <List title="Spending, this year">
                {DEPARTMENTS.map((department, index) => (
                  <ListRow key={department.name} selected={index === 0}>
                    <ListLabel
                      title={department.name}
                      subtitle={department.note}
                      subtitleTone={department.bad ? "bad" : undefined}
                    />
                    <Text typeStyle="ui-15-solid">{department.amount}</Text>
                  </ListRow>
                ))}
              </List>
            </Well>
            <Meter value={0.72} label="Taxes collected" />
          </Container>
          <StatusBar
            pills={[
              { key: "funds", label: "$1.24M" },
              { key: "deficit", label: "DEFICIT", alert: true },
            ]}
          >
            Waste collection costs more than it did last year.
          </StatusBar>
        </Window>
      </Box>
      <Instrument>
        <InstrumentScoreHeader
          heading="Harbour district"
          badge={<Stamp glyph large tone="good">A</Stamp>}
          facts={[
            { text: `${piers} piers` },
            { text: "Trade rising", tone: "good" },
          ]}
        />
        <InstrumentBody>
          <InstrumentSection title="Trade" last>
            <StatList
              items={[
                { label: "Ships docked", value: "14" },
                { label: "Tolls", value: "+$2,310", ink: "ink-good" },
                { label: "Upkeep", value: "−$860", ink: "ink-bad" },
                { label: "Dock workers", value: "212 / 240" },
              ]}
            />
          </InstrumentSection>
        </InstrumentBody>
        <InstrumentFooter actionable>
          <InstrumentFooterInfo>
            <InstrumentFooterLine>Next pier $18,000</InstrumentFooterLine>
          </InstrumentFooterInfo>
          <InstrumentFooterActions>
            <InstrumentMainKey onPress={() => setPiers(piers + 1)}>
              Build pier
            </InstrumentMainKey>
          </InstrumentFooterActions>
        </InstrumentFooter>
      </Instrument>
      <Box
        position="absolute"
        inset={{ bottom: 16, left: 360 }}
        chrome="dark"
        fill="face"
        surface="frame"
        ink="ink"
        padding={[6, 12]}
        gap={16}
        align="center"
      >
        <Box gap={6} align="center">
          <InputPrompt action="map_choose" device="gamepad" />
          <Text typeStyle="ui-15-solid">Build</Text>
        </Box>
        <Box gap={6} align="center">
          <InputPrompt action="menu_tab_next" device="gamepad" />
          <Text typeStyle="ui-15-solid">Rotate</Text>
        </Box>
        <Box gap={6} align="center">
          <InputPrompt action="map_back" device="gamepad" />
          <Text typeStyle="ui-15-solid">Back</Text>
        </Box>
      </Box>
      <HudKeyRow side="left">
        <HudKey icon={HUD_ART.pause} />
        <HudKey icon={HUD_ART.play} pressed />
        <HudKey icon={HUD_ART.fast} />
      </HudKeyRow>
      <HudKeyRow side="right">
        <HudKey icon={HUD_ART.layers} />
        <HudKey icon={HUD_ART.mail}>
          <Badge>3</Badge>
        </HudKey>
      </HudKeyRow>
    </Box>
  );
}

/** The interface's smallest sizes, on a screen with one pixel to a point. */
function RathausSmallSpecimen() {
  const sizes = [9, 10, 11, 12, 13, 14, 15, 16, 18];
  return (
    <Plate gap={5} padding={10}>
      {sizes.map((size) => (
        <Row key={size} gap={8}>
          <Box width={14}>
            <Text typeStyle="ui-10-card">{String(size)}</Text>
          </Box>
          <Text typeStyle="ui-15-solid" scale={size / 15} nowrap>
            Zimmer 12, 9:45 市役所 시청 Ратуша €860
          </Text>
        </Row>
      ))}
    </Plate>
  );
}

const DEPARTURES = [
  ["English", "Central Station", "06:15"],
  ["Español", "Próxima salida, línea 5", "06:24"],
  ["Deutsch", "Hauptbahnhof, Müllerstraße", "06:37"],
  ["Türkçe", "Şehir merkezi, ulaşım", "06:42"],
  ["Русский", "Центральная станция", "06:56"],
  ["Українська", "Київ, приміські поїзди", "07:09"],
  ["日本語", "中央駅、次の電車", "07:21"],
  ["简体中文", "中央车站，下一班车", "07:35"],
  ["繁體中文", "中央車站，下一班車", "07:46"],
  ["한국어", "중앙역, 다음 열차", "08:00"],
] as const;

/** The font's own picture, for its folder's README. */
function RathausBoardSpecimen() {
  return (
    <Box
      direction="column"
      width={780}
      padding={[30, 36, 34, 36]}
      gap={12}
      fill="db32-yellow-bright"
      ink="db32-black"
    >
      <Text typeStyle="ui-18-solid" scale={5.4}>Rathaus</Text>
      <Box height={2} fill="db32-black" margin={[4, 0]} />
      {DEPARTURES.map(([language, place, time]) => (
        <Box key={language} align="center">
          <Box width={184}>
            <Text typeStyle="ui-18-solid">{language}</Text>
          </Box>
          <Box grow={1}>
            <Text typeStyle="ui-22-compact">{place}</Text>
          </Box>
          <Text typeStyle="ui-22-compact">{time}</Text>
        </Box>
      ))}
    </Box>
  );
}

const LANGUAGE_SPECIMENS: Specimen[] = [
  ["en", TreasuryEnglishSpecimen],
  ["pl", TreasuryPolishSpecimen],
  ["ru", TreasuryRussianSpecimen],
  ["ja", TreasuryJapaneseSpecimen],
  ["zh", TreasuryChineseSpecimen],
].map(([language, render]) => ({
  id: `treasury-${language}`,
  title: "One window, five languages",
  about:
    "The same TSX in English, Polish, Russian, Japanese and Chinese. The plurals and the figures come from the kit's own message format and number tables, and each language uses its own line breaks.",
  source: "kit/i18n/message_format.ts",
  names: ["formatMessage"],
  language: language as string,
  render: render as () => React.ReactNode,
}));

/* ── One window, as shipped and as a game changes it ──────────────────── */

function Harbour() {
  return (
    <Window title="Harbour" width={300}>
      <Box direction="column" gap={12} padding={16}>
        <Well>
          <List title="At the quay">
            <ListRow selected>
              <ListLabel title="The Marigold" subtitle="Salt and timber" />
            </ListRow>
            <ListRow>
              <ListLabel title="The Old Heron" subtitle="Empty" />
            </ListRow>
          </List>
        </Well>
        <Meter value={0.64} label="Hold" />
      </Box>
      <Box gap={8} padding={[0, 16, 16, 16]} justify="end">
        <Button>Unload</Button>
        <Button>Set sail</Button>
      </Box>
    </Window>
  );
}

function YoursShippedSpecimen() {
  return <Harbour />;
}

function YoursChangedSpecimen() {
  return <Harbour />;
}

export const SHOWCASE: SpecimenGroup = {
  id: "showcase",
  title: "Foundations",
  about: "",
  specimens: [
    {
      id: "hero",
      title: "A harbour town",
      about:
        "A window opened over the map, an instrument kept on it, the HUD's keys and the pad's prompts.",
      source: "kit/Bureau.tsx",
      names: ["Window"],
      render: HeroSpecimen,
      window: { width: 1048, height: 648 },
      xray: true,
    },
    ...LANGUAGE_SPECIMENS,
    {
      id: "rathaus-board",
      title: "Rathaus",
      about: "Ten languages on a departures board.",
      source: "kit/tokens.ts",
      names: ["TYPE_METRICS"],
      render: RathausBoardSpecimen,
    },
    {
      id: "rathaus-small",
      title: "Rathaus at small sizes",
      about: "9 to 18 pixels on an ordinary screen.",
      source: "kit/tokens.ts",
      names: ["TYPE_METRICS"],
      render: RathausSmallSpecimen,
      scale: 1,
    },
    {
      id: "type-styles",
      title: "Type styles",
      about:
        "Each type style names its face role, its size and an explicit line height. The `ui-18-solid` style uses Rathaus in every language.",
      source: "kit/tokens.ts",
      names: ["TYPE_METRICS"],
      render: TypeStylesSpecimen,
    },
    {
      id: "bevels",
      title: "Bevel recipes",
      about:
        "A bevel is a list of lines: a side, a width and an ink. Role inks such as `highlight` and `shadow` are restated by each chrome, so one recipe draws on both.",
      source: "kit/tokens.ts",
      names: ["BEVELS"],
      render: BevelsSpecimen,
    },
    {
      id: "patterns",
      title: "Patterns",
      about:
        "Grounds a box can carry under its bevel and its content: ledger lines, stipples for what is out of reach, hatching for what is out of service.",
      source: "kit/tokens.ts",
      names: ["PATTERNS"],
      render: PatternsSpecimen,
    },
    {
      id: "chromes",
      title: "Two chromes",
      about:
        'The light chrome is for windows a player opens and closes; the dark one is for instruments kept over the game. `chrome="dark"` on any box restates every role ink below it.',
      source: "kit/tokens.ts",
      names: ["CHROMES"],
      render: ChromesSpecimen,
    },
    {
      id: "yours-shipped",
      title: "As it comes",
      about: "A window in the looks Bureau ships.",
      source: "kit/tokens.ts",
      names: ["BUREAU_TOKENS"],
      render: YoursShippedSpecimen,
    },
    {
      id: "yours-changed",
      title: "Made yours",
      about: "The same window in a game's own looks.",
      source: "kit/tokens.ts",
      names: ["Looks"],
      render: YoursChangedSpecimen,
      looks: "site/specimens/yours_looks.ts",
    },
  ],
};
