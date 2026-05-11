import { fireEvent, render, screen } from "@testing-library/react-native";

import { OcrReviewScreen } from "../screens/OcrReviewScreen";

const baseReceipt = {
  fileId: "receipt-1",
  locale: "en" as const,
  storeName: "Sah Yapi Market",
  purchasedAt: Date.parse("2026-03-18T16:18:00.000Z"),
  status: "needs_review" as const,
  redactionsApplied: ["phone", "card_fragment"],
  ocrTextPreview: "TEL [REDACTED_PHONE] ...",
  lineItems: [
    {
      id: "line-1",
      name: "Knauf Rotband Plaster 25kg",
      price: 190,
      currency: "TRY",
      quantity: 1,
    },
  ],
};

describe("OcrReviewScreen", () => {
  it("shows an empty state and hides the continue CTA when OCR returned no items", () => {
    render(
      <OcrReviewScreen
        locale="en"
        receipt={{ ...baseReceipt, lineItems: [] }}
        selectedItemId=""
        onApplyDraft={jest.fn()}
        onSelectItem={jest.fn()}
        onContinue={jest.fn()}
        onBack={jest.fn()}
      />,
    );

    expect(screen.getByText(/no receipt lines found/i)).toBeTruthy();
    expect(screen.getByText(/go back and rescan the receipt/i)).toBeTruthy();
    expect(screen.getByText(/^back$/i)).toBeTruthy();
    expect(screen.queryByText(/continue to match/i)).toBeNull();
  });

  it("commits edited store and line item fields before continuing", () => {
    const onApplyDraft = jest.fn();
    const onContinue = jest.fn();

    render(
      <OcrReviewScreen
        locale="en"
        receipt={baseReceipt}
        selectedItemId="line-1"
        onApplyDraft={onApplyDraft}
        onSelectItem={jest.fn()}
        onContinue={onContinue}
        onBack={jest.fn()}
      />,
    );

    fireEvent.changeText(
      screen.getByTestId("ocr-review-store-input"),
      "Lemar Home",
    );
    fireEvent.changeText(
      screen.getByTestId("ocr-review-name-input"),
      "Weber Flex Tile Adhesive 25kg",
    );
    fireEvent.changeText(screen.getByTestId("ocr-review-price-input"), "312");
    fireEvent.changeText(screen.getByTestId("ocr-review-quantity-input"), "2");
    fireEvent.press(screen.getByTestId("ocr-review-apply-button"));
    fireEvent.press(screen.getByText(/continue to match/i));

    expect(onApplyDraft).toHaveBeenCalledWith({
      storeName: "Lemar Home",
      item: {
        id: "line-1",
        name: "Weber Flex Tile Adhesive 25kg",
        price: 312,
        quantity: 2,
      },
    });
    expect(onContinue).toHaveBeenCalledWith({
      storeName: "Lemar Home",
      item: {
        id: "line-1",
        name: "Weber Flex Tile Adhesive 25kg",
        price: 312,
        quantity: 2,
      },
    });
  });
});
