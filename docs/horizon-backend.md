# 만기 사다리 계산을 백엔드로 옮겼다

관심 금융상품에 얼마씩 나눠 넣고 그 돈으로 생활비를 몇 개월 댈 수 있는지 —
이 계산이 프론트엔드 `src/utils/finance/horizonTimeline.js` 에 있었다.
`com.jiphyeonjeon.finance.horizon` 패키지로 옮겼다.

부동산 파트가 취득세·중개보수로 먼저 한 작업(`docs/purchase-cost.md`)과 같은 방식이다.

## 왜 옮겼나

### 1. 예금과 채권형 상품의 원리금 계산식이 달라야 하는데, 프론트엔드는 구분을 못 받았다

이게 결정적인 이유다. 옛 코드는 둘을 같은 식으로 굴렸다.

```js
growth = fixed ? 1 + (rate * maturity) / 12 : 1   // 단리
```

| `kind` | 테이블·금리 컬럼 | 실제 의미 | 맞는 식 |
| --- | --- | --- | --- |
| `account` | `financial_product_account.max_interest_rate` | 약정 연이율, 만기일시지급 | `1 + r·m/12` (옛 코드가 맞음) |
| `stock` | `financial_product_stock.return_rate` | **연환산 수익률** (`ddl.sql:649` "3년(연환산) 수익률") | `(1+r)^(m/12)` |

연환산 복리를 단리로 굴리니 단위가 안 맞았다. 만기 36개월·세후 5% 기준
단리 1.15 vs 복리 1.157625 — 사다리 뒤쪽 장기 구간에 몰려 지속 기간을 밀어냈다.

**가르는 기준은 상품 분류가 아니라 금리 컬럼의 성격이다.**
`financial_product_stock` 에는 만기매칭 채권ETF(`BOND_ETF`)와 목표만기 채권펀드
(`BOND_FUND`)가 같이 들어 있는데 — 지금 시드 기준 16건·8건 — **둘 다 `return_rate` 를 쓰므로
같이 복리다.** `category_code` 는 보지 않는다.

**세율은 안 갈린다.** 예금 이자소득세와 국내상장 채권ETF·펀드 배당소득세가 모두 15.4% 라
`Tax.afterTax` 는 손대지 않았다. 갈리는 건 원리금 배수 하나뿐이다.

프론트엔드에서는 고칠 수가 없었다. 매퍼가 두 상품 모두 `TRUE AS fixed` 로 하드코딩해
내려보내서, 화면에는 예금인지 ETF 인지 알 방법이 없었다.

### 2. 같은 배분인데 화면마다 숫자가 달랐다

- **비율** — horizon 은 저장할 때 소수 2자리, 요약 화면은 정수로 반올림했다. 최대 1%p 어긋났다.
- **파킹 버킷** — `AllocationSaveRequest` 는 `favoriteId` 를 요구하는데 파킹은 상품이 아니라
  `favoriteId` 가 없다. 그래서 저장이 안 되고, 요약 화면이 `총액 − Σ배분액` 으로 되살렸다.
  `allocate()` 의 파킹 규칙과 사본이 두 벌이 된 셈이라, 규칙이 어긋나면 금액이 달라진다.
  (취득세 사본이 어긋났던 것과 같은 구조다.)

이제 서버가 파킹 버킷을 포함한 배분 전체와 비율을 한 규칙으로 내려준다.

## 쓰는 법

```js
import { dur, horizonPlan, loadHorizonPlan } from '@/utils/finance/horizonTimeline'

// 화면 진입 시 한 번 await 한다.
await loadHorizonPlan({ monthlyNeed, totalFund })

// 화면에서는 동기로 읽는다.
horizonPlan({ monthlyNeed, totalFund }).timeline.fundedMonths
```

- `horizonTimeline.js` 에는 이제 계산식이 없다. 받아온 결과를 캐시해 두고 동기로 꺼내 준다.
  **금리 정책이 바뀌어도 프론트엔드는 고칠 게 없다.**
