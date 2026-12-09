/**
 * The components the library shows: of the names its specimens import, those
 * that are components when the kit runs (functions, or React's forwardRef and
 * memo wrappers), not the types, contexts and helpers imported beside them.
 */
import type { SpecimenGroup } from "./specimens/specimen.ts";

const WRAPPERS = [Symbol.for("react.forward_ref"), Symbol.for("react.memo")];

export async function componentsOf(
  groups: SpecimenGroup[],
): Promise<Set<string>> {
  const components = new Set<string>();
  for (const specimen of groups.flatMap((group) => group.specimens)) {
    const module = await import(
      new URL(`../${specimen.source}`, import.meta.url).href
    ) as Record<string, unknown>;
    for (const name of specimen.names) {
      const value = module[name] as { $$typeof?: symbol } | undefined;
      if (typeof value === "function") components.add(name);
      else if (value?.$$typeof && WRAPPERS.includes(value.$$typeof)) {
        components.add(name);
      }
    }
  }
  return components;
}
