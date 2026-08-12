export function productKey(product) {
  return `${product?.kind ?? ''}:${product?.productType ?? ''}`
}

export function buildSimilarAssetProductDisplay(products) {
  const ordered = Array.isArray(products) ? [...products] : []
  const newProductIndex = ordered.findIndex((product) => (
    product?.similarAssetSelected === true
    && String(product?.productType || '').startsWith('ADMIN-')
  ))
  const featuredIndex = newProductIndex >= 0
    ? newProductIndex
    : ordered.findIndex((product) => product?.similarAssetSelected === true)
  if (featuredIndex < 0) {
    return { products: ordered, featuredProductKey: null }
  }

  const [featured] = ordered.splice(featuredIndex, 1)
  ordered.splice(Math.min(2, ordered.length), 0, featured)
  return {
    products: ordered,
    featuredProductKey: productKey(featured),
  }
}
