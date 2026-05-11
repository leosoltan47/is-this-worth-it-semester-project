import { demoProducts, getDemoSeedSnapshot } from "../convex/demoData";
import { assertFeedQuality } from "../convex/feedQuality";

const snapshot = getDemoSeedSnapshot();
const summary = assertFeedQuality({
  products: demoProducts,
  stores: snapshot.stores,
  offers: snapshot.offers,
});

console.log("Feed quality checks passed.");
console.table({
  activeFeeds: summary.activeStoreCount,
  freshFeeds: summary.freshStoreCount,
  inStockOffers: summary.inStockOfferCount,
  freshOffers: summary.freshOfferCount,
  productsMeetingOfferFloor: summary.productsMeetingOfferFloor,
});
