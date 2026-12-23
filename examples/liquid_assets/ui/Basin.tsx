/** The shop's basin: the ducks in it, and the shape of those there is room for. */
import { Box, Image } from "bureau/primitives";
import { tables } from "./game.ts";

const PLACES = Array.from({ length: tables.basinHolds }, (_, index) => index);

export function Basin({ ducks }: { ducks: number }) {
  return (
    <Box
      wrap
      justify="center"
      padding={[4, 0]}
      surface="well"
      fill="db32-cyan-bright"
    >
      {PLACES.map((place) => (
        // Narrower than a duck, so that twelve to a row overlap a little.
        <Box key={place} width={25} justify="center">
          <Image
            source="/img/duck_bob.png"
            frames={{ count: 6, frameMs: 140 }}
            pixelScale={1}
            silhouette={place < ducks ? undefined : "black"}
            opacity={place < ducks ? 1 : 0.15}
          />
        </Box>
      ))}
    </Box>
  );
}
