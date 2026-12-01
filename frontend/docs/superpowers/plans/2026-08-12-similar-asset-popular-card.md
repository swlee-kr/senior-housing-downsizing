# Similar Asset Popular Card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Place one representative `similarAssetSelected` product in the third display position of each recommendation period and show the existing `비슷한 자산 인기` badge and yellow emphasis only on that card.

**Architecture:** A pure finance display helper selects the first matching product from the original order, returns a copied display order, and identifies the representative with a stable `kind:productType` key. `RecommendationResultView` keeps the API product array for caching and favorite logic, while rendering the helper's display array and applying emphasis only to the returned representative key.

**Tech Stack:** Vue 3, Pinia, Vitest, Vue Test Utils, Vite.

## Global Constraints

- Use `similarAssetSelected`, never the global LIKE-derived `popular`, as the evidence for this badge.
- If several products are marked in one period, only the first product in the original API order is featured.
- Put the featured product in index `2`; with fewer than three products, put it last.
- Do not mutate the API product array or change favorite, cache, rate, product-detail, or backend behavior.
- Do not expose a recommendation score or similar-customer personal data.
- Reuse the current badge color, yellow card border, spacing, buttons, and responsive grid.
- Preserve all pre-existing uncommitted frontend changes that are outside this feature.

---

### Task 1: Pure Product Display Placement

**Files:**

- Create: `src/utils/finance/similarAssetProductDisplay.js`
- Create: `src/utils/finance/similarAssetProductDisplay.test.js`

**Interfaces:**

- Consumes: product objects containing `kind`, `productType`, and `similarAssetSelected`.
- Produces: `productKey(product): string` and `buildSimilarAssetProductDisplay(products): { products: object[], featuredProductKey: string | null }`.

- [ ] **Step 1: Write failing tests for third-position placement and representative selection**

```js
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

  it('상품이 두 개면 대표 상품을 마지막에 둔다', () => {
    const result = buildSimilarAssetProductDisplay([product('A', true), product('B')])
    expect(result.products.map(({ productType }) => productType)).toEqual(['B', 'A'])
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
```

- [ ] **Step 2: Run the focused test and verify RED**

Run: `npm test -- src/utils/finance/similarAssetProductDisplay.test.js --run`

Expected: FAIL because `similarAssetProductDisplay.js` does not exist.

- [ ] **Step 3: Implement the minimal pure helper**

```js
export function productKey(product) {
  return `${product?.kind ?? ''}:${product?.productType ?? ''}`
}

export function buildSimilarAssetProductDisplay(products) {
  const ordered = Array.isArray(products) ? [...products] : []
  const featuredIndex = ordered.findIndex((product) => product?.similarAssetSelected === true)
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
```

- [ ] **Step 4: Run the focused test and verify GREEN**

Run: `npm test -- src/utils/finance/similarAssetProductDisplay.test.js --run`

Expected: all four focused tests pass.

### Task 2: Recommendation Result Card Rendering

**Files:**

- Modify: `src/views/RecommendationResultView.test.js`
- Modify: `src/views/RecommendationResultView.vue`

**Interfaces:**

- Consumes: `buildSimilarAssetProductDisplay(products)` and `productKey(product)` from Task 1.
- Produces: each display period includes `displayProducts` and `similarAssetPopularProductKey`; the template renders `displayProducts` and highlights only the matching key.

- [ ] **Step 1: Add a failing component test using the real Vue component**

Keep the existing API-error test, then add a complete recommendation response fixture with three account products. Mark products `A` and `B` as `similarAssetSelected=true`, set a non-featured product to `popular=true`, mount the component, and assert the consumer-visible result:

