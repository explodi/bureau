/**
 * The game, as the interface sees it: what the company is, and what the player may
 * order. src/bridge.cpp is the other side of it.
 */
import { useSyncExternalStore } from "react";

export type Place = "farm" | "works" | "shop" | "goose";

/** A day's figures, in cents. */
export interface Day {
  day: number;
  made: number;
  sold: number;
  takings: number;
  rubber: number;
  adverts: number;
  upkeep: number;
  profit: number;
  /** Of the ducks sold that day, those sold here: 0 to 1. */
  share: number;
}

export interface Company {
  name: string;
  day: number;
  cash: number;
  price: number;
  goosePrice: number;
  /** Places in the tables below. */
  rubber: number;
  advert: number;
  works: number;
  speed: 0 | 1 | 3;
  fame: number;
  afloat: number;
  basin: number;
  isJammed: boolean;
  days: Day[];
  news: { day: number; text: string }[];
  letter:
    | { id: string; from: string; text: string; yes: string; no: string }
    | null;
  ending: "bought" | "liquidated" | null;
  /** The building whose window is open. */
  open: Place | null;
}

/** The rules' own tables, which never change: src/company.cpp holds them. */
export interface Tables {
  rubbers: { name: string; cost: number; quality: number }[];
  adverts: { name: string; cost: number; fame: number }[];
  works: { name: string; price: number; ducks: number; upkeep: number }[];
  daySeconds: number;
  basinHolds: number;
  /** Characters, in the company's name. */
  nameHolds: number;
  goosePrice: number;
  gooseQuality: number;
  /** The least cash the bank stands for, in cents: below nothing. */
  overdraft: number;
  /** Where each building's name stands in the town. */
  labels: Record<Place, { x: number; y: number; z: number }>;
}

interface Native {
  /** Calls back on the UI's thread with every change to the company. */
  watchCompany(changed: (company: Company) => void): void;
  company(): Company;
  tables(): Tables;
  nameCompany(name: string): void;
  setPrice(cents: number): void;
  setRubber(index: number): void;
  setAdvert(index: number): void;
  buildWorks(): void;
  answerLetter(yes: boolean): void;
  buyTheGoose(): void;
  setSpeed(speed: 0 | 1 | 3): void;
  startAgain(): void;
  /** Opens a building's window, or closes the one that is open. */
  open(place: Place | null): void;
}

/** What the player may order. Each is a C++ function. */
export const game = globalThis.__native as unknown as Native;
export const tables = game.tables();

let company = game.company();
const watchers = new Set<() => void>();
game.watchCompany((changed) => {
  company = changed;
  for (const watcher of watchers) watcher();
});

/** The company now. A component that uses it renders again when it changes. */
export function useCompany(): Company {
  return useSyncExternalStore(
    (watcher) => {
      watchers.add(watcher);
      return () => watchers.delete(watcher);
    },
    () => company,
  );
}

/** Cents as the shop writes them: $8.50, or $1,240 for a round sum. */
export function dollars(cents: number): string {
  const whole = Math.floor(Math.abs(cents) / 100)
    .toString().replace(/\B(?=(\d{3})+$)/g, ",");
  const rest = Math.abs(cents) % 100;
  return `${cents < 0 ? "−" : ""}$${whole}${
    rest ? `.${String(rest).padStart(2, "0")}` : ""
  }`;
}