- 월 필요금액·총 투자금이 같으면 다시 물어보지 않는다.
- 관심상품을 저장한 뒤처럼 서버 쪽 입력이 바뀌면 `resetHorizonPlans()` 로 비운다.
- 아직 안 받아온 상태는 0·빈 배열이라 렌더링은 안 깨지지만, 금액이 0원으로 잠깐 보인다.
  **`await loadHorizonPlan()` 뒤에 ref 에 넣어야 한다.** 요약 화면은 그린 그대로 PDF 가 된다.
- 실패하면 캐시를 채우지 않고 에러를 올린다 — 화면이 0원을 진짜 금액처럼 보여주면 안 된다.
- `dur()` 은 그대로 남겼다. 개월 수를 "4년 5개월"로 읽는 표시 서식이라 서버가 알 바 아니다.

## API

```
POST /api/finance/horizon
{ "monthlyNeed": 1000000, "totalFund": 50000000 }
```

금액 둘만 보낸다. **어떤 상품에 배분할지는 서버가 로그인한 사용자의 관심상품에서 읽는다.**
상품·금리·만기를 클라이언트에서 받으면 계산만 서버로 옮긴 꼴이고, 남의 `favoriteId` 를
끼워 넣을 구멍도 생긴다. 사용자 데이터를 읽으므로 인증 대상이다(`ServletConfig`).

```json
{
  "totalFund": 50000000, "monthlyNeed": 1000000, "leftover": 0,
  "segments": [
    { "favoriteId": null, "name": "파킹통장·CMA", "kind": "park", "maturityMonths": 0,
      "maturityDate": null, "periodCode": "PARK", "productRiskGrade": null,
      "invest": 6000000, "percent": 12.00, "last": false }
  ],
  "timeline": {
    "fundedMonths": 53, "spanMonths": 53, "totalInterest": 3263509,
    "segs": [
      { "favoriteId": null, "name": "파킹통장·CMA", "kind": "park", "periodCode": "PARK",
        "maturityMonths": 0, "fromMonth": 1, "toMonth": 6, "months": 6,
        "invest": 6000000, "amount": 6000000, "afterTaxRate": 0.00, "last": false }
    ]
  }
}
```

- `segments` 에 **파킹 버킷이 포함된다.** `favoriteId` 가 `null` 이라 저장 대상이 아닌 건 그대로다.
- `percent` 는 소수 2자리 한 규칙. 저장할 때는 이 값을 그대로 되돌려주고,
  **화면에는 정수로 반올림해 보여준다**(`Math.round`) — horizon·요약·PDF 가 같은 값을 같은
  규칙으로 반올림하므로 어긋나지 않는다. 화면에서 `invest ÷ 총액` 을 다시 나누지 않는다.
- `periodCode` 로 색·라벨을 고른다. 개월 수로 구간을 다시 판정하지 않는다.
- `maturityDate` 를 같이 준다. `termMonths` 는 매퍼가 `TIMESTAMPDIFF(MONTH, CURDATE(), …)` 로
  내는 잔존만기라 날짜가 지나면 값이 변한다. 보고서를 나중에 다시 뽑아도 같은 숫자가 나오게
  기준일을 못 박았다.
- `afterTaxRate` 는 **실제로 이자 계산에 쓴 세후 연이율(%)** 이다. 화면에 적힌 금리와
  계산 결과가 어긋나지 않게 쓴 값을 그대로 싣는다.

## 계산 기준이 안 바뀐 것

파킹 버킷, 만기갭 역산, **원 단위 올림**, 마지막 상품 잔액 전액 배정 — 규칙은 한 줄도 안 바꿨다.

올림을 특히 조심할 것. `house/cost` 는 끝전을 버림(floor)으로 통일했지만 **여기는 성격이 다르다.**
역산 투자금을 버리면 만기 수령액이 담당 구간 생활비에 모자라 마지막 달이 빈다.
`HorizonPlannerTest.neverUnderfundsAGap` 이 이걸 잡는다.

