import { assertEquals } from "@std/assert";
import { formatShare } from "./share.ts";

Deno.test("a share rounds to the whole percent", () => {
  assertEquals(formatShare(1, 3), "33%");
});

Deno.test("none of the whole is 0%", () => {
  assertEquals(formatShare(0, 1_200_000), "0%");
});

Deno.test("a part too small to round to a percent is under one", () => {
  assertEquals(formatShare(946, 1_200_000), "<1%");
});

Deno.test("a part just under one percent does not round up to it", () => {
  assertEquals(formatShare(996, 100_000), "<1%");
});

Deno.test("all but a sliver of the whole is not all of it", () => {
  assertEquals(formatShare(1_199_054, 1_200_000), ">99%");
});

Deno.test("the whole is 100%", () => {
  assertEquals(formatShare(1_200_000, 1_200_000), "100%");
});
