/** How it went. It stands aside, for the tower has changed too. */
import { Box, Image } from "bureau/primitives";
import { BodyText, Button, Window } from "bureau/kit/Bureau.tsx";
import { StatList } from "bureau/kit/StatList.tsx";
import { type Company, dollars, game, useCompany } from "./game.ts";

const ENDINGS = {
  bought: {
    title: "The goose has sold",
    picture: "/img/goose.png",
    text:
      "She took the money, the hat and the good chair. There is a duck on the tower now. It is gold, and it is yours.",
  },
  liquidated: {
    title: "Liquidated",
    picture: "/img/bath.png",
    text:
      "The bank has pulled the plug. Your assets have been liquidated, which for rubber takes a surprising amount of heat.",
  },
} as const;

export function Ending(
  { ending }: { ending: NonNullable<Company["ending"]> },
) {
  const { cash, day } = useCompany();
  const { title, picture, text } = ENDINGS[ending];
  return (
    <Window title={title} width={336}>
      <Box direction="column" gap={12} padding={16}>
        <Box gap={12}>
          <Image source={picture} pixelScale={2} />
          <Box direction="column" grow={1} basis={0}>
            <BodyText small>{text}</BodyText>
          </Box>
        </Box>
        <StatList
          items={[
            { label: "Days in business", value: day },
            { label: "In the bank", value: dollars(cash) },
          ]}
        />
        <Button
          fill
          autoFocus
          onPress={() => {
            game.open(null);
            game.startAgain();
          }}
        >
          Start again
        </Button>
      </Box>
    </Window>
  );
}
