import { assertEquals } from "@std/assert";
import type { HostDivision } from "bureau/host";
import {
  isBookDivision,
  isTabletopDivision,
  splitPanes,
} from "./useViewport.ts";

const verticalFold: HostDivision = {
  left: 465,
  top: 0,
  right: 486,
  bottom: 669,
  width: 21,
  height: 669,
  axis: "vertical",
};

const horizontalFold: HostDivision = {
  left: 0,
  top: 465,
  right: 669,
  bottom: 486,
  width: 669,
  height: 21,
  axis: "horizontal",
};

Deno.test("splitPanes returns null when flat", () => {
  assertEquals(splitPanes({ width: 951, height: 669 }, null), null);
});

Deno.test("splitPanes splits vertical fold into left and right pages clear of crease", () => {
  const panes = splitPanes({ width: 951, height: 669 }, verticalFold);
  assertEquals(panes, {
    first: { left: 0, top: 0, width: 465, height: 669 },
    second: { left: 486, top: 0, width: 465, height: 669 },
  });
  assertEquals(isBookDivision({ width: 951, height: 669 }, verticalFold), true);
  assertEquals(
    isTabletopDivision({ width: 951, height: 669 }, verticalFold),
    false,
  );
});

Deno.test("splitPanes splits horizontal fold into upper and lower panes clear of crease", () => {
  const panes = splitPanes({ width: 669, height: 951 }, horizontalFold);
  assertEquals(panes, {
    first: { left: 0, top: 0, width: 669, height: 465 },
    second: { left: 0, top: 486, width: 669, height: 465 },
  });
  assertEquals(
    isTabletopDivision({ width: 669, height: 951 }, horizontalFold),
    true,
  );
  assertEquals(
    isBookDivision({ width: 669, height: 951 }, horizontalFold),
    false,
  );
});

Deno.test("book and tabletop posture checks reject cramped panes", () => {
  assertEquals(
    isBookDivision({ width: 520, height: 669 }, {
      ...verticalFold,
      left: 250,
      right: 270,
      width: 20,
    }),
    false,
  );
  assertEquals(
    isTabletopDivision({ width: 669, height: 420 }, {
      ...horizontalFold,
      top: 200,
      bottom: 220,
      height: 20,
    }),
    false,
  );
});
