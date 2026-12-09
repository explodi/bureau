/** Lists, sheets and cards: how a game shows its records and its figures. */
import { useState } from "react";
import { Box, type Ink, Text } from "bureau/primitives";
import { Button, Icon, Toolbar, Well } from "bureau/kit/Bureau.tsx";
import {
  List,
  ListLabel,
  ListRow,
  StatFigure,
  StatRow,
} from "bureau/kit/List.tsx";
import {
  Sheet,
  SheetCell,
  SheetHeaderCell,
  SheetRow,
} from "bureau/kit/Sheet.tsx";
import { StatList } from "bureau/kit/StatList.tsx";
import { Columns } from "bureau/kit/Columns.tsx";
import {
  Card,
  CardAction,
  CardCaption,
  CardDensity,
  CardNote,
  CardRow,
  CardStatus,
  CardSubtitle,
  CardTitle,
} from "bureau/kit/Card.tsx";
import { Meter } from "bureau/kit/Meter.tsx";
import type { SpecimenGroup } from "./specimen.ts";
import { Plate } from "./plate.tsx";

/** What the game's C++ registers for these screens (docs/integrating.md). */
const native = globalThis.__native as unknown as {
  buy(item: string): void;
  sell(item: string): void;
  upgrade(building: string): void;
};

/** The game's own 16px icons; a game ships these as files. */
const ICONS = {
  coin:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAApElEQVR42mNgoBAwYhNUUjD5j0383oMzjHgNgGm8eYkJq23qev8wDGJE1oxLIzaDYIawoEuy8J5keFCkjlWjTKMAw5P6DwwMDHwI9ei2PyhSZ5BpFMBqwJP6DwwyjQIMexk+MDivN/l/78EZRiZ020kFTJRG4yAz4M9nc/JTInJMQKIKdzQ6r+fDnQ5gCnFFI1FJeW/gJ6wGOK/nw52Uyc1MFAMATVlDI+nuHBEAAAAASUVORK5CYII=",
  people:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAnElEQVR42mNgoBAw4pJQUjD5j8y/9+AMVrUsuDSfWZyGImYSy/AfmyFMxGhmYGBgOLM4DcNVWA0gFVDfgHsPzjCaxM7CUGgSOwtrQFI/FmAaHatPo0q0mv7HZhAjumYMjWhgf6spiiFM2DRnOPzFaYBj9WkU72EEYobDX4YZB5hxGnD2aDP+WMCnmeJ0gG47SiBiS6b4AK5oJRkAAAt1P+RYCTksAAAAAElFTkSuQmCC",
  heart:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAoklEQVR42mNgGGjAiMxRUjD5D2Pfe3CGKDkWZAXbzfXhGjwZGP7DFOKTQ1GgtmIOAwMDA8OtiBSIwpMXGRgYGBiQNTMwMDBcvn2eoewdE8O9B2cYWdD9BNOMTSM2wIRLM7GAiVQNl2+fxzTg3oMzjDD/EqMZ5n8UFxAyBJtmDC/gMgSXZqxhgG4IPs0YKRE95XUJ/cOrmSBQUjD5j5yEBycAAAqCYALvLr8LAAAAAElFTkSuQmCC",
  bread:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAh0lEQVR42mNgGPKAEV1AScHkPz4N9x6cQdHDgq5xe4MRXhs9Gxj+IxvECNMM0yiqbMLw+u4ZvGyIQecY7j04w8iEbLqosglBNgMDA8O2bVcRYYBsOylg27arDJNP/WRgojQWyDIA2QtM6AKkaEaJhVwzdpJcMfnUT4Z7D84wMhKbgAglqCEMAEn4OABz2AI0AAAAAElFTkSuQmCC",
  water:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAkElEQVR42mNgwAOUFEz+KymY/GcgBygpmPxPnv3/f/Ls/3gNYWKgEDDhst2x+jSc71h9mgGXK6jvAnTbCbmCCZvmOSnYbcNmCPW8gGx7yhzcGvgc/FBcQf1AxGc7xdF49mgzbgPuPTjDuL/VlKDmTwc2Mdx7cIYRJs6ILR3AogxdI8wiZPWM+DITMh9dI9UAALWMQfdMOMTaAAAAAElFTkSuQmCC",
  house:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAiklEQVR42mNgoCVQUjD5r6Rg8h+fGiZ8mruE/jF0Cf1jwGcIEz7NMIDPECZCmgkZwkSMZnyGMBGrGZchjDDN5MTSvQdnGBmRXbC9wYgojZ4N5xjuPTjDyMDAwMCCTRIGYAZiE8MbjSt3n8AQyzVjJz4dhLtaEB0OGF4gNhwIJmViAUoskBqFVMmxAIA3O6+/v5JJAAAAAElFTkSuQmCC",
} as const;

