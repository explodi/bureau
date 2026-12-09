/** Meters, charts and readouts: how a screen shows a quantity and its history. */
import { useEffect, useState } from "react";
import { Box, type Ink, Text } from "bureau/primitives";
import type { Tone } from "bureau/kit/Bureau.tsx";
import { AnimatedNumber } from "bureau/kit/AnimatedNumber.tsx";
import { Chart, type ChartSeries } from "bureau/kit/Chart.tsx";
import { ColorKey } from "bureau/kit/ColorKey.tsx";
import { Meter, MeterOnWell, type MeterSegment } from "bureau/kit/Meter.tsx";
import { PieChart, type PieShare } from "bureau/kit/PieChart.tsx";
import {
  Cadence,
  Readout,
  Section,
  Stamp,
  StatusReadout,
  Tiles,
} from "bureau/kit/Readouts.tsx";
import { formatNumber } from "bureau/kit/i18n/format.ts";
import type { SpecimenGroup } from "./specimen.ts";
import { Plate, Row } from "./plate.tsx";

/* ── Pictures a game ships as files, inlined so the section stands alone ── */

const CONTENT_FACE =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAdUlEQVR4nLSTQQqAMAwE8xTx4AvEf/li/+DVg+KhIHa2SQoN7KVkp4FkzaDmab1J5lVpvM4N1QS1jATqNiPkDyAg9cjfM2/dgGNfNCCiMYAIrPTICbxDqiZQayShOXtIr7kCRCHS7IXpa0ylMhLnBwAA//8DAFOtHxfP5FPVAAAAAElFTkSuQmCC";
const UNHAPPY_FACE =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAbUlEQVR4nLSTuwkAIRBEt5TjAisQ+7JiezA1UAwExdH9gAuTiO+BuEME5v98RSFuxsWSA8xVdAORyAxDySzgnrAJEKA5MwtSdA8FkrwVnDYRCizfuMDaRerwJpBKjjBXphlUtVJS5wYAAP//AwDsCR8XvbyQWQAAAABJRU5ErkJggg==";
const FLAG_ICON =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACQAAAAkCAYAAADhAJiYAAAAUklEQVR4nOzOQQkAIBQE0Y0iRhC7GMB6FjKNXsX78lFmYO5PusqprnNFB+h50GzdOqD/QaMU64AAAQIECJAbpOgAAQIECBAgQIC8bQAAAP//AwCjthmt+n6QCAAAAABJRU5ErkJggg==";

/* ── Meter ───────────────────────────────────────────────────────────────── */

function MeterSpecimen() {
  return (
    <Plate>
      <Box direction="column" gap={14} width={380}>
        <Meter label="Water tower — construction" readout="62%" value={0.62} />
        <Meter
          label="Soil survey"
          readout="3.4 of 6 months"
          value={3.4}
          max={6}
          tone="warn"
        />
        <Meter
          label="Clinic beds"
          readout="46 of 50"
          value={46}
          max={50}
          variant="capacity"
        />
        <Meter
          label="Astronomy research"
          readout="46% · no staff"
          value={0.46}
          paused
        />
      </Box>
    </Plate>
  );
}

const GENERATION: MeterSegment[] = [
  { weight: 38, label: "Coal", fill: "db32-brown-chocolate" },
  { weight: 30, label: "Gas", fill: "db32-blue-navy" },
  { weight: 16, label: "Solar", fill: "db32-brown-gold" },
  { weight: 12, label: "Wind", fill: "db32-green-teal" },
  { weight: 4, label: "Imported", fill: "db32-purple" },
];

function SegmentedMeterSpecimen() {
  return (
    <Plate>
      <Box direction="column" gap={14} width={420}>
        <Meter
          mode="segmented"
          label="Saving the city"
          readout="72%"
          value={0.72}
        />
        <Meter
          mode="segmented"
          size="large"
          label="Generation today"
          readout="412 MWh"
          value={1}
          segments={GENERATION}
        />
      </Box>
    </Plate>
  );
}

function DivergingMeterSpecimen() {
  return (
    <Plate>
      <Box direction="column" gap={14} width={460}>
        <Meter
          mode="diverging"
          size="large"
          label="Canal bill, council vote"
          readout="4,820 for · 3,110 against"
          value={4820}
          counterValue={3110}
          tone="good"
          showShares
        />
        <Meter
          mode="diverging"
          size="hero"
          label="Harbour tax referendum"
          readout="polls close in 2 days"
          value={44}
          counterValue={56}
          tone="good"
          showShares
        />
      </Box>
    </Plate>
  );
}

