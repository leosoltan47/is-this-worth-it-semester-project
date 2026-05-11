import { describe, expect, it } from "vitest";

import {
  validateCheapestOffersRequest,
  validateEvaluatePriceBody,
  validateExplainVerdictBody,
} from "../../convex/httpValidation";

describe("http validation", () => {
  it("rejects malformed offer product ids", () => {
    expect(() =>
      validateCheapestOffersRequest(
        new URL(
          "https://example.com/api/offers/cheapest?productId=bad%20id&region=NCY",
        ),
      ),
    ).toThrowError("Invalid productId.");
  });

  it("rejects malformed price payloads instead of treating them as undefined", () => {
    expect(() =>
      validateEvaluatePriceBody({
        productId: "prod-rotband-25kg",
        userCurrency: "TRY",
        userPrice: "190",
      }),
    ).toThrowError("Expected userPrice to be a number.");
  });

  it("rejects malformed price product ids", () => {
    expect(() =>
      validateEvaluatePriceBody({
        productId: "bad id",
        userCurrency: "TRY",
      }),
    ).toThrowError("Invalid productId.");
  });

  it("rejects malformed explain questions instead of dropping them", () => {
    expect(() =>
      validateExplainVerdictBody({
        verdictId: "verdict-prod-rotband-25kg",
        language: "en",
        question: 42,
      }),
    ).toThrowError("Expected question to be a string.");
  });
});