```js
it('첫 유사 자산 상품만 세 번째 카드로 이동하고 배지를 표시한다', async () => {
  recommendationApi.submit.mockResolvedValue({
    periods: [{
      code: 'UNDER_12M',
      label: '1~11개월',
      hint: '예치기간 1~11개월',
      fallback: false,
      products: [
        accountProduct('A', { similarAssetSelected: true }),
        accountProduct('B', { similarAssetSelected: true, popular: true }),
        accountProduct('C'),
      ],
    }],
  })

  const wrapper = mount(RecommendationResultView)
  await flushPromises()

  const cards = wrapper.findAll('.p-card')
  expect(cards.map((card) => card.get('.p-name').text())).toEqual(['B', 'C', 'A'])
  expect(wrapper.findAll('.badge-popular')).toHaveLength(1)
  expect(cards[2].get('.badge-popular').text()).toBe('비슷한 자산 인기')
  expect(cards[2].classes()).toContain('is-similar-asset-popular')
  expect(cards[0].classes()).not.toContain('is-similar-asset-popular')
})
```

The `accountProduct` test fixture must contain the real response fields used by the component: `kind`, `productType`, `category`, `name`, `institution`, `safetyLevel`, `rate`, `afterTaxRate`, `termMonths`, `recommendReason`, `comparisonNote`, `popular`, and `similarAssetSelected`.

- [ ] **Step 2: Run the component test and verify RED**

Run: `npm test -- src/views/RecommendationResultView.test.js --run`

Expected: FAIL because the current component keeps API order and uses `popular` for the badge and border.

- [ ] **Step 3: Build display-only period data after the API response**

Import the Task 1 functions. After the current period-code sort, assign view data without changing `period.products`:

```js
periods.value = rawPeriods.map((period) => {
  const display = buildSimilarAssetProductDisplay(period.products)
  return {
    ...period,
    displayProducts: display.products,
    similarAssetPopularProductKey: display.featuredProductKey,
  }
})
```

Keep product detail caching, empty-period detection, and favorite restoration based on `period.products`.

- [ ] **Step 4: Render the display order and evidence-driven emphasis**

Change the card loop and emphasis conditions:

```vue
<article
  v-for="p in period.displayProducts"
  :key="productKey(p)"
  class="p-card"
  :class="{
    'is-similar-asset-popular': period.similarAssetPopularProductKey === productKey(p),
    'is-locked': !rec.productActive(p.termMonths),
    'is-selected': rec.isFavorited(period.code, p.productType),
  }"
>
  <!-- existing risk and category badges stay unchanged -->
  <span
    v-if="period.similarAssetPopularProductKey === productKey(p)"
    class="badge badge-popular"
  >비슷한 자산 인기</span>
</article>
```

Rename only the current selector `.p-card.is-popular` to `.p-card.is-similar-asset-popular`; retain its declarations exactly.

- [ ] **Step 5: Run focused tests and verify GREEN**

Run: `npm test -- src/utils/finance/similarAssetProductDisplay.test.js src/views/RecommendationResultView.test.js --run`

Expected: placement helper and component tests all pass, including the pre-existing error-message regression test.

### Task 3: Full Frontend Verification

**Files:**

- Modify only if a task-related regression is found: files from Tasks 1–2.

**Interfaces:**

- Consumes: the completed display helper and component integration.
- Produces: a verified frontend build with no unrelated file changes.

- [ ] **Step 1: Run the full frontend test suite**

Run: `npm test -- --run`

Expected: all runnable Vitest tests pass; record any environment-driven skips separately.

- [ ] **Step 2: Build the production frontend**

Run: `npm run build`

Expected: Vite exits with code 0 and writes `dist/`.

- [ ] **Step 3: Inspect the task diff**

Run: `git diff --check` and `git status --short`.

Expected: no whitespace errors; task edits are limited to the two new utility files and the existing recommendation view/test. Pre-existing admin, auth, password-reset, and favorite test changes remain untouched.

- [ ] **Step 4: Verify the running page with a controlled API response or current data**

On `/recommendation/result`, confirm the representative card is in the third position, has exactly one `비슷한 자산 인기` badge and yellow outline, and the card buttons and responsive grid remain usable. If the current authenticated user has no BigQuery evidence, rely on the component fixture for the positive state and verify the live page's unchanged empty-evidence state.