const TARIFF_TIERS: MeterSegment[] = [
  { weight: 30, label: "Tier 1", tone: "good" },
  { weight: 25, label: "Tier 2" },
  { weight: 25, label: "Tier 3", tone: "warn" },
  { weight: 20, label: "Tier 4", tone: "bad" },
];

function MarkedMeterSpecimen() {
  return (
    <Plate>
      <Box direction="column" gap={18} width={440}>
        <Meter
          mode="marked"
          size="large"
          label="Grain store"
          readout="412 of 500 t"
          value={412}
          max={500}
          markers={[
            { at: 380, kind: "threshold", label: "Needed for winter" },
            { at: 460, kind: "goal", label: "Harvest target" },
          ]}
        />
        <Meter
          mode="segmented"
          size="large"
          label="Import tariff"
          readout="Tier 3 · 41¢ a kWh"
          value={0.62}
          segments={TARIFF_TIERS}
          markers={[{ at: 0.62, kind: "current", label: "Your draw" }]}
        />
      </Box>
    </Plate>
  );
}

function MeterSizesSpecimen() {
  return (
    <Plate chrome="dark">
      <Box direction="column" gap={14} width={400}>
        <Meter
          size="small"
          label="Fuel"
          readout="38%"
          value={0.38}
          tone="warn"
        />
        <Meter label="Hull" readout="1,240 of 1,600" value={1240} max={1600} />
        <Meter
          size="large"
          label="Shields"
          readout="recharging"
          value={0.81}
          tone="good"
          markers={[{ at: 0.5, kind: "threshold" }]}
        />
        <Meter
          size="hero"
          label="Reactor load"
          readout="96%"
          value={0.96}
          variant="capacity"
        />
      </Box>
    </Plate>
  );
}

const WARD_NEEDS: { need: string; met: number; tone?: Tone }[] = [
  { need: "Housing", met: 0.82 },
  { need: "Jobs", met: 0.64 },
  { need: "Safety", met: 0.41, tone: "warn" },
  { need: "Health care", met: 0.23, tone: "bad" },
];

function MeterOnWellSpecimen() {
  return (
    <Plate>
      <Box direction="column" gap={10} width={420}>
        <Meter
          layout="split"
          label="Harbour ward"
          readout="64% content"
          value={0.64}
          tone="good"
        />
        <Box
          direction="column"
          gap={8}
          padding={12}
          fill="scope-well"
          surface="well"
        >
          <MeterOnWell.Provider value>
            {WARD_NEEDS.map(({ need, met, tone }) => (
              <Meter
                key={need}
                layout="row"
                size="small"
                label={need}
                readout={`${Math.round(met * 100)}%`}
                value={met}
                tone={tone}
              />
            ))}
          </MeterOnWell.Provider>
        </Box>
      </Box>
    </Plate>
  );
}

/* ── Charts ──────────────────────────────────────────────────────────────── */

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

// deno-fmt-ignore
const LEDGER: ChartSeries[] = [
  {
    id: "income",
    label: "Tax income",
    ink: "db32-green-teal",
    values: [
      171_400, 176_900, 174_200, 183_800, 190_100, 196_500,
      201_300, 214_800, 209_700, 205_200, 210_900, 212_600,
    ],
    markers: [{ index: 11, label: "$213K" }],
  },
  {
    id: "upkeep",
    label: "Upkeep",
    ink: "db32-orange-burnt",
    values: [
      158_200, 160_100, 163_900, 164_400, 168_700, 171_000,
      173_600, 189_900, 192_300, 191_800, 193_500, 194_200,
    ],
    markers: [],
  },
];

const UPKEEP_SHARES: PieShare[] = [
  { id: "roads", label: "Roads", value: 58_300, ink: "db32-gray-medium" },
  { id: "police", label: "Police", value: 41_700, ink: "db32-blue-slate" },
  { id: "schools", label: "Schools", value: 36_900, ink: "db32-tan" },
  { id: "stadium", label: "Stadium", value: 30_100, ink: "db32-red-pink" },
  { id: "parks", label: "Parks", value: 27_200, ink: "db32-green" },
];

const compactMoney = (value: number) =>
  formatNumber(value, undefined, {
    style: "currency",
    currency: "USD",
    notation: "compact",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });

