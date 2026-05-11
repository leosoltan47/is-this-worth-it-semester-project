import {
  evaluateDeterministicVerdict,
  rankProductMatches,
  resolveProductMatch,
} from "../backend/pricingEngine";

const catalog = [
  {
    id: "prod-rotband-25kg",
    canonicalName: "Knauf Rotband Plaster 25kg",
    brand: "Knauf",
    category: "construction",
    unitLabel: "25kg",
    aliases: ["rotband 25kg"],
  },
  {
    id: "prod-weber-flex",
    canonicalName: "Weber Flex Tile Adhesive 25kg",
    brand: "Weber",
    category: "construction",
    unitLabel: "25kg",
    aliases: ["weber flex 25kg"],
  },
  {
    id: "prod-bosch-bit",
    canonicalName: "Bosch Masonry Drill Bit 8mm",
    brand: "Bosch",
    category: "construction",
    unitLabel: "8mm",
    aliases: ["bosch drill bit 8mm"],
  },
] as const;

describe("pricingEngine", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-03-17T16:00:00.000Z"));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("ranks the exact brand and size match first with high confidence", () => {
    const matches = rankProductMatches(catalog, {
      text: "Knauf Rotband 25 kg",
      category: "construction",
    });

    expect(matches[0]?.id).toBe("prod-rotband-25kg");
    expect(matches[0]?.confidence).toBeGreaterThanOrEqual(0.9);
  });

  it("refuses to auto-resolve an ambiguous unit-only query", () => {
    const match = resolveProductMatch(catalog, {
      text: "25kg",
      category: "construction",
    });

    expect(match).toBeNull();
  });

  it("marks verdicts insufficient when the offer count is thin", () => {
    const verdict = evaluateDeterministicVerdict(
      [
        {
          storeId: "s1",
          priceTRY: 194,
          fetchedAt: Date.UTC(2026, 2, 17, 14, 0),
        },
        {
          storeId: "s2",
          priceTRY: 206,
          fetchedAt: Date.UTC(2026, 2, 17, 12, 0),
        },
      ],
      {
        userPriceTRY: 200,
        matchConfidence: 0.95,
      },
    );

    expect(verdict.verdictLabel).toBe("insufficient");
    expect(verdict.reasonCodes).toContain("not-enough-offers");
  });

  it("marks verdicts insufficient when product resolution confidence is too low", () => {
    const verdict = evaluateDeterministicVerdict(
      [
        {
          storeId: "s1",
          priceTRY: 194,
          fetchedAt: Date.UTC(2026, 2, 17, 14, 0),
        },
        {
          storeId: "s2",
          priceTRY: 206,
          fetchedAt: Date.UTC(2026, 2, 17, 12, 0),
        },
        {
          storeId: "s3",
          priceTRY: 212,
          fetchedAt: Date.UTC(2026, 2, 16, 16, 45),
        },
      ],
      {
        userPriceTRY: 200,
        matchConfidence: 0,
      },
    );

    expect(verdict.confidenceScore).toBeLessThan(0.55);
    expect(verdict.verdictLabel).toBe("insufficient");
    expect(verdict.reasonCodes).toContain("confidence-too-low");
  });

  it("keeps good and ripoff labels deterministic once confidence is sufficient", () => {
    const offers = [
      { storeId: "s1", priceTRY: 194, fetchedAt: Date.UTC(2026, 2, 17, 14, 0) },
      { storeId: "s2", priceTRY: 206, fetchedAt: Date.UTC(2026, 2, 17, 12, 0) },
      {
        storeId: "s3",
        priceTRY: 212,
        fetchedAt: Date.UTC(2026, 2, 16, 16, 45),
      },
    ];

    expect(
      evaluateDeterministicVerdict(offers, {
        userPriceTRY: 189,
        matchConfidence: 0.95,
      }).verdictLabel,
    ).toBe("good");

    expect(
      evaluateDeterministicVerdict(offers, {
        userPriceTRY: 230,
        matchConfidence: 0.95,
      }).verdictLabel,
    ).toBe("ripoff");
  });

  it("treats stale-only offer sets as insufficient data", () => {
    const verdict = evaluateDeterministicVerdict(
      [
        {
          storeId: "s1",
          priceTRY: 194,
          fetchedAt: Date.UTC(2026, 2, 16, 10, 0),
        },
        {
          storeId: "s2",
          priceTRY: 206,
          fetchedAt: Date.UTC(2026, 2, 16, 9, 0),
        },
        {
          storeId: "s3",
          priceTRY: 212,
          fetchedAt: Date.UTC(2026, 2, 15, 16, 45),
        },
      ],
      {
        userPriceTRY: 200,
        matchConfidence: 0.95,
      },
    );

    expect(verdict.offersUsed).toHaveLength(0);
    expect(verdict.verdictLabel).toBe("insufficient");
    expect(verdict.reasonCodes).toContain("stale-offers");
  });
});
