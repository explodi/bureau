/** Where the interface starts. It holds no component of its own: an edit to this file
 * is the one that starts everything over. */
import { Box } from "bureau/primitives";
import { Frame } from "bureau/kit/Bureau.tsx";
import { RefreshNotice } from "bureau/kit/refresh/RefreshNotice.tsx";
import { render } from "bureau/kit/render.ts";
import { App } from "./App.tsx";

const native = globalThis.__native as unknown as {
  setSurface(node: number): void;
};

render(
  <Frame>
    {/* The town, behind everything: src/main.cpp hears what the mouse does on it. */}
    <Box
      width="100%"
      height="100%"
      nodeRef={(node) => native.setSurface(node?.id ?? 0)}
    />
    <App />
    {globalThis.__refresh && <RefreshNotice runtime={globalThis.__refresh} />}
  </Frame>,
);