/* ── Lists ──────────────────────────────────────────────────────────────── */

type Route = {
  id: string;
  name: string;
  facts: string;
  colour: Ink;
  troubled?: boolean;
};

const ROUTES: Route[] = [
  {
    id: "1",
    name: "Saltwick to Harrowgate",
    facts: "3 wagons · salt, wool · 6 days",
    colour: "db32-orange-burnt",
  },
  {
    id: "2",
    name: "Harrowgate to Ostmere",
    facts: "2 wagons · timber · 4 days",
    colour: "db32-blue-violet",
  },
  {
    id: "3",
    name: "Ostmere to Low Fennick",
    facts: "Bandits on the road",
    colour: "db32-green-teal",
    troubled: true,
  },
  {
    id: "4",
    name: "Low Fennick to Saltwick",
    facts: "No wagons assigned",
    colour: "db32-purple",
    troubled: true,
  },
  {
    id: "5",
    name: "Saltwick to Greywater",
    facts: "1 wagon · fish · 3 days",
    colour: "db32-red",
  },
  {
    id: "6",
    name: "Greywater to Ostmere",
    facts: "4 wagons · iron ore · 8 days",
    colour: "db32-brown",
  },
];

function TradeRoutesSpecimen() {
  const [selected, setSelected] = useState("2");
  return (
    <Plate>
      <Box direction="column" width={360} height={244}>
        <Well scrollingList>
          <List title="Trade routes">
            {ROUTES.map((route) => (
              <ListRow
                key={route.id}
                selected={route.id === selected}
                onClick={() => setSelected(route.id)}
                chevron
              >
                <Box
                  width={24}
                  height={24}
                  fill={route.colour}
                  ink="db32-white"
                  align="center"
                  justify="center"
                >
                  <Text typeStyle="ui-14-solid">{route.id}</Text>
                </Box>
                <ListLabel
                  title={route.name}
                  subtitle={route.facts}
                  subtitleTone={route.troubled ? "warn" : undefined}
                />
              </ListRow>
            ))}
          </List>
        </Well>
      </Box>
    </Plate>
  );
}

const SHOP = [
  { id: "sword", name: "Iron sword", facts: "Damage 8", price: 45, owned: 1 },
  {
    id: "draught",
    name: "Healing draught",
    facts: "30 HP",
    price: 12,
    owned: 4,
  },
  { id: "lantern", name: "Lantern", facts: "Light 3", price: 20, owned: 0 },
  { id: "helm", name: "Steel helm", facts: "Armour 4", price: 160, owned: 0 },
];

const PURSE = 96;

function ShopSpecimen() {
  const [chosen, setChosen] = useState<string | null>(null);
  return (
    <Plate>
      <Box direction="column" width={380} height={184}>
        <Well scrollingList>
          <List>
            {SHOP.map((item) => (
              <ListRow
                key={item.id}
                id={item.id}
                selected={item.id === chosen}
                onClick={() => setChosen(item.id)}
                dimmed={item.price > PURSE}
                actions={
                  <>
                    <Button
                      size="compact"
                      flush
                      disabled={item.price > PURSE}
                      onPress={() => native.buy(item.id)}
                    >
                      Buy
                    </Button>
                    <Button
                      size="compact"
                      flush
                      disabled={item.owned === 0}
                      onPress={() => native.sell(item.id)}
                    >
                      Sell
                    </Button>
                  </>
                }
              >
                <ListLabel
                  title={item.name}
                  titleNote={item.owned > 0 ? `×${item.owned}` : undefined}
                  subtitle={`${item.facts} · ${item.price} gold`}
                />
              </ListRow>
            ))}
          </List>
        </Well>
      </Box>
    </Plate>
  );
}

