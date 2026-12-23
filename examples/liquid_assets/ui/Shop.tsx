/** The bath shop: the ducks in the basin, their price and their fame. */
import { Adverts } from "./Adverts.tsx";
import { Basin } from "./Basin.tsx";
import { BuildingWindow, Part } from "./BuildingWindow.tsx";
import { useCompany } from "./game.ts";
import { Price } from "./Price.tsx";
import { SalesChart } from "./SalesChart.tsx";

export function Shop() {
  const { advert, basin, days } = useCompany();
  return (
    <BuildingWindow title="Bath shop">
      <Basin ducks={basin} />
      <Price />
      <Part name="Adverts, by the day">
        <Adverts chosen={advert} />
      </Part>
      <Part name="Ducks sold">
        <SalesChart days={days} />
      </Part>
    </BuildingWindow>
  );
}