function TreasurySpecimen() {
  return (
    <Plate>
      <Box direction="column" width={760}>
        <Section title="Treasury" cadence="this month">
          <Tiles>
            <Readout
              label="Balance"
              value="$1.24M"
              note="+$18,400 this month"
              tone="good"
            />
            <Readout label="Tax income" value="$212,600" note="rate 9%" />
            <Readout label="Upkeep" value="$194,200" note="38 services" />
            <Readout
              label="Loans"
              value="$310,000"
              note="due in year 6"
              tone="warn"
            />
          </Tiles>
        </Section>
        <Section title="Income and upkeep" cadence="last 12 months" last>
          <Box gap={20} align="start">
            <Box direction="column" grow={1} basis={0}>
              <Chart
                series={LEDGER}
                labels={MONTHS}
                xTicks={[0, 3, 6, 9, 11]}
                formatValue={compactMoney}
                height={220}
                annotations={[
                  { index: 7, icon: FLAG_ICON, label: "The stadium opened" },
                ]}
                description="Upkeep stepped up when the stadium opened in August."
              />
            </Box>
            <Box direction="column" gap={10} width={250}>
              <Box align="center" justify="between">
                <Text typeStyle="ui-14-caps-spaced-solid" ink="ink-neutral">
                  Upkeep
                </Text>
                <Cadence>December</Cadence>
              </Box>
              <PieChart
                shares={UPKEEP_SHARES}
                formatTotal={compactMoney}
                totalLabel="spent"
              />
              <Meter
                label="Of the budget"
                readout="$194K of $220K"
                value={194_200}
                max={220_000}
              />
            </Box>
          </Box>
        </Section>
      </Box>
    </Plate>
  );
}

const YEARS = Array.from({ length: 10 }, (_, year) => `Year ${year + 1}`);

const HOUSEHOLDS: ChartSeries[] = [
  {
    id: "lower",
    label: "Lower income",
    ink: "data-income-lower",
    values: [820, 1140, 1510, 1760, 1980, 2110, 2160, 2240, 2210, 2190],
  },
  {
    id: "middle",
    label: "Middle income",
    ink: "data-income-middle",
    values: [310, 520, 780, 1090, 1420, 1730, 2010, 2280, 2460, 2650],
  },
  {
    id: "upper",
    label: "Upper income",
    ink: "data-income-upper",
    values: [40, 90, 150, 240, 360, 510, 690, 880, 1060, 1240],
  },
];

function StackedChartSpecimen() {
  return (
    <Plate chrome="dark">
      <Box id="households" direction="column" width={560}>
        <Section title="Households by income" cadence="at year end" last>
          <Chart
            series={HOUSEHOLDS}
            labels={YEARS}
            xTicks={[0, 4, 9]}
            marks="stacked-bars"
            height={300}
          />
        </Section>
      </Box>
    </Plate>
  );
}

const WORKFORCE: PieShare[] = [
  { id: "farms", label: "Farms", value: 4210, ink: "db32-green-olive" },
  { id: "workshops", label: "Workshops", value: 2890, ink: "db32-brown" },
  { id: "trade", label: "Trade", value: 1670, ink: "db32-blue-sky" },
  { id: "civic", label: "Civic service", value: 940, ink: "db32-purple" },
  { id: "idle", label: "Out of work", value: 610, ink: "db32-gray-medium" },
];

function PieChartSpecimen() {
  return (
    <Plate>
      <Box direction="column" width={320}>
        <PieChart shares={WORKFORCE} size={112} totalLabel="workers" />
      </Box>
    </Plate>
  );
}

const ZONES: Record<string, { ink: Ink; label: string }> = {
  r: { ink: "db32-green", label: "Homes" },
  c: { ink: "db32-blue-sky", label: "Shops and offices" },
  i: { ink: "db32-tan", label: "Industry" },
  p: { ink: "db32-green-teal", label: "Parks" },
  w: { ink: "db32-blue-slate", label: "Water" },
};

const DISTRICT = [
  "rrrrccciii",
  "rrprccciii",
  "rpprrcciii",
  "rrrrrcciiw",
  "rrrprrcciw",
  "wrrrrrrcww",
  "wwrrprrcww",
  "wwwrrrrwww",
];

function ColorKeySpecimen() {
  return (
    <Plate direction="row" gap={24}>
      <Box direction="column" padding={3} fill="chart-well" surface="well">
        {DISTRICT.map((row, y) => (
          <Box key={y}>
            {[...row].map((zone, x) => (
              <Box key={x} width={18} height={18} fill={ZONES[zone]?.ink} />
            ))}
          </Box>
        ))}
      </Box>
      <ColorKey title="Zoning" items={Object.values(ZONES)} />
    </Plate>
  );
}

/* ── Readouts ────────────────────────────────────────────────────────────── */

