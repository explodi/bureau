/** Before the clock starts: the company needs a name. */
import { useState } from "react";
import { Box, Image } from "bureau/primitives";
import { BodyText, Button, KeyRow } from "bureau/kit/Bureau.tsx";
import { Dialog } from "bureau/kit/Dialog.tsx";
import { TextField } from "bureau/kit/TextField.tsx";
import { dollars, game, tables, useCompany } from "./game.ts";

export function Start() {
  const company = useCompany();
  const [name, setName] = useState("");
  const start = () => {
    game.nameCompany(name || company.name);
    game.setSpeed(1);
    game.open("shop");
  };
  return (
    <Dialog
      title="Liquid Assets"
      width={480}
      onClose={start}
      footer={
        <KeyRow align="end" wide>
          <Button isDefault onPress={start}>Open for business</Button>
        </KeyRow>
      }
    >
      <Box gap={16}>
        <Image
          source="/img/duck_bob.png"
          pixelScale={2}
          frames={{ count: 6, frameMs: 140 }}
        />
        <Box direction="column" gap={12} grow={1} basis={0}>
          <BodyText>
            An aunt has left you a rubber farm, a duck works and a bath shop.
            She has left the town’s other duck shop to a goose, who got there
            first.
          </BodyText>
          <BodyText>
            {`Save ${dollars(tables.goosePrice)} and the goose will sell. Owe ${
              dollars(-tables.overdraft)
            } and the bank will.`}
          </BodyText>
          <BodyText small>What will you call the company?</BodyText>
          <TextField
            value={name}
            placeholder={company.name}
            maxLength={tables.nameHolds}
            onValueChange={setName}
            onEnter={start}
          />
        </Box>
      </Box>
    </Dialog>
  );
}
