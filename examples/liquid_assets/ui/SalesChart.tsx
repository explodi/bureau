/** Ducks sold, a bar to a day, for as many days as the company remembers. */
import { Chart } from "bureau/kit/Chart.tsx";
import type { Day } from "./game.ts";

export function SalesChart({ days }: { days: Day[] }) {
  return (
    <Chart
      height={48}
      marks="stacked-bars"
      emptyLabel="The first ducks are still on their way."
      labels={days.map(({ day }) => `Day ${day}`)}
      series={[{
        id: "sold",
        label: "Ducks sold",
        values: days.map(({ sold }) => sold),
      }]}
    />
  );
}