function ReadoutsSpecimen() {
  return (
    <Plate>
      <Box direction="column" width={500}>
        <Section title="Supply" cadence="today">
          <Stamp tone="warn">Rationing</Stamp>
          <Meter
            mode="marked"
            label="Reservoir"
            readout="58% full"
            value={0.58}
            tone="warn"
            markers={[
              { at: 0.65, kind: "threshold", label: "Rationing level" },
            ]}
          />
        </Section>
        <Section title="Deliveries" cadence="this week" last>
          <Tiles>
            <Readout
              label="Pumped"
              value="18.4 ML"
              note="3 pumps running"
            />
            <Readout
              label="Lost to leaks"
              value="2.15 ML"
              note="12% of pumped"
              tone="bad"
            />
            <Readout
              label="Households"
              value="9,860"
              note="served, of 10,400"
            />
          </Tiles>
        </Section>
      </Box>
    </Plate>
  );
}

function StatusSpecimen() {
  return (
    <Plate>
      <Box direction="column" gap={18} width={460}>
        <StatusReadout
          label="Approval"
          value="72%"
          status="Most households are content with the council"
          icon={CONTENT_FACE}
          ink="ink-good"
        />
        <StatusReadout
          label="Air quality"
          value="148"
          status="Smog hangs over the mill district"
          icon={UNHAPPY_FACE}
          ink="ink-bad"
        />
        <Row>
          <Stamp>Filed</Stamp>
          <Stamp tone="good">Signed</Stamp>
          <Stamp tone="warn">Curtailed</Stamp>
          <Stamp tone="bad">Defaulted</Stamp>
        </Row>
        <Row gap={12}>
          <Stamp glyph large tone="good">A</Stamp>
          <Box direction="column" gap={4}>
            <Text typeStyle="ui-15-solid">Credit rating</Text>
            <Text typeStyle="ui-14-solid" ink="ink-neutral">
              Up from B since the bridge bonds were repaid
            </Text>
          </Box>
        </Row>
        <Row>
          <Stamp glyph tone="good">A</Stamp>
          <Stamp glyph tone="good">B</Stamp>
          <Stamp glyph>C</Stamp>
          <Stamp glyph tone="warn">D</Stamp>
          <Stamp glyph tone="bad">E</Stamp>
        </Row>
      </Box>
    </Plate>
  );
}

function AnimatedNumberSpecimen() {
  const [city, setCity] = useState({
    funds: 48_200,
    people: 9_412,
    grain: 1_240,
  });
  // The month closes: the taxes land, newcomers arrive and the city eats.
  useEffect(() => setCity({ funds: 61_750, people: 9_655, grain: 1_105 }), []);
  return (
    <Plate direction="row" gap={32}>
      <Row gap={10}>
        <Text typeStyle="ui-12-caps-label" ink="ink-neutral">Treasury</Text>
        <AnimatedNumber
          value={city.funds}
          format={{ money: true }}
          typeStyle="ui-26-figures-tight"
        />
      </Row>
      <Row gap={10}>
        <Text typeStyle="ui-12-caps-label" ink="ink-neutral">Population</Text>
        <AnimatedNumber
          value={city.people}
          format={{ grouped: true }}
          typeStyle="ui-26-figures-tight"
        />
      </Row>
      <Row gap={10}>
        <Text typeStyle="ui-12-caps-label" ink="ink-neutral">Grain</Text>
        <AnimatedNumber
          value={city.grain}
          format={{ grouped: true, suffix: " t" }}
          animateOnDecrease
          typeStyle="ui-26-figures-tight"
        />
      </Row>
    </Plate>
  );
}

