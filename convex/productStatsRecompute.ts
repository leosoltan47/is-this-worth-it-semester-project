export async function recomputeTouchedProductsSequentially<ProductId>(
  productIds: Iterable<ProductId>,
  recompute: (productId: ProductId) => Promise<void>,
) {
  // Keep offer reads serialized after a source commit so product stats cannot overlap.
  const queuedProductIds = [...new Set(productIds)];

  for (const productId of queuedProductIds) {
    await recompute(productId);
  }
}
