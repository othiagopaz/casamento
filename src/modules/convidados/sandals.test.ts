import { describe, expect, it } from "vitest";

import { getsSandals, sandalSummary } from "./sandals";

describe("sandals", () => {
  it("counts only the women, with or without a size", () => {
    const summary = sandalSummary([
      { sex: "M", sandalSize: "37/38" },
      { sex: "M", sandalSize: "" },
      { sex: "H", sandalSize: "" },
      { sex: "", sandalSize: "" },
    ]);

    expect(summary.needed).toBe(2);
    expect(summary.sized).toBe(1);
    expect(summary.sizes).toEqual([["37/38", 1]]);
  });

  it("ignores a size written down for someone who is not a woman", () => {
    const summary = sandalSummary([
      { sex: "H", sandalSize: "41/42" },
      { sex: "", sandalSize: "35/36" },
    ]);

    expect(summary).toEqual({ needed: 0, sized: 0, sizes: [] });
    expect(getsSandals({ sex: "H", sandalSize: "41/42" })).toBe(false);
  });

  it("adds up the pairs of each size, smallest first", () => {
    const summary = sandalSummary([
      { sex: "M", sandalSize: "37/38" },
      { sex: "M", sandalSize: "35/36" },
      { sex: "M", sandalSize: "37/38" },
    ]);

    expect(summary.sizes).toEqual([
      ["35/36", 1],
      ["37/38", 2],
    ]);
  });
});
