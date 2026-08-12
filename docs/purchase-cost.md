# 취득세·중개보수를 백엔드로 옮겼다

새 집을 살 때 드는 세금·수수료 계산식이 프론트엔드에 **두 벌** 있었다.

- `src/utils/house/purchaseCost.js` — 관심매물 비교 화면, 최종 요약이 쓴다
- `src/components/house/PurchaseCostPanel.vue` — 추천 목록 비용 패널이 자기 사본을 들고 있었다

세율이 바뀌면 두 곳을 다 고쳐야 하고, 한쪽만 고치면 같은 매물인데 화면마다 금액이 달라진다.
실제로 두 사본은 이미 중개보수 끝전 처리가 어긋나 있었다.

계산은 백엔드 `com.jiphyeonjeon.house.cost` 패키지로 옮겼다.
(API 명세: 백엔드 `docs/purchase-cost.md`)

## 쓰는 법

```js
import { loadPurchaseSummaries, purchaseSummary } from '@/utils/house/purchaseCost'

// 매물을 불러온 뒤 한 번 await 한다. 여러 건이어도 요청은 한 번이다.
await loadPurchaseSummaries(homes)

// 화면에서는 동기로 읽는다.
purchaseSummary(home).totalPurchaseAmount
```

- `purchaseCost.js` 에는 이제 계산식이 없다. 받아온 결과를 캐시해 두고 동기로 꺼내 주기만 한다.
  **세율이 바뀌어도 프론트엔드는 고칠 게 없다.**
- 가격·전용면적·실수령액이 같으면 다시 물어보지 않는다.
- 아직 안 받아온 매물은 0으로 채운 값이 나온다. 렌더링은 안 깨지지만 금액이 0원으로 잠깐
  보이므로, 화면에서는 `await loadPurchaseSummaries()` **뒤에** 매물을 ref 에 넣는 게 좋다.

### 응답 필드 이름이 조금 바뀌었다

| 예전 | 지금 |
| --- | --- |
| `brokerage.brokerageFee` | `brokerage.baseFee` |
| `brokerage.brokerageFee + brokerage.vat` | `brokerage.total` |
| `brokerage.limit` | `brokerage.cap` |
| (없었음) | `purchaseCost.acquisitionRate`, `*.steps` (계산 근거 문자열) |

나머지(`buyPrice`, `purchaseCost.totalTax`, `totalPurchaseAmount`, `remainingAfterPurchase`)는 그대로다.

---

## 남의 파일을 건드린 곳

> 계산을 서버로 옮기면 부르는 쪽은 손댈 수밖에 없다. 어떤 파일을 왜 고쳤는지 남긴다.
> **화면에 보이는 금액·문구·레이아웃은 하나도 안 바꿨다.** 숫자를 어디서 가져오는지만 바뀐다.

### `src/utils/house/purchaseCost.js` (Dongwook Kim)

계산식을 들고 있던 파일이라 이번 작업의 대상 그 자체다.
계산식을 빼고 서버 호출 + 캐시로 바꿨다. `purchaseSummary(home)` 이라는 함수 이름과
동기 호출 방식은 그대로 둬서, 부르는 쪽 코드가 거의 안 바뀌게 했다.
테스트(`purchaseCost.test.js`)는 세율 검증 → "언제 서버를 부르고 언제 안 부르는지" 검증으로 바꿨다.
세율 검증은 백엔드 `PurchaseCostCalculatorTest` 로 같은 기준값 그대로 옮겨 두었다.

### `src/views/favorite/MainView.vue` (jkj0816 외)

**2줄**: import 에 `loadPurchaseSummaries` 추가, `loadFavorites()` 에서 목록을 받은 뒤
`await loadPurchaseSummaries(favorites)` 를 부르고 나서 `homes.value` 에 넣는다.
비교표가 다 그려진 뒤에 총 지출·남는 돈만 0원에서 바뀌는 걸 막으려고 넣은 뒤에 대입한다.
`totalPurchasePrice()`, `remainingAfterPurchase()` 는 손대지 않았다.

### `src/views/summary/SummaryView.vue` (Dongwook Kim)

**3줄**: import 추가, `loadSelectedHome()` 에서 `selectedHome` 에 넣기 전에 `await`,
그리고 `buy.brokerage.brokerageFee + buy.brokerage.vat` → `buy.brokerage.total`
(위 표의 필드 이름 변경 때문이다. 값은 같다).
이 화면은 그린 그대로 PDF가 되므로 금액이 다 찬 뒤에 매물을 넣어야 한다.

### `src/components/house/PurchaseCostPanel.vue` (ryeon-xx, jkj0816 외)

계산식 **사본이 통째로 들어 있던 파일**이라 가장 많이 바뀌었다.
`getNormalHousingAcquisitionRate` / `calculateRuralTax` / `calculateEducationTax` /
`calculatePurchaseCost` / `calculateBrokerageFee` 5개 함수(약 80줄)를 지우고,
`purchaseSummary()` 를 읽는 computed 로 대체했다.

- 이 패널은 추천 목록에서 `priceNum`(만원)만 받고 전용면적은 안 받는다.
  그래서 `houseSize: null` 로 보낸다 — 서버는 면적을 모르면 국민주택으로 보고
  농어촌특별세를 매기지 않는데, **이건 기존 동작과 같다**
  (예전에도 `calculatePurchaseCost(buyPrice)` 로 면적 없이 불렀다).
- 선택한 매물이 바뀌면 `watch` 가 다시 불러온다.
- `remainingManwon`(남는 돈)은 예전처럼 화면에서 빼는 방식을 유지했다.
  서버 `remainingAfterPurchase` 는 음수를 0으로 자르는데, 이 패널은 목표 대비 "부족"을
  보여줘야 해서 음수가 필요하다.
- 템플릿과 스타일은 한 글자도 안 바꿨다.