import { describe, expect, it } from "vitest";

import { parseVerdictId } from "../../convex/verdictId";

describe("verdict id parsing", () => {
  it("rejects verdict ids above the public max price", () => {
    expect(
      parseVerdictId("verdict:prod-rotband-25kg:100000001:na:1"),
    ).toBeNull();
  });

  it("rejects verdict ids with unsafe price integers", () => {
    expect(
      parseVerdictId("verdict:prod-rotband-25kg:9007199254740992:na:1"),
    ).toBeNull();
  });
});
