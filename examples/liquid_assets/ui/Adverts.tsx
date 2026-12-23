/** The ways to be talked about, of which the shop pays for one. */
import { type Choice, Choices } from "./Choices.tsx";
import { dollars, game, tables } from "./game.ts";

/** In the order of kAdverts (src/company.cpp). */
const PICTURES = ["duck", "poster", "band", "duckman"];

const ADVERTS: Choice[] = tables.adverts.map((advert, index) => ({
  picture: `/img/${PICTURES[index]}.png`,
  name: advert.name,
  cost: advert.cost ? dollars(advert.cost) : "Free",
  gain: `Fame ${advert.fame}`,
  hint: `In time, ${advert.fame} people in 100 will have heard of you.`,
}));

export function Adverts({ chosen }: { chosen: number }) {
  return <Choices of={ADVERTS} chosen={chosen} onChoose={game.setAdvert} />;
}
