import { describe, expect, it } from 'vitest'
import {
  buildSimilarAssetProductDisplay,
  productKey,
} from './similarAssetProductDisplay'

const product = (productType, similarAssetSelected = false) => ({
  kind: 'account',
  productType,
  similarAssetSelected,
})

describe('buildSimilarAssetProductDisplay', () => {
  it('첫 번째 유사 자산 상품 하나만 대표로 선택해 세 번째로 옮긴다', () => {
    const original = [product('A', true), product('B', true), product('C')]

    const result = buildSimilarAssetProductDisplay(original)

    expect(result.products.map(({ productType }) => productType)).toEqual(['B', 'C', 'A'])
    expect(result.featuredProductKey).toBe('account:A')
    expect(original.map(({ productType }) => productType)).toEqual(['A', 'B', 'C'])
  })

  it('신규 상품과 기존 상품에 근거가 함께 있으면 신규 상품을 대표로 선택한다', () => {
    const result = buildSimilarAssetProductDisplay([
      product('EXISTING-EVIDENCE', true),
      product('ADMIN-NEW', true),
      product('OTHER'),
    ])

    expect(result.products.map(({ productType }) => productType)).toEqual([
      'EXISTING-EVIDENCE',
      'OTHER',
      'ADMIN-NEW',
    ])
    expect(result.featuredProductKey).toBe('account:ADMIN-NEW')
  })

  it('상품이 두 개면 대표 상품을 마지막에 둔다', () => {
    const result = buildSimilarAssetProductDisplay([product('A', true), product('B')])

    expect(result.products.map(({ productType }) => productType)).toEqual(['B', 'A'])
    expect(result.featuredProductKey).toBe('account:A')
  })

  it('유사 자산 근거가 없으면 순서를 유지한다', () => {
    const result = buildSimilarAssetProductDisplay([product('A'), product('B'), product('C')])

    expect(result.products.map(({ productType }) => productType)).toEqual(['A', 'B', 'C'])
    expect(result.featuredProductKey).toBeNull()
  })
})

describe('productKey', () => {
  it('상품 출처와 상품 코드로 안정적인 키를 만든다', () => {
    expect(productKey({ kind: 'stock', productType: '123456' })).toBe('stock:123456')
  })
})
