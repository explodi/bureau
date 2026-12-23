/** Somebody has written, and would like an answer. */
import { useEffect, useState } from "react";
import { Box, Image, Text } from "bureau/primitives";
import { MessageBox } from "bureau/kit/MessageBox.tsx";
import { type Company, game } from "./game.ts";

export function Letter(
  { letter }: { letter: NonNullable<Company["letter"]> },
) {
  const { id, from, text, yes, no } = letter;
  const isFromTheGoose = id === "pact" || id === "savings";
  // A key meant for a window must not answer a letter that has just landed on it.
  const [isRead, setIsRead] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsRead(true), 800);
    return () => clearTimeout(timer);
  }, []);
  const answer = (isYes: boolean) => {
    if (isRead) game.answerLetter(isYes);
  };
  return (
    <MessageBox
      severity="question"
      title="A letter"
      mark={
        <Image
          source={isFromTheGoose ? "/img/goose.png" : "/img/letter.png"}
          pixelScale={2}
        />
      }
      message={
        <Box direction="column" gap={8}>
          <Text typeStyle="ui-15-solid" ink="ink-neutral">{from}</Text>
          <Text>{text}</Text>
        </Box>
      }
      buttons={[
        { label: no, onSelect: () => answer(false) },
        {
          label: yes,
          onSelect: () => answer(true),
          isDefault: true,
        },
      ]}
      // To put a letter down unanswered is to say no.
      onDismiss={() => answer(false)}
    />
  );
}
