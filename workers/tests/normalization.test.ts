import assert from "node:assert/strict";
import test from "node:test";

import { normalizeDescriptor, tokenizeProductText } from "../src/normalization.js";

test("maps multilingual synonyms into canonical tokens", () => {
  assert.deepEqual(tokenizeProductText("Weber Flex Seramik Yapistirici 25kg"), [
    "adhesive",
    "flex",
    "tile",
    "weber",
  ]);
});

test("extracts unit and normalized key", () => {
  const descriptor = normalizeDescriptor("Knauf Rotband Alci Sivasi 25kg");

  assert.equal(descriptor.unitToken, "25kg");
  assert.equal(descriptor.normalizedKey, "25kg knauf plaster rotband");
});
