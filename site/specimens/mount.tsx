/**
 * A gallery bundle's body: the one specimen site/specimens/render.mm asks
 * for, by the id it puts on `__native.specimen`, in the box it crops out. It
 * stands under what a game's root holds: its catalog, loaded in the picture's
 * language, a `Frame` for the status bar's hints and the floating hint's
 * provider.
 */
import { Box } from "bureau/primitives";
import { Frame } from "bureau/kit/Bureau.tsx";
import { render } from "bureau/kit/render.ts";
import i18n from "bureau/kit/i18n/i18n.ts";
import type { Specimen } from "./specimen.ts";
import { FloatingHints } from "./hints.tsx";
import { CATALOG } from "./catalog.ts";

export function mount(specimens: Specimen[]) {
  const native = globalThis.__native as unknown as {
    specimen?: string;
    language?: () => string;
  };
  i18n.init({ resources: CATALOG, lng: native.language?.() ?? "en" });
  const specimen = specimens.find((each) => each.id === native.specimen);
  if (!specimen) throw new Error(`no specimen "${native.specimen}"`);
  const Drawn = specimen.render;
  render(
    <Frame>
      <FloatingHints>
        <Box
          width="100%"
          height="100%"
          align="start"
          justify="start"
          windowBusy={false}
        >
          {/* Room for what draws outside its box: a frame's outer ring, a drop. */}
          <Box id="specimen" direction="column" padding={4}>
            <Drawn />
          </Box>
        </Box>
      </FloatingHints>
    </Frame>,
  );
}
