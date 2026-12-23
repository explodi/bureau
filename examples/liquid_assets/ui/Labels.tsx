/** A sign over each building, which follows the camera and opens the building. */
import { Layer, Text } from "bureau/primitives";
import { Button, type Tone } from "bureau/kit/Bureau.tsx";
import { dollars, game, type Place, tables, useCompany } from "./game.ts";
import { isOnTheLeft, PLACES } from "./shortcuts.ts";

export function Labels() {
  const { basin, ending, goosePrice, isJammed, rubber, works } = useCompany();
  return (
    <>
      <Sign place="farm" name="Farm">{tables.rubbers[rubber]!.name}</Sign>
      <Sign place="works" name="Works" tone={isJammed ? "bad" : "neutral"}>
        {isJammed ? "Jammed" : `${tables.works[works]!.ducks} a day`}
      </Sign>
      <Sign place="shop" name="Shop">{`${basin} waiting`}</Sign>
      <Sign place="goose" name="Goose">
        {ending === "bought" ? "Sold" : dollars(goosePrice)}
      </Sign>
    </>
  );
}

function Sign(
  { place, name, tone = "neutral", children }: {
    place: Place;
    name: string;
    tone?: Tone;
    /** The figure that matters there. */
    children: string;
  },
) {
  const { open } = useCompany();
  const isOpen = open === place;
  // An open window stands on the other side of the town, over the signs there.
  if (open && isOnTheLeft(open) !== isOnTheLeft(place)) return null;
  return (
    <Layer
      stacking="world"
      anchor={{ kind: "world", ...tables.labels[place], centered: true }}
      passThrough
    >
      <Button
        size="compact"
        pressed={isOpen}
        hint={`Go in, or press ${PLACES.indexOf(place) + 1}.`}
        layout={{ gap: 6 }}
        onPress={() => game.open(isOpen ? null : place)}
      >
        <Text typeStyle="ui-14-solid" nowrap>{name}</Text>
        <Text typeStyle="ui-14-solid" ink={`ink-${tone}`} nowrap>
          {children}
        </Text>
      </Button>
    </Layer>
  );
}
