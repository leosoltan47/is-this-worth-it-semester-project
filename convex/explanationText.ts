type ExplanationLanguage = "en" | "tr" | "ru";
type VerdictLabel = "good" | "average" | "ripoff" | "insufficient";

const explanationCopy = {
  en: {
    labels: {
      good: "good",
      average: "average",
      ripoff: "ripoff",
      insufficient: "insufficient",
    },
    bodies: {
      good: "The scanned price sits below the market median and remains close to the cheapest tracked source.",
      average: "The scanned price is still inside the normal band around the median.",
      ripoff:
        "The scanned price is materially above the market median, and cheaper tracked offers exist in North Cyprus.",
      insufficient:
        "There is not enough fresh market data to produce a confident verdict.",
    },
    intro(productName: string, verdictLabel: string) {
      return `${productName} is marked ${verdictLabel}. `;
    },
    question(question: string) {
      return `You asked: "${question}". `;
    },
    citationsPrefix: "The strongest citations come from ",
  },
  tr: {
    labels: {
      good: "iyi",
      average: "ortalama",
      ripoff: "kazik",
      insufficient: "yetersiz veri",
    },
    bodies: {
      good:
        "Taranan fiyat piyasa medyaninin altinda kaliyor ve en ucuz izlenen kaynaga yakin.",
      average:
        "Taranan fiyat hala medyan etrafindaki normal bant icinde kaliyor.",
      ripoff:
        "Taranan fiyat piyasa medyaninin belirgin sekilde ustunde ve Kuzey Kibris'ta daha ucuz teklifler var.",
      insufficient:
        "Guvenilir bir sonuc vermek icin yeterli kadar taze piyasa verisi yok.",
    },
    intro(productName: string, verdictLabel: string) {
      return `${productName} icin sonuc ${verdictLabel} olarak isaretlendi. `;
    },
    question(question: string) {
      return `Sordugun soru: "${question}". `;
    },
    citationsPrefix: "En guclu dayanaklar su magazalardan geliyor: ",
  },
  ru: {
    labels: {
      good: "выгодно",
      average: "нормально",
      ripoff: "переплата",
      insufficient: "недостаточно данных",
    },
    bodies: {
      good:
        "Цена ниже медианы по рынку и остается близкой к самому дешевому отслеживаемому предложению.",
      average:
        "Цена все еще находится в обычном диапазоне вокруг медианы.",
      ripoff:
        "Цена заметно выше медианы по рынку, и в Северном Кипре есть более дешевые предложения.",
      insufficient:
        "Недостаточно свежих рыночных данных, чтобы уверенно вынести вердикт.",
    },
    intro(productName: string, verdictLabel: string) {
      return `Для товара ${productName} статус: ${verdictLabel}. `;
    },
    question(question: string) {
      return `Вы спросили: "${question}". `;
    },
    citationsPrefix: "Основные подтверждения идут от магазинов: ",
  },
} as const satisfies Record<
  ExplanationLanguage,
  {
    labels: Record<VerdictLabel, string>;
    bodies: Record<VerdictLabel, string>;
    intro(productName: string, verdictLabel: string): string;
    question(question: string): string;
    citationsPrefix: string;
  }
>;

function resolveExplanationLanguage(language?: string): ExplanationLanguage {
  return language === "tr" || language === "ru" ? language : "en";
}

export function buildVerdictExplanation(args: {
  productName: string;
  verdictLabel: VerdictLabel;
  citations: Array<{
    storeName: string;
    priceTRY: number;
  }>;
  question?: string;
  language?: string;
}) {
  const locale = explanationCopy[resolveExplanationLanguage(args.language)];
  let answer = locale.intro(
    args.productName,
    locale.labels[args.verdictLabel],
  );

  answer += locale.bodies[args.verdictLabel];

  if (args.question) {
    answer += ` ${locale.question(args.question)}`;
  } else {
    answer += " ";
  }

  answer += `${locale.citationsPrefix}${args.citations
    .map((offer) => `${offer.storeName} (${offer.priceTRY.toFixed(0)} TRY)`)
    .join(", ")}.`;

  return answer;
}