## 고친 파일

### 백엔드

| 파일 | 내용 |
| --- | --- |
| `finance/horizon/HorizonPlanner.java` | 배분 + 타임라인 + **상품별 원리금 분기** (신규) |
| `finance/horizon/HorizonPlan.java` | 응답 record (신규) |
| `finance/web/FinanceHorizonController.java` | `POST /api/finance/horizon` (신규) |
| `finance/web/dto/HorizonPlanRequest.java` | 요청 record (신규) |
| `finance/web/dto/FavoriteProductResponse.java` | `maturityDate` 추가, `fixed` 삭제 |
| `mappers/finance/FinancialProductFavoritesMapper.xml` | `maturity_date` 추가, `TRUE AS fixed` 2줄 삭제 |
| `member/config/ServletConfig.java` | 인증 경로에 `/api/finance/horizon` 추가 |
| `finance/horizon/HorizonPlannerTest.java` | 프론트 `horizonTimeline.test.js` 기준값 이관 (신규) |

**DB 는 안 건드렸다.** `fixed` 는 컬럼이 아니라 매퍼 SELECT 절에서만 지웠다. 마이그레이션 없음.

### 프론트엔드

| 파일 | 내용 |
| --- | --- |
| `api/horizonApi.js` | 신규 (12줄) |
| `utils/finance/horizonTimeline.js` | 계산식 전부 삭제 → loader + 캐시 + `dur()` |
| `utils/finance/horizonTimeline.test.js` | 세율 검증 → "언제 서버를 부르고 언제 안 부르는지" 검증 |
| `utils/finance/portfolioAllocation.js` | `periodByCode()` 추가 (`periodOf` 는 다른 화면이 써서 유지) |
| `views/finance/HorizonScenarioView.vue` | `allocate`/`buildTimeline` 호출 → 서버 응답 읽기. 각주 문구 수정 |
| `views/summary/SummaryView.vue` | 파킹 직접 계산 삭제, 실패 시 에러 노출 |
| `views/summary/PdfReport.vue` | `buildTimeline` 호출 삭제 → 서버 간트 구간 그리기 |
| `views/summary/PdfReport.test.js` | 픽스처를 서버 응답 모양으로 |

**화면 레이아웃·스타일은 안 바꿨다.** 숫자를 어디서 가져오는지만 바뀐다.

바뀐 문구는 하나다 — horizon 화면 각주의 "우대금리를 단리로 반영한 계산입니다".
ETF 가 이제 복리라 사실과 달라져서 고쳤다.

## 남은 문제 (이 작업으로 못 고침)

**`return_rate` 의 의미가 카테고리마다 다르다.**

| 카테고리 | 배치 동작 | 값의 뜻 |
| --- | --- | --- |
| `BOND` | 시드값 그대로 재저장 | 손으로 넣은 값 (YTM 으로 보임) |
| `BOND_FUND` | 시세 API 없어 시드값 고정 | 손으로 넣은 값 |
| `BOND_ETF` | `PublicDataApiClient:132` 가 **3년 CAGR 로 덮어씀** | 과거 3년 성적 |

시드의 `KODEX 26-12 금융채 = 3.85` 는 만기 2026-12 금융채 ETF 의 YTM 으로 그럴듯한 값이다.
처음엔 YTM 의도였던 것으로 보이는데 배치가 돌면 과거 CAGR 로 덮인다.
만기까지 들고 갈 상품에 과거 성적을 쓰는 게 맞는지는 **배치 설계 판단**이라 여기서 정하지 않았다.

계산식 `(1+r)^(m/12)` 는 CAGR 이든 YTM 이든 둘 다 연환산 복리라 어느 쪽이어도 맞다.
값의 출처만 별건으로 남는다. YTM 을 담으려면 `financial_product_stock` 에 컬럼이 필요하다
(`yield_rate` 는 종가 이력 테이블에 있고 지금 아무 데서도 안 읽는다).
