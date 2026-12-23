// A whole little UI, as a game writes one: the kit, its default platform, and a
// function of the game's own on `__native`.
import { useState } from "react";
import { Box, Image, Text } from "bureau/primitives";
import { Button } from "bureau/kit/Bureau.tsx";
import { render } from "bureau/kit/render.ts";

const native = globalThis.__native as unknown as {
  pressed(times: number): void;
};

/** A save the disk has no room for, told a moment after the press. */
async function save() {
  await new Promise((resolve) => setTimeout(resolve, 1));
  throw new Error("the disk is full");
}

function Hello() {
  const [times, setTimes] = useState(0);
  return (
    <Box id="hello" direction="column">
      <Text>{`Pressed ${times}`}</Text>
      <Button
        id="press"
        onPress={() => {
          native.pressed(times + 1);
          setTimes(times + 1);
        }}
      >
        Press
      </Button>
      <Button id="save" onPress={save}>Save</Button>
      <Image id="picture" source="/icons/controller-xbox-a.png" />
    </Box>
  );
}

render(<Hello />);
