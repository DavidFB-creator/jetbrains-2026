import { describe, expect, it } from "vitest";
import { sameOrder, stableOrder } from "./orden-estable";

type Card = { id: string; size: number };
const card = (id: string, size: number): Card => ({ id, size });
const ids = (cards: Card[]) => cards.map((c) => c.id);
const keyOf = (c: Card) => c.id;

describe("stableOrder", () => {
  it("the first time keeps the order it gets (by size, from the API)", () => {
    const result = stableOrder(null, [card("a", 5), card("b", 3), card("c", 1)], keyOf);
    expect(ids(result.items)).toEqual(["a", "b", "c"]);
    expect(result.order).toEqual(["a", "b", "c"]);
  });

  it("a card whose group shrinks keeps its place", () => {
    // The API now sorts «a» last because it went from 5 to 2 students.
    const result = stableOrder(["a", "b", "c"], [card("b", 3), card("c", 3), card("a", 2)], keyOf);
    expect(ids(result.items)).toEqual(["a", "b", "c"]);
    expect(result.items[0].size).toBe(2); // with the fresh data
  });

  it("new cards go at the end, in the order they come", () => {
    const result = stableOrder(["a", "b"], [card("d", 9), card("a", 5), card("e", 1), card("b", 3)], keyOf);
    expect(ids(result.items)).toEqual(["a", "b", "d", "e"]);
    expect(result.order).toEqual(["a", "b", "d", "e"]);
  });

  it("cards whose group is gone disappear and the rest keep their relative order", () => {
    const result = stableOrder(["a", "b", "c"], [card("c", 4), card("a", 1)], keyOf);
    expect(ids(result.items)).toEqual(["a", "c"]);
    expect(result.order).toEqual(["a", "c"]);
  });

  it("a card that disappears and comes back goes at the end", () => {
    const gone = stableOrder(["a", "b"], [card("b", 2)], keyOf);
    const back = stableOrder(gone.order, [card("a", 6), card("b", 2)], keyOf);
    expect(ids(back.items)).toEqual(["b", "a"]);
  });

  it("with no cards, the order is empty", () => {
    expect(stableOrder(["a"], [], keyOf)).toEqual({ items: [], order: [] });
  });
});

describe("sameOrder", () => {
  it("compares keys and order", () => {
    expect(sameOrder(["a", "b"], ["a", "b"])).toBe(true);
    expect(sameOrder(["a", "b"], ["b", "a"])).toBe(false);
    expect(sameOrder(["a"], ["a", "b"])).toBe(false);
    expect(sameOrder(null, [])).toBe(false);
  });
});