const STOPS = [
  "Saltwick docks",
  "Rope walk",
  "Market cross",
  "Abbey gate",
  "Harrowgate ford",
  "Harrowgate keep",
  "Miller's bridge",
  "Ostmere wharf",
];

/** The route's line down the rows' left inset: a strip map. */
function RouteLine(
  { from, to }: { from: "top" | "middle"; to: "middle" | "bottom" },
) {
  return (
    <Box
      position="absolute"
      inset={{
        left: 18,
        top: from === "top" ? 0 : 18,
        bottom: to === "bottom" ? 0 : 18,
      }}
      width={4}
      fill="db32-orange-burnt"
      surface="spine-leg"
      passThrough
      hidden
    />
  );
}

function RouteStopsSpecimen() {
  const [selected, setSelected] = useState(2);
  return (
    <Plate chrome="dark">
      <Box direction="column" width={300} height={238}>
        <Well scrollingList>
          <List>
            {STOPS.map((stop, index) => (
              <ListRow
                key={stop}
                height={36}
                ring="none"
                selected={index === selected}
                selectedColor="db32-orange-burnt"
                onClick={() => setSelected(index)}
                gutter={
                  <RouteLine
                    from={index === 0 ? "middle" : "top"}
                    to={index === STOPS.length - 1 ? "middle" : "bottom"}
                  />
                }
              >
                <Box
                  width={16}
                  height={16}
                  fill="db32-white"
                  ink="db32-valhalla"
                  align="center"
                  justify="center"
                >
                  <Text typeStyle="mono-11-solid">{index + 1}</Text>
                </Box>
                <Text typeStyle="ui-14-solid">{stop}</Text>
              </ListRow>
            ))}
          </List>
        </Well>
      </Box>
    </Plate>
  );
}

function SettlementSpecimen() {
  const [breakdown, setBreakdown] = useState("treasury");
  return (
    <Plate>
      <Box direction="column" width={360} height={228}>
        <Well scrollingList>
          <List>
            <StatRow icon={ICONS.people} label="Population">
              <StatFigure value="12,480" note="+214 this month" tone="good" />
            </StatRow>
            <StatRow
              icon={ICONS.coin}
              label="Treasury"
              selected={breakdown === "treasury"}
              onPress={() => setBreakdown("treasury")}
            >
              <StatFigure value="8,420 gold" note="-195 a month" tone="bad" />
            </StatRow>
            <StatRow icon={ICONS.bread} label="Food">
              <StatFigure value="31 days" note="Granaries 62% full" />
            </StatRow>
            <StatRow icon={ICONS.heart} label="Happiness">
              <StatFigure value="68%" note="Wants a market" tone="warn" />
            </StatRow>
            <StatRow
              icon={ICONS.water}
              label="Water"
              selected={breakdown === "water"}
              onPress={() => setBreakdown("water")}
            >
              <StatFigure value="410 / 520" note="barrels a day" />
            </StatRow>
          </List>
        </Well>
      </Box>
    </Plate>
  );
}

/* ── Sheets ─────────────────────────────────────────────────────────────── */

const SQUAD = [
  {
    number: 1,
    name: "R. Okafor",
    position: "GK",
    age: 31,
    fitness: 96,
    wage: 18_500,
    value: 2_400_000,
  },
  {
    number: 2,
    name: "T. Lindqvist",
    position: "DF",
    age: 24,
    fitness: 88,
    wage: 22_000,
    value: 6_100_000,
  },
  {
    number: 4,
    name: "M. Duarte",
    position: "DF",
    age: 29,
    fitness: 61,
    wage: 26_500,
    value: 4_800_000,
  },
  {
    number: 5,
    name: "K. Haddad",
    position: "DF",
    age: 22,
    fitness: 92,
    wage: 9_800,
    value: 3_350_000,
  },
  {
    number: 6,
    name: "S. Novak",
    position: "MF",
    age: 27,
    fitness: 90,
    wage: 31_000,
    value: 9_750_000,
  },
  {
    number: 8,
    name: "L. Brennan",
    position: "MF",
    age: 33,
    fitness: 74,
    wage: 24_000,
    value: 1_200_000,
  },
  {
    number: 10,
    name: "A. Moreau",
    position: "MF",
    age: 25,
    fitness: 98,
    wage: 48_000,
    value: 21_500_000,
  },
  {
    number: 11,
    name: "E. Varga",
    position: "FW",
    age: 20,
    fitness: 85,
    wage: 7_200,
    value: 5_900_000,
  },
  {
    number: 14,
    name: "F. Osei",
    position: "FW",
    age: 28,
    fitness: 34,
    wage: 35_500,
    value: 11_000_000,
  },
  {
    number: 17,
    name: "H. Tanaka",
    position: "MF",
    age: 23,
    fitness: 91,
    wage: 12_400,
    value: 4_150_000,
  },
  {
    number: 21,
    name: "D. Kowal",
    position: "DF",
    age: 30,
    fitness: 83,
    wage: 15_000,
    value: 1_900_000,
  },
  {
    number: 23,
    name: "J. Pereira",
    position: "GK",
    age: 19,
    fitness: 99,
    wage: 3_100,
    value: 650_000,
  },
];

