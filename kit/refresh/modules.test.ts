import { assertEquals, assertThrows } from "@std/assert";
import { type ModuleCode, ModuleRegistry } from "./modules.ts";

function registry(): ModuleRegistry {
  return new ModuleRegistry({
    packages: {},
    register() {},
    sign: () => () => {},
    isSameComponent: () => false,
  });
}

const module = (id: string, names: string[], code: ModuleCode) => ({
  id,
  version: "",
  names,
  makes: false,
  code,
});

Deno.test("an importer calls an edited function without running again", () => {
  const modules = registry();
  let runs = 0;
  modules.define(module("greet", ["greet"], (_, exports) => {
    exports.greet = () => "hello";
  }));
  modules.define(module("page", ["show"], (require, exports) => {
    runs++;
    const greeting = require("greet");
    exports.show = () => (greeting.greet as () => string)();
  }));
  const page = modules.require("page") as { show(): string };
  modules.replace([module("greet", ["greet"], (_, exports) => {
    exports.greet = () => "good day";
  })]);
  assertEquals([page.show(), runs], ["good day", 1]);
});

Deno.test("a module that computed from an edited constant runs again", () => {
  const modules = registry();
  modules.define(module("limit", ["LIMIT"], (_, exports) => {
    exports.LIMIT = 10;
  }));
  modules.define(module("double", ["DOUBLE"], (require, exports) => {
    exports.DOUBLE = (require("limit").LIMIT as number) * 2;
  }));
  const double = modules.require("double");
  const { ran } = modules.replace([module("limit", ["LIMIT"], (_, exports) => {
    exports.LIMIT = 50;
  })]);
  assertEquals(double.DOUBLE, 100);
  assertEquals(ran.map(({ id }) => id), ["limit", "double"]);
});

Deno.test("an edit that throws puts every module back", () => {
  const modules = registry();
  modules.define(module("limit", ["LIMIT"], (_, exports) => {
    exports.LIMIT = 10;
  }));
  const limit = modules.require("limit");
  assertThrows(
    () =>
      modules.replace([module("limit", ["LIMIT"], () => {
        throw new Error("no limit");
      })]),
    Error,
    "no limit",
  );
  assertEquals(limit.LIMIT, 10);
});

/** A module that only passes on what another computes from a third. */
const heading = module("heading", ["SAY"], (require, exports) => {
  exports.SAY = `${require("unit").UNIT}!`;
});
const unit = (name: string) =>
  module("unit", ["UNIT"], (_, exports) => {
    exports.UNIT = name;
  });
const counter = (color: string) =>
  module("counter", ["LABEL"], (require, exports) => {
    exports.LABEL = `${color} ${require("heading").SAY}`;
  });

Deno.test("a module edited with a constant two imports away gets its new value", () => {
  const modules = registry();
  for (const source of [unit("cars"), heading, counter("blue")]) {
    modules.define(source);
  }
  const shown = modules.require("counter");
  modules.replace([counter("red"), unit("jets")]);
  assertEquals(shown.LABEL, "red jets!");
});

Deno.test("a module that is gone does not run again, unless the edit is undone", () => {
  const modules = registry();
  for (const source of [unit("cars"), heading, counter("blue")]) {
    modules.define(source);
  }
  const shown = modules.require("counter");
  const plain = module("counter", ["LABEL"], (require, exports) => {
    exports.LABEL = require("unit").UNIT;
  });
  const { ran, undo } = modules.replace([plain, unit("jets")], ["heading"]);
  assertEquals(ran.map(({ id }) => id), ["unit", "counter"]);
  assertEquals(Object.keys(modules.versions()), ["unit", "counter"]);
  undo();
  assertEquals(shown.LABEL, "blue cars!");
  modules.replace([unit("vans")]);
  assertEquals(shown.LABEL, "blue vans!");
});