export const METERS: SpecimenGroup = {
  id: "meters",
  title: "Meters, charts and readouts",
  about:
    "How a screen shows a quantity, a share and a history. Meters, charts and readouts colour a figure only when it carries a verdict, take data colours from the palette by name, and follow the chrome they sit on, so the same component reads on a window and on an instrument.",
  specimens: [
    {
      id: "meter",
      title: "Meter",
      about:
        'A bar for one quantity, read in its own units through `min` and `max`. `tone` gives the fill a verdict, `variant="capacity"` turns it red past `warnAt`, and a `paused` meter drains to grey and engraves its label.',
      source: "kit/Meter.tsx",
      names: ["Meter"],
      render: MeterSpecimen,
    },
    {
      id: "meter-segmented",
      title: "Segmented meter",
      about:
        '`mode="segmented"` cuts the fill into blocks, or, given `segments`, into weighted bands that each mean something. Raw weights are fine, and a band too narrow for its label draws bare.',
      source: "kit/Meter.tsx",
      names: ["Meter", "MeterSegment"],
      render: SegmentedMeterSpecimen,
    },
    {
      id: "meter-diverging",
      title: "Diverging meter",
      about:
        "Two opposing quantities meeting at a divide: hand it raw counts in `value` and `counterValue` and it draws the shares. The `hero` size is the one that grows the shares printed inside the fills.",
      source: "kit/Meter.tsx",
      names: ["Meter"],
      render: DivergingMeterSpecimen,
    },
    {
      id: "meter-marked",
      title: "Markers",
      about:
        "Posts on the track, in the meter's own units: a `threshold` to be measured against, a `goal` to aim for, and a `current` post that stands proud of the track. Posts are drawn in every mode, and a labelled one earns a line in the legend under the track.",
      source: "kit/Meter.tsx",
      names: ["Meter", "MeterSegment"],
      render: MarkedMeterSpecimen,
    },
    {
      id: "meter-sizes",
      title: "Meter sizes, on the dark chrome",
      about:
        "Four heights, from `small` for a table row to `hero` for a screen's headline figure. On an instrument the track, fills and posts take the dark chrome's inks without a prop.",
      source: "kit/Meter.tsx",
      names: ["Meter"],
      render: MeterSizesSpecimen,
    },
    {
      id: "meter-rows",
      title: "Meter rows, in a well",
      about:
        '`layout="row"` sets label, reading and track on one line so a breakdown\'s columns align, and `layout="split"` puts a progress line in a header. Inside `MeterOnWell` the tracks borrow the well\'s ground instead of cutting a second bevel into it.',
      source: "kit/Meter.tsx",
      names: ["Meter", "MeterOnWell"],
      render: MeterOnWellSpecimen,
    },
    {
      id: "chart-treasury",
      title: "Chart",
      about:
        "A run of figures over time, cut into the chrome as a well with gridlines at round figures (`chart_scale.ts`) and an axis as wide as its widest figure. Series take palette inks, markers can carry a figure, annotations hang an icon over a column, and the key and caption sit under the plot.",
      source: "kit/Chart.tsx",
      names: ["Chart", "ChartSeries"],
      render: TreasurySpecimen,
    },
    {
      id: "chart-stacked",
      title: "Stacked bars",
      about:
        '`marks="stacked-bars"` stacks the series into one bar per column, the first at the bottom. Under the pointer the whole column answers, naming each series with its figure and its share of the bar.',
      source: "kit/Chart.tsx",
      names: ["Chart", "ChartSeries"],
      render: StackedChartSpecimen,
      hover: "households",
    },
    {
      id: "pie-chart",
      title: "PieChart",
      about:
        "How a whole splits into parts: a ring with the whole in its hole and a key of percentages beside it. Each share keeps its colour by its `id`, never by its position in the list.",
      source: "kit/PieChart.tsx",
      names: ["PieChart", "PieShare"],
      render: PieChartSpecimen,
    },
    {
      id: "color-key",
      title: "ColorKey",
      about:
        "A titled column of swatches naming what a map or an overlay is painting, sized to be read from a distance.",
      source: "kit/ColorKey.tsx",
      names: ["ColorKey"],
      render: ColorKeySpecimen,
    },
    {
      id: "readouts",
      title: "Readouts",
      about:
        "A `Section` is a titled block of figures that must say which clock it was read off, shown as its `Cadence` chip, which also stands alone over a block that is not a section. `Tiles` reflows `Readout` wells to as many columns as fit, and `tone` colours the figure, never the label.",
      source: "kit/Readouts.tsx",
      names: ["Section", "Cadence", "Tiles", "Readout", "Stamp"],
      render: ReadoutsSpecimen,
    },
    {
      id: "status-readout",
      title: "StatusReadout and Stamp",
      about:
        "A headline figure with a plain-language verdict and a face beside it, its ink carrying the verdict. A `Stamp` states a status in one word with its tone filling the field; as a `glyph` it carries one step of a graded scale.",
      source: "kit/Readouts.tsx",
      names: ["StatusReadout", "Stamp"],
      render: StatusSpecimen,
    },
    {
      id: "animated-number",
      title: "AnimatedNumber",
      about:
        "A figure that counts to its new value over the fill tempo. The host runs the count, so a new value costs one React render rather than one a frame, and a fall snaps unless `animateOnDecrease` is set.",
      source: "kit/AnimatedNumber.tsx",
      names: ["AnimatedNumber"],
      render: AnimatedNumberSpecimen,
      frames: 5,
      frameMs: 60,
    },
  ],
};