const euros = new Intl.NumberFormat("en", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

function fitnessTone(fitness: number) {
  if (fitness < 50) return "bad";
  if (fitness < 80) return "warn";
  return undefined;
}

function SquadSpecimen() {
  const [selected, setSelected] = useState(10);
  return (
    <Plate>
      <Box direction="column" width={560}>
        <Sheet
          scroll
          stickyHeader
          zebra
          maxHeight={266}
          columns={[
            { width: "fit" },
            { width: "auto" },
            { width: "fit" },
            { width: "fit" },
            { width: "fit" },
            { width: "fit" },
            { width: "fit" },
          ]}
          header={
            <SheetRow>
              <SheetHeaderCell numeric>No.</SheetHeaderCell>
              <SheetHeaderCell>Player</SheetHeaderCell>
              <SheetHeaderCell align="center">Pos</SheetHeaderCell>
              <SheetHeaderCell numeric>Age</SheetHeaderCell>
              <SheetHeaderCell numeric>Fitness</SheetHeaderCell>
              <SheetHeaderCell numeric>Wage / week</SheetHeaderCell>
              <SheetHeaderCell numeric>Value</SheetHeaderCell>
            </SheetRow>
          }
        >
          {SQUAD.map((player) => (
            <SheetRow
              key={player.number}
              interactive
              selected={player.number === selected}
              onPress={() => setSelected(player.number)}
            >
              <SheetCell numeric>{player.number}</SheetCell>
              <SheetCell>{player.name}</SheetCell>
              <SheetCell align="center">{player.position}</SheetCell>
              <SheetCell numeric>{player.age}</SheetCell>
              <SheetCell numeric tone={fitnessTone(player.fitness)}>
                {`${player.fitness}%`}
              </SheetCell>
              <SheetCell numeric>{euros.format(player.wage)}</SheetCell>
              <SheetCell numeric>{euros.format(player.value)}</SheetCell>
            </SheetRow>
          ))}
        </Sheet>
      </Box>
    </Plate>
  );
}

const MARKET = [
  { goods: "Grain", stock: 1_240, buy: 4.1, sell: 3.6, change: -0.3 },
  { goods: "Salt", stock: 310, buy: 12.8, sell: 11.9, change: 1.4 },
  { goods: "Timber", stock: 865, buy: 6.5, sell: 5.8, change: 0 },
  { goods: "Iron ore", stock: 92, buy: 19.2, sell: 17.0, change: 2.6 },
  { goods: "Wool", stock: 540, buy: 8.0, sell: 7.1, change: -1.1 },
  { goods: "Spices", stock: 18, buy: 64.0, sell: 58.5, change: 7.9 },
];

function changeTone(change: number) {
  if (change > 0) return "good";
  if (change < 0) return "bad";
  return undefined;
}

function MarketSpecimen() {
  return (
    <Plate>
      <Box direction="column" width={440}>
        <Sheet
          mono
          ruled
          columns={[{ width: "30%" }, {}, {}, {}, {}]}
          header={
            <SheetRow>
              <SheetHeaderCell>Goods</SheetHeaderCell>
              <SheetHeaderCell numeric>Stock</SheetHeaderCell>
              <SheetHeaderCell numeric>Buy</SheetHeaderCell>
              <SheetHeaderCell numeric>Sell</SheetHeaderCell>
              <SheetHeaderCell numeric>Change</SheetHeaderCell>
            </SheetRow>
          }
        >
          {MARKET.map((row) => (
            <SheetRow key={row.goods}>
              <SheetCell>{row.goods}</SheetCell>
              <SheetCell numeric>{row.stock.toLocaleString("en")}</SheetCell>
              <SheetCell numeric>{row.buy.toFixed(2)}</SheetCell>
              <SheetCell numeric>{row.sell.toFixed(2)}</SheetCell>
              <SheetCell numeric tone={changeTone(row.change)}>
                {`${row.change > 0 ? "+" : ""}${row.change.toFixed(1)}%`}
              </SheetCell>
            </SheetRow>
          ))}
        </Sheet>
      </Box>
    </Plate>
  );
}

const RESEARCH = [
  { project: "Crop rotation", done: 0.82, turns: 2, cost: 120 },
  { project: "Stone bridges", done: 0.45, turns: 6, cost: 340 },
  { project: "Printing press", done: 0.1, turns: 14, cost: 610 },
];

function ResearchSpecimen() {
  return (
    <Plate>
      <Box direction="column" width={520}>
        <Sheet
          density="comfortable"
          columns={[
            { width: "auto" },
            { width: 150 },
            { width: "fit" },
            { width: "fit" },
          ]}
          header={
            <SheetRow>
              <SheetHeaderCell>Project</SheetHeaderCell>
              <SheetHeaderCell>Progress</SheetHeaderCell>
              <SheetHeaderCell numeric>Turns</SheetHeaderCell>
              <SheetHeaderCell numeric>Cost</SheetHeaderCell>
            </SheetRow>
          }
        >
          {RESEARCH.map((row) => (
            <SheetRow key={row.project}>
              <SheetCell>{row.project}</SheetCell>
              <SheetCell>
                <Box direction="column" grow={1}>
                  <Meter value={row.done} size="small" />
                </Box>
              </SheetCell>
              <SheetCell numeric>{row.turns}</SheetCell>
              <SheetCell numeric>{row.cost}</SheetCell>
            </SheetRow>
          ))}
          <SheetRow>
            <SheetCell wrap spansRow>
              Scholars work on the top project first. A library adds a scholar
              and takes a fifth off every project's turns.
            </SheetCell>
          </SheetRow>
        </Sheet>
      </Box>
    </Plate>
  );
}

/* ── Figures ────────────────────────────────────────────────────────────── */

function ShipSpecimen() {
  return (
    <Plate chrome="dark" direction="row" gap={32}>
      <Box direction="column" width={200}>
        <StatList
          items={[
            { label: "Crew", value: "18 / 24", icon: ICONS.people },
            { label: "Gold", value: "2,450", icon: ICONS.coin },
            {
              label: "Provisions",
              value: "12 days",
              icon: ICONS.bread,
              note: "Half rations",
            },
            {
              label: "Fresh water",
              value: "3 days",
              icon: ICONS.water,
              ink: "ink-warn",
            },
          ]}
        />
      </Box>
      <Box direction="column" width={220}>
        <StatList
          layout="columns"
          items={[
            { label: "Speed", value: "11 kn" },
            { label: "Hull", value: "82%" },
            { label: "Cannons", value: "12" },
            { label: "Morale", value: "Low", ink: "ink-bad" },
          ]}
        />
      </Box>
    </Plate>
  );
}

const PROVINCES = [
  { name: "Ashvale", income: 412 },
  { name: "Brenmoor", income: 268 },
  { name: "Cairnholt", income: -75 },
  { name: "Dunmere", income: 190 },
  { name: "Elderfold", income: 33 },
];

function ProvincesSpecimen() {
  return (
    <Plate>
      <Box direction="column" width={480}>
        <Columns min={140} gap={12}>
          {PROVINCES.map((province) => (
            <Well key={province.name}>
              <Text typeStyle="ui-11-caps-solid" ink="ink-neutral">
                {province.name}
              </Text>
              <Text
                typeStyle="mono-16-figures-solid"
                ink={province.income < 0 ? "ink-bad" : "ink-good"}
              >
                {`${province.income > 0 ? "+" : ""}${province.income} gold`}
              </Text>
            </Well>
          ))}
        </Columns>
      </Box>
    </Plate>
  );
}

/* ── Cards ──────────────────────────────────────────────────────────────── */

function GranarySpecimen() {
  return (
    <Card>
      <CardTitle>Granary</CardTitle>
      <CardSubtitle>Westfield stores</CardSubtitle>
      <CardStatus tone="warn">Half full</CardStatus>
      <CardCaption>1,240 of 2,500 bushels, 31 days of bread</CardCaption>
      <CardNote>A second storey would hold twice the grain.</CardNote>
      <CardRow label="Workers">6 of 8</CardRow>
      <CardRow label="Upkeep" tone="bad">12 gold a week</CardRow>
      <CardRow label="Spoilage" figure="meter" hint="Rats and damp.">
        <Meter value={0.18} size="small" tone="warn" />
      </CardRow>
      <CardRow
        label="Supplied by"
        figure="lines"
        lines={[
          { text: "Ashvale farms", ink: "ink", hint: "40 bushels a week." },
          { text: "Mill road", ink: "ink-warn", hint: "Two carts short." },
        ]}
      />
      <CardAction onPress={() => native.upgrade("granary")}>
        Upgrade
      </CardAction>
    </Card>
  );
}

const BUILDINGS = [
  {
    id: "cottage",
    name: "Cottage",
    icon: ICONS.house,
    cost: 120,
    upkeep: 2,
    workers: 0,
    makes: { label: "Houses", figure: "4 families" },
  },
  {
    id: "bakery",
    name: "Bakery",
    icon: ICONS.bread,
    cost: 350,
    upkeep: 8,
    workers: 4,
    makes: { label: "Bakes", figure: "60 loaves a day" },
  },
  {
    id: "well",
    name: "Well",
    icon: ICONS.water,
    cost: 80,
    upkeep: 1,
    workers: 1,
    makes: { label: "Draws", figure: "40 barrels a day" },
  },
];

function BuildMenuSpecimen() {
  const [tool, setTool] = useState("cottage");
  return (
    <Box direction="column" align="center" width={300} height={168}>
      <Toolbar>
        {BUILDINGS.map((building) => (
          <Button
            key={building.id}
            id={`build-${building.id}`}
            variant="toolbar"
            latched={building.id === tool}
            onPress={() => setTool(building.id)}
            tooltip={
              <Box direction="column">
                <Box padding={[0, 0, 5, 0]}>
                  <Text typeStyle="ui-16-capitalize">{building.name}</Text>
                </Box>
                <CardDensity density="hint">
                  <CardRow label="Cost">{`${building.cost} gold`}</CardRow>
                  <CardRow label="Upkeep">
                    {`${building.upkeep} gold a week`}
                  </CardRow>
                  <CardRow label="Workers">{building.workers}</CardRow>
                  <CardRow label={building.makes.label} tone="good">
                    {building.makes.figure}
                  </CardRow>
                </CardDensity>
              </Box>
            }
          >
            <Icon src={building.icon} size={16} />
          </Button>
        ))}
      </Toolbar>
    </Box>
  );
}

/* ── The section ────────────────────────────────────────────────────────── */

const SHEET_NAMES = ["Sheet", "SheetRow", "SheetHeaderCell", "SheetCell"];

export const DATA: SpecimenGroup = {
  id: "data",
  title: "Lists, sheets and cards",
  about:
    "Records and figures, read rather than pressed. Lists hold the rows a player picks from, sheets set records out in columns, and cards read out whatever is selected. They sit on a sunken well, the ground the kit keeps for data, as a panel's face is kept for controls.",
  specimens: [
    {
      id: "list",
      title: "List",
      about:
        "A column of rows, each ruled under the one before. `ListRow` owns the hover and selected fills, the pad's selection ring and scrolling itself into view when selected, and `ListLabel` sets a title over a quieter subtitle that takes a tone and clips with an ellipsis when cramped. In a `Well` with `scrollingList`, the list takes the room its column leaves and scrolls inside the bevel.",
      source: "kit/List.tsx",
      names: ["List", "ListRow", "ListLabel"],
      render: TradeRoutesSpecimen,
    },
    {
      id: "list-actions",
      title: "List rows with actions",
      about:
        "Keys passed as `actions` show only while their row is hovered or selected, so a long list reads as names rather than a column of buttons, and a key keeps its own press without also pressing the row. A `dimmed` row fades to half strength but can still be pressed, and `titleNote` sets a small figure after the title, such as how many the player owns.",
      source: "kit/List.tsx",
      names: ["List", "ListRow", "ListLabel"],
      render: ShopSpecimen,
      hover: "draught",
    },
    {
      id: "list-dense",
      title: "Dense list with a gutter",
      about:
        "Rows take any `height`; with `ring=\"none\"` the fill alone marks the chosen one, and `selectedColor` fills it with a palette colour and sets its text in whichever ink reads on that colour. A `gutter` draws under the row's content in its left inset, where a strip map's line runs from stop to stop.",
      source: "kit/List.tsx",
      names: ["List", "ListRow"],
      render: RouteStopsSpecimen,
    },
    {
      id: "stat-row",
      title: "StatRow",
      about:
        "A measurement's row: an icon, a label and a `StatFigure`, the label and the figure sharing what the icon leaves half each. The figure stands flush right over a quieter note, inked by its tone. With `onPress` the row becomes a key, behind a chevron, that opens what the figure is made of.",
      source: "kit/List.tsx",
      names: ["StatRow", "StatFigure"],
      render: SettlementSpecimen,
    },
    {
      id: "sheet",
      title: "Sheet",
      about:
        "A table of records under a band of column names, figures right and labels left. Each column's width is named once, in pixels, as a share, or measured from its widest cell (`fit`, or `auto` to take part of the spare room as well), and every row's cells follow it. An `interactive` row is a stop the pad walks and A, Enter or Space presses, and with `scroll` and `stickyHeader` the records scroll under a band that stays put.",
      source: "kit/Sheet.tsx",
      names: SHEET_NAMES,
      render: SquadSpecimen,
    },
    {
      id: "sheet-ledger",
      title: "Sheet, ruled and in mono",
      about:
        "`mono` sets a sheet in the mono face, for figures read down a column, and `ruled` adds seams between the columns so the sheet reads as cells rather than as lines of a report. A cell's `tone` inks its figure by the verdict it carries.",
      source: "kit/Sheet.tsx",
      names: SHEET_NAMES,
      render: MarketSpecimen,
    },
    {
      id: "sheet-comfortable",
      title: "Sheet, comfortable",
      about:
        '`density="comfortable"` sets 44px records in larger type, for rows that hold a control or a meter, and a cell given anything but text centres it on the record\'s height. A `wrap` cell lets its text grow the row, and with `spansRow` it runs across every column as a note under the records.',
      source: "kit/Sheet.tsx",
      names: SHEET_NAMES,
      render: ResearchSpecimen,
    },
    {
      id: "stat-list",
      title: "StatList",
      about:
        "Compact readings for an instrument, from an array of items that can each carry an icon, an ink for the figure and a note. The `rows` layout sets each label left and its figure right for the eye to scan down; `columns` sets the readings in pairs, each figure under its label, so the figures stay in line when a translated label wraps.",
      source: "kit/StatList.tsx",
      names: ["StatList"],
      render: ShipSpecimen,
    },
    {
      id: "columns",
      title: "Columns",
      about:
        "Cells in equal columns, as many to a row as fit at `min` pixels or more, sharing the row's width out in whole pixels. The row is measured first, so the same cells stand three to a row in a wide window and one to a row on a narrow screen.",
      source: "kit/Columns.tsx",
      names: ["Columns"],
      render: ProvincesSpecimen,
    },
    {
      id: "card",
      title: "Card",
      about:
        "The inspector card that reads out whatever is selected, at a fixed width so it holds still as the player clicks from one building to the next. Under its title band come the building's own name, a verdict in its tone, the arithmetic under it, rows of labels and figures, and a full-width key. A row's figure is text, a `meter` or `lines` in their own inks, and a row's `hint` shows in the one floating hint the game's root provides.",
      source: "kit/Card.tsx",
      names: [
        "Card",
        "CardTitle",
        "CardSubtitle",
        "CardStatus",
        "CardCaption",
        "CardNote",
        "CardRow",
        "CardAction",
      ],
      render: GranarySpecimen,
    },
    {
      id: "card-hint",
      title: "CardDensity",
      about:
        'Card rows take their rhythm from the nearest `CardDensity`. `density="hint"` sets them a size down for the figures in a build key\'s floating hint, so one set of rows serves both the card and the hint.',
      source: "kit/Card.tsx",
      names: ["CardDensity", "CardRow"],
      render: BuildMenuSpecimen,
      hover: "build-bakery",
    },
  ],
};
