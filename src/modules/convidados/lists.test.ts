import { describe, expect, it } from "vitest";

import { mainList, reserveList } from "./lists";

const guests = [
  { name: "Carla Exemplo", reserve: false },
  { name: "Igor Suplente", reserve: true },
  { name: "Diego Exemplo", reserve: false },
];

describe("guest lists", () => {
  it("keeps the reserve out of the main list, in the same order", () => {
    expect(mainList(guests).map((guest) => guest.name)).toEqual(["Carla Exemplo", "Diego Exemplo"]);
  });

  it("lists only who is waiting for a place", () => {
    expect(reserveList(guests).map((guest) => guest.name)).toEqual(["Igor Suplente"]);
  });
});
