<script setup>
import { ref, onMounted, onBeforeUnmount, nextTick } from 'vue';
import { useRouter } from 'vue-router';
import { useRecommendationStore, RISK_OPTIONS } from '@/stores/recommendation';
import { formatKRW } from '@/stores/survey';
import recommendationApi from '@/api/recommendation';
import { PERIOD_OPTIONS } from '@/utils/finance/portfolioAllocation';
import {
  buildSimilarAssetProductDisplay,
  productKey,
} from '@/utils/finance/similarAssetProductDisplay';
import '@/styles/survey-tokens.css';

const router = useRouter();
const rec = useRecommendationStore();

const loading = ref(true);
const error = ref(null);
// [{ code, label, hint, products:[{ kind, category, name, institution,
//    safetyLevel, rate, termMonths, recommendReason, similarAssetSelected }] }]
const periods = ref([]);

const periodLabels = PERIOD_OPTIONS.map((o) => o.label).join(' · ');

// 스크롤 스파이: 상단 구간 버튼 ↔ 현재 보이는 구간 동기화
const activeCode = ref(PERIOD_OPTIONS[0].code);
const sectionEls = {};
function setSectionRef(code, el) {
  if (el) sectionEls[code] = el;
}
function scrollTo(code) {
  activeCode.value = code; // 클릭 즉시 활성화 표시
  const el = sectionEls[code];
  if (el) {
    const y = el.getBoundingClientRect().top + window.scrollY - 110;
    window.scrollTo({ top: y, behavior: 'smooth' });
  }
}

// sticky nav 아래 기준선(px)을 지나친 마지막 구간을 활성으로 판단
function updateActive() {
  const list = periods.value;
  if (!list.length) return;

  // 스크롤이 최상단 영역이면 무조건 첫 번째 구간(1~12개월) 활성화
  if (window.scrollY < 180) {
    activeCode.value = list[0].code;
    return;
  }

  // 페이지 최하단이면 마지막 구간 강제 활성
  const atBottom =
    window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 50;
  if (atBottom) {
    activeCode.value = list[list.length - 1].code;
    return;
  }

  let current = list[0].code;
  for (const p of list) {
    const el = sectionEls[p.code];
    if (el && el.getBoundingClientRect().top <= 160) {
      current = p.code;
    }
  }
  activeCode.value = current;
}

onMounted(async () => {
  window.addEventListener('scroll', updateActive, { passive: true });
  window.addEventListener('resize', updateActive, { passive: true });

  // 새로고침이면 스토어가 비어 있다. 조건을 먼저 되살려야 0원으로 조회하지 않는다.
  try {
    await rec.restoreLatest();
  } catch {
    // 못 살리면 아래 조회가 0원 기준으로 나가고 화면에도 0원이 그대로 보인다.
  }

  try {
    const res = await recommendationApi.submit({
      surveyId: null,
      // 서버는 fundingAmount - immediateExpense를 투자금액으로 저장한다.
      // 추가로 굴릴 돈을 빼고 보내면 저장값이 화면에 찍힌 투자금액과 어긋난다.
      fundingAmount: rec.fundingAmount + rec.additionalDeposit,
      immediateExpense: rec.immediateExpense,
      monthlyNeed: rec.monthlyNeed,
      safetyLevel: rec.riskLevel,
    });
    const PERIOD_ORDER = PERIOD_OPTIONS.map((o) => o.code);
    const rawPeriods = res.periods ?? [];
    rawPeriods.sort((a, b) => {
      const idxA = PERIOD_ORDER.indexOf(a.code);
      const idxB = PERIOD_ORDER.indexOf(b.code);
      return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
    });
    periods.value = rawPeriods.map((period) => {
      const display = buildSimilarAssetProductDisplay(period.products);
      return {
        ...period,
        displayProducts: display.products,
        similarAssetPopularProductKey: display.featuredProductKey,
      };
    });
    
    // 추천 상품들의 상세 필드를 스토어 캐시에 선제적으로 보관하여 상세페이지 이동 시 API 호출 차단 (성능 극대화)
    if (periods.value) {
      for (const period of periods.value) {
        if (period.products) {
          for (const p of period.products) {
            rec.setCachedDetail(p.kind, p.productType, p);
          }
        }
      }
    }

    // 선택 불가 기간(상품 0개 또는 모든 상품이 🔒 락인 기간) 감지 → 스토어에 저장
    const unselectablePeriodCodes = rawPeriods
      .filter(
        (p) =>
          !p.products ||
          p.products.length === 0 ||
          p.products.every((prod) => !rec.productActive(prod.termMonths))
      )
      .map((p) => p.code);
    rec.setEmptyPeriods(unselectablePeriodCodes);

    // 찜은 "다음"을 눌러야 서버에 저장된다. 그 전에 새로고침하면 스토어가 비어
    // 하트가 전부 풀린다. 저장돼 있던 것이 있으면 방금 받은 목록에서 되찾는다.
    await rec.restoreFavorites(periods.value);

    activeCode.value = periods.value[0]?.code ?? PERIOD_OPTIONS[0].code;

    await nextTick();
    updateActive();
  } catch (e) {
    error.value = '추천을 불러오지 못했어요. 잠시 후 다시 시도해주세요.';
  } finally {
    loading.value = false;
  }
});
onBeforeUnmount(() => {
  window.removeEventListener('scroll', updateActive);
  window.removeEventListener('resize', updateActive);
});

const CATEGORY_LABEL = {
  DEPOSIT: '예금', CMA: 'CMA',
  BOND_ETF: '만기 채권ETF', BOND: '채권', BOND_FUND: '펀드',
};
function categoryLabel(cat) {
  return CATEGORY_LABEL[cat] ?? cat;
}
function riskBadge(code) {
  return RISK_OPTIONS.find((o) => o.code === code)?.label ?? code;
}
function riskTone(code) {
  return RISK_OPTIONS.find((o) => o.code === code)?.tone ?? 'safe';
}
function logoText(name) {
  return (name || '').replace(/\s/g, '').slice(0, 2);
}
function rateText(p) {
  return p.rate == null ? '-' : Number(p.rate).toFixed(2);
}
// 세후 금리는 서버가 계산해 내려준다(이자소득세율이 서버 한 곳에만 있게).
function afterTaxRateText(p) {
  return p.afterTaxRate == null ? '-' : Number(p.afterTaxRate).toFixed(2);
}
function maturityText(p) {
  const t = p.termMonths ?? 0;
  const y = Math.floor(t / 12);
  const m = t % 12;
  const dur = [y ? `${y}년` : '', m ? `${m}개월` : ''].filter(Boolean).join(' ') || `${t}개월`;
  return p.kind === 'stock' ? `만기 약 ${dur} 뒤` : `${dur} 뒤 만기`;
}

function highlightCompareText(text) {
  if (!text) return '';
  // 쓸데없는 개행 문자(\r\n, \r, \n)를 공백으로 전부 치환하여 한 줄로 펴줍니다.
  const cleaned = text.replace(/\r\n|\r|\n/g, ' ');

  // 1) 대괄호 [...] 패턴을 찾아 인라인 강조 칩 스타일로 변환
  let res = cleaned.replace(/\[([^\]]+)\]/g, (match, p1) => {
    const isPlus = p1.includes('+');
    const isMinus = p1.includes('-');
    const colorClass = isPlus ? 'highlight-plus' : (isMinus ? 'highlight-minus' : 'highlight-default');
    return `<span class="badge-inline ${colorClass}">${p1}</span>`;
  });

  // 2) 대괄호 없는 "금리 우위 +X.XX%p" 패턴도 초록색 굵은 강조 뱃지로 자동 변환 (중복 처리 방지)
  if (!res.includes('highlight-plus')) {
    res = res.replace(/(금리\s*우위\s*\+[0-9.]+%p?)/gi, (match) => {
      return `<span class="badge-inline highlight-plus">${match}</span>`;
    });
  }

  return res;
}



const showEmptyModal = ref(false);

async function goFavorites() {
  if (!rec.isAllSelected) {
    showEmptyModal.value = true;
    return;
  }
  try {
    const payload = {
      surveyId: null,
      favorites: Object.entries(rec.favorites)
        .filter(([, v]) => Boolean(v))
        .map(([periodCode, v]) => ({
          periodCode,
          productType: v.productType,
          termMonths: v.termMonths,
        })),
    };
    await recommendationApi.logFavorites(payload);
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn('Favorites save failed', e);
  }
  router.push('/finance/horizon');
}

function goCondition() {
  router.push('/recommendation');
}

// 상세정보 페이지로 이동
function showProductDetail(product) {
  router.push({
    name: 'product-detail',
    params: { productType: product.productType },
    query: { kind: product.kind },
  });
}
</script>

<template>
  <div class="result-page">
    <div class="result-shell">
      <!-- 헤더 -->
      <header v-if="!loading" class="r-head">
        <div class="r-head-left">
          <div class="r-title-row">
            <button type="button" class="top-back-btn" @click="goCondition">← 이전</button>
            <h1 class="r-title">기간별 추천 금융상품</h1>
          </div>
          <p class="r-sub">
            투자 금액 <b>{{ formatKRW(rec.investAmount) }}</b>을 언제 쓸 돈인지에 따라
            <b>{{ periodLabels }}</b> {{ PERIOD_OPTIONS.length }}개 구간으로 나눠 담았어요.
            상품이 있는 구간마다 마음에 드는 상품을 1개씩(총 {{ rec.selectablePeriodCount }}개) 모두 선택해 주세요.
          </p>
          <p class="r-note">
            선택하신 위험도 <b>{{ riskBadge(rec.riskLevel) }}</b> 위주로 추천하고, 해당 기간에
            맞는 상품이 없으면 <b>가까운 등급으로 채워</b> 드려요. 만기가 있는 상품만 보여드립니다.
          </p>
        </div>
        <div class="r-stats">
          <div class="stat">
            <span class="stat-label">투자 금액</span>
            <strong class="stat-value invest">{{ formatKRW(rec.investAmount) }}</strong>
          </div>
          <div class="stat">
            <span class="stat-label">남길 현금</span>
            <strong class="stat-value">{{ formatKRW(rec.remainingCash) }}</strong>
          </div>
          <div class="stat">
            <span class="stat-label">매달 쓸 돈</span>
            <strong class="stat-value">{{ formatKRW(rec.monthlyNeed) }}</strong>
          </div>
        </div>
      </header>

      <div v-if="loading" class="rec-loader" role="status" aria-live="polite">
        <div class="loader-ring">
          <span class="ring-spin" aria-hidden="true"></span>
          <svg class="ring-glass" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </div>
        <p class="loader-msg">딱 맞는 금융상품을 찾고 있어요</p>
        <p class="loader-sub">잠시만 기다려 주세요</p>
      </div>
      <p v-else-if="error" class="state-msg error">{{ error }}</p>

      <!-- 구간 이동 버튼 (스크롤 스파이) + 담기 카운터 -->
      <nav v-if="!loading && !error" class="period-nav" aria-label="기간 구간 이동">
        <div class="pnav-buttons">
          <button
            v-for="period in periods"
            :key="period.code"
            type="button"
            class="pnav-btn"
            :class="{
              on: activeCode === period.code,
              disabled: !period.products || period.products.length === 0,
            }"
            :disabled="!period.products || period.products.length === 0"
            @click="period.products && period.products.length > 0 && scrollTo(period.code)"
          >
            {{ period.label }} {{ (!period.products || period.products.length === 0) ? '(없음)' : '' }}
          </button>
        </div>
        <div class="pnav-counter">담기 {{ rec.favoriteCount }}/{{ rec.selectablePeriodCount }}</div>
      </nav>

      <!-- 빈 상태 (4개 미만 찜) -->
      <p v-if="!loading && !error && !rec.isAllSelected" class="empty-hint">
        {{ rec.selectablePeriodCount }}개 기간 구간에서 각각 1개씩, 총 {{ rec.selectablePeriodCount }}개 상품을 담아보세요 (현재 {{ rec.favoriteCount }}/{{ rec.selectablePeriodCount }})
      </p>

      <!-- 기간 구간별 4줄 -->
      <section
        v-for="period in periods"
        v-show="!loading && !error"
        :key="period.code"
        :ref="(el) => setSectionRef(period.code, el)"
        :data-code="period.code"
        class="period-block"
      >
        <div class="period-head">
          <div class="period-title-wrap">
            <h2 class="period-title">{{ period.label }}</h2>
            <span class="period-hint">{{ period.hint }}</span>
          </div>
        </div>

        <!-- 고른 위험도 상품이 이 구간에 없어 더 안전한 등급으로 채운 경우 -->
        <p v-if="period.fallback && period.products?.length" class="period-fallback">
          이 구간에는 <b>{{ riskBadge(rec.riskLevel) }}</b> 상품이 없어
          <b>더 안전한 등급</b>으로 채웠어요. 위험도를 바꿔도 이 구간은 같은 상품이 보일 수 있습니다.
        </p>

        <!-- 해당 구간에 추천 상품이 없을 때 비활성화 안내 박스 -->
        <div v-if="!period.products || period.products.length === 0" class="empty-period-box">
          <span class="empty-icon">📂</span>
          <p>선택하신 위험도 조건에 해당하는 <strong>{{ period.label }}</strong> 만기 상품이 없습니다.</p>
        </div>

        <div v-else class="card-grid">
          <article
            v-for="p in period.displayProducts"
            :key="productKey(p)"
            class="p-card"
            :class="{
              'is-similar-asset-popular':
                period.similarAssetPopularProductKey === productKey(p),
              'is-locked': !rec.productActive(p.termMonths),
              'is-selected': rec.isFavorited(period.code, p.productType),
            }"
          >
            <div class="p-badges">
              <span class="badge badge-risk" :class="'tone-' + riskTone(p.safetyLevel)">
                {{ riskBadge(p.safetyLevel) }}
              </span>
              <span class="badge">{{ categoryLabel(p.category) }}</span>
              <span
                v-if="period.similarAssetPopularProductKey === productKey(p)"
                class="badge badge-popular"
              >유사 고객 맞춤 추천</span>
            </div>


            <div class="p-head">
              <span class="p-logo">{{ logoText(p.institution) }}</span>
              <div>
                <span class="p-inst">{{ p.institution }}</span>
                <strong class="p-name">{{ p.name }}</strong>
              </div>
            </div>
            <div class="p-rate">
              금리 연 <b>{{ rateText(p) }}%</b>
              <span class="after-tax-rate">(세후 {{ afterTaxRateText(p) }}%)</span>
            </div>
            <div class="p-maturity">
              예치기간 {{ p.termMonths }}개월 · {{ maturityText(p) }}
            </div>
            <p class="p-reason-wrap">
              <span class="p-reason-icon">💬</span>
              <span class="p-reason-text" v-html="highlightCompareText(p.comparisonNote || p.recommendReason)"></span>
            </p>



            <p v-if="!rec.productActive(p.termMonths)" class="p-locked-note">
              🔒 예치기간 {{ p.termMonths }}개월이 매달 쓸 돈으로 버틸 수 있는 기간보다 길어 담을 수 없어요
            </p>
            <div class="p-actions">
              <button class="p-info-btn" type="button" @click="showProductDetail(p)">상품 정보 보기</button>
              <button
                class="p-heart"
                type="button"
                :class="{ on: rec.isFavorited(period.code, p.productType) }"
                :disabled="!rec.productActive(p.termMonths)"
                :aria-pressed="rec.isFavorited(period.code, p.productType)"
                :aria-label="rec.productActive(p.termMonths) ? '관심 등록' : '예치기간이 길어 담을 수 없어요'"
                @click="rec.toggleFavorite(period.code, p)"
              >{{ rec.isFavorited(period.code, p.productType) ? '♥' : '♡' }}</button>
            </div>
          </article>
        </div>
      </section>

      <div v-if="!loading && !error" class="next-row">
        <button class="secondary-btn cta-prev" type="button" @click="goCondition">
          ← 이전 (조건 수정)
        </button>
        <button class="primary-btn cta" type="button" @click="goFavorites">
          담은 상품으로 비율 정하기 →
        </button>
      </div>
    </div>

    <footer class="rec-footer">
      <div class="footer-inner">
        <div class="footer-col">
          <h4>투자 및 예금 관련 안내</h4>
          <ul>
            <li>이 서비스에서 제공하는 정보는 참고용이며, 투자의 최종 결정과 그 결과에 대한 책임은 이용자 본인에게 있습니다.</li>
            <li>금융상품 가입 전 반드시 상품설명서와 약관을 확인하시기 바랍니다.</li>
          </ul>
        </div>
        <div class="footer-col">
          <h4>원금손실 가능성 / 예금자보호 안내</h4>
          <ul>
            <li>예금자보호가 되지 않는 상품(채권 ETF 등)은 원금 손실이 발생할 수 있습니다.</li>
            <li>예금자보호 대상 상품은 「예금자보호법」에 따라 1인당 최고 5천만원까지 보호됩니다.</li>
          </ul>
        </div>
      </div>
    </footer>

    <!-- 구간별 1개씩 4개 선택 강제 모달 -->
    <div v-if="showEmptyModal" class="modal-backdrop" @click.self="showEmptyModal = false">
      <div class="remove-modal">
        <button class="modal-close" type="button" @click="showEmptyModal = false">✕</button>
        <div class="modal-heart">♡</div>
        <h2>상품이 있는 기간 구간에서 각각 1개씩 담아주세요</h2>
        <p>상품이 없는 기간은 자동으로 건너뜁니다. 나머지 기간에서 마음에 드는 상품의 하트(♡)를 클릭하여 총 {{ rec.selectablePeriodCount }}개를 모두 담아주세요. (현재 {{ rec.favoriteCount }}/{{ rec.selectablePeriodCount }}개 담김)</p>
        <div class="modal-actions">
          <button class="confirm-removal" type="button" @click="showEmptyModal = false">확인</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 찜 0개 안내 모달 스타일 (매물 모달 디자인 통일) */
.modal-backdrop { position: fixed; z-index: 999; inset: 0; display: grid; place-items: center; padding: 24px; background: rgba(28, 27, 24, .53); }
.remove-modal { position: relative; width: min(100%, 500px); padding: 48px 36px 36px; border-radius: 24px; background: #fff; box-shadow: 0 20px 55px rgba(0,0,0,.28); text-align: center; }
.modal-close { position: absolute; top: 21px; right: 21px; display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; background: transparent; color: #8c887f; border: 0; cursor: pointer; font-size: 18px; }
.modal-close:hover { background: #f5f3ef; color: #333; }
.modal-heart { width: 88px; height: 88px; display: grid; place-items: center; margin: 0 auto 24px; border-radius: 50%; background: #fff6cf; color: #ffba00; font-size: 40px; font-weight: bold; }
.remove-modal h2 { margin: 0; color: #2f2d29; font-size: 22px; line-height: 1.3; font-weight: 800; }
.remove-modal p { margin: 16px 0 32px; color: #5e6674; font-size: 15px; line-height: 1.5; }
.modal-actions { display: flex; justify-content: center; }
.confirm-removal { width: 100%; max-width: 220px; min-height: 50px; border-radius: 12px; font-size: 16px; font-weight: 800; background: #ffcc00; color: #4c483e; border: 0; cursor: pointer; box-shadow: 0 6px 12px rgba(58,44,17,.18); transition: background 0.15s; }
.confirm-removal:hover { background: #ffbb08; }

.result-page {
  font-family: "Pretendard", "Noto Sans KR", -apple-system, sans-serif;
  color: var(--text-dark);
}
.result-shell {
  max-width: 980px;
  margin: 0 auto;
  padding: 28px 20px 40px;
}

/* 헤더 */
.r-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 24px;
  margin-bottom: 28px;
}
.r-title { font-weight: 800; font-size: 24px; margin: 0 0 8px; }
.r-sub { color: var(--text-muted); font-size: 14px; margin: 0 0 8px; max-width: 560px; line-height: 1.6; }
.r-sub b { color: var(--text-dark); }
.r-note { font-size: 12.5px; color: var(--text-muted); margin: 0; }
.r-note b { color: var(--text-dark); }
.r-stats {
  display: flex;
  gap: 32px;
  border-left: 3px solid var(--kb-yellow);
  padding: 4px 0 4px 24px;
  white-space: nowrap;
}
.stat-label { display: block; font-size: 12px; color: var(--text-muted); margin-bottom: 8px; }
.stat-value { font-size: 22px; }
.stat-value.invest { color: var(--kb-yellow-deep); }

.state-msg { text-align: center; color: var(--text-muted); padding: 48px 0; }
.state-msg.error { color: #9b3b3b; }

/* 추천 로딩: 돋보기를 감싸는 도넛 링 스피너 */
.rec-loader {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 16px; min-height: 60vh; text-align: center;
}
.loader-ring { position: relative; width: 92px; height: 92px; }
.ring-spin {
  position: absolute; inset: 0; border-radius: 50%;
  border: 4px solid #ececec; border-top-color: #111;
  animation: ring-rotate 0.9s linear infinite;
}
.ring-glass {
  position: absolute; top: 50%; left: 50%; width: 34px; height: 34px;
  transform: translate(-50%, -50%); color: #111;
}
.loader-msg { margin: 0; font-size: 18px; font-weight: 800; color: #111; }
.loader-sub { margin: 0; font-size: 13px; color: #8a8a8a; }
@keyframes ring-rotate { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) {
  .ring-spin { animation-duration: 2.4s; }
}

/* 빈 상태 안내 (첫 찜 전) */
.empty-hint {
  font-size: 13px;
  color: var(--text-muted);
  text-align: center;
  margin: 0 0 12px;
  padding: 12px;
  background: #f9f7f3;
  border-radius: 8px;
  animation: fadeIn 0.3s ease-in;
}
@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

/* 구간 이동 버튼 (sticky) */
.period-nav {
  position: sticky;
  top: 0;
  z-index: 30;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 12px 0;
  margin-bottom: 6px;
  background: #fff;
  border-bottom: 1px solid var(--card-border);
  box-shadow: 0 6px 12px -8px rgba(0, 0, 0, 0.18);
}
.pnav-buttons {
  display: flex;
  gap: 8px;
}
.pnav-btn {
  padding: 9px 22px;
  border-radius: 999px;
  border: 1.5px solid var(--card-border);
  background: #fff;
  font-weight: 700;
  font-size: 14px;
  color: var(--text-muted);
  cursor: pointer;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
}
.pnav-btn.on {
  background: var(--text-dark);
  border-color: var(--text-dark);
  color: #fff;
}
.pnav-btn.disabled {
  opacity: 0.45;
  cursor: not-allowed;
  background: #f3f4f6;
  border-color: #e5e7eb;
  color: #9ca3af;
}
.pnav-counter {
  flex: none;
  font-size: 13px;
  font-weight: 700;
  color: var(--text-muted);
  white-space: nowrap;
}

/* 추천 상품 없을 때 안내 박스 */
.empty-period-box {
  padding: 36px 20px;
  background: #faf9f6;
  border: 1.5px dashed #e2ded6;
  border-radius: 14px;
  text-align: center;
  color: #8c867a;
  margin-top: 8px;
}
.empty-period-box .empty-icon {
  font-size: 24px;
  display: block;
  margin-bottom: 6px;
}
.empty-period-box p {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
}

/* 기간 구간 */
.period-block { margin-bottom: 30px; scroll-margin-top: 74px; }
.period-head { margin-bottom: 14px; }
.period-title-wrap { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; }
.period-title {
  font-weight: 800;
  font-size: 20px;
  margin: 0;
  padding-left: 12px;
  border-left: 5px solid var(--kb-yellow);
  line-height: 1.15;
}
.period-hint { font-size: 13px; color: var(--text-muted); }
.period-fallback {
  margin: 8px 0 0;
  padding: 9px 13px;
  background: #fff6e6;
  border-left: 4px solid #b5760a;
  border-radius: 8px;
  font-size: 12.5px;
  color: #8a5a08;
}
.period-fallback b { color: #6f480a; }

/* 카드 그리드 */
.card-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}
.p-card {
  border: 1px solid var(--card-border);
  border-radius: 16px;
  background: #fff;
  padding: 18px 18px 16px;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
}
.p-card.is-similar-asset-popular { border-color: var(--kb-yellow); box-shadow: 0 8px 22px rgba(227, 165, 0, 0.14); }
.p-badges { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
.badge {
  font-size: 11.5px;
  font-weight: 700;
  padding: 4px 9px;
  border-radius: 6px;
  background: #f3f1ec;
  color: var(--text-muted);
}
.badge-risk.tone-safe { background: #e6f4ea; color: #2d7a44; }
.badge-risk.tone-caution { background: #fff4e0; color: #b5760a; }
.badge-risk.tone-warn { background: #fdecea; color: #c0442e; }
.badge-popular { background: var(--kb-yellow-deep); color: #fff; }

.p-head { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; }

.p-logo {
  width: 40px; height: 40px; flex: none;
  border-radius: 10px;
  background: #3f3a34; color: #fff;
  display: flex; align-items: center; justify-content: center;
  font-size: 13px; font-weight: 800;
}
.p-inst { display: block; font-size: 11.5px; color: var(--text-muted); }
.p-name { font-size: 15.5px; font-weight: 800; }
.p-rate b { font-size: 26px; color: #1c1b18; }
.after-tax-rate { font-size: 14px; color: #78746d; font-weight: 500; margin-left: 6px; }
.p-maturity { font-size: 12.5px; color: var(--text-muted); margin-top: 6px; padding-bottom: 12px; border-bottom: 1px solid var(--card-border); }
.p-reason-wrap {
  margin: 12px 0 14px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--text-muted);
  flex: 1;
}
.p-reason-icon {
  font-size: 14px;
  margin-right: 6px;
  display: inline-block;
  vertical-align: middle;
}

.badge-inline {
  display: inline-flex;
  align-items: center;
  font-size: 10.5px;
  font-weight: 800;
  padding: 2.5px 7px;
  border-radius: 5px;
  vertical-align: middle;
  margin-right: 6px;
}
.highlight-plus {
  background: #e6f4ea;
  color: #137333;
  border: 1px solid #ceead6;
}
.highlight-minus {
  background: #fce8e6;
  color: #c5221f;
  border: 1px solid #fad2cf;
}
.highlight-default {
  background: #e8f0fe;
  color: #1a73e8;
  border: 1px solid #d2e3fc;
}
.p-reason-text {
  display: inline;
  vertical-align: middle;
}


.p-actions { display: flex; gap: 8px; align-items: center; }
.p-info-btn {
  flex: 1;
  padding: 11px;
  border: 1.5px solid var(--card-border);
  border-radius: 10px;
  background: #fff;
  font-weight: 700;
  font-size: 13.5px;
  cursor: pointer;
}
.p-heart {
  width: 42px; height: 42px; flex: none;
  border: 1.5px solid var(--card-border);
  border-radius: 10px;
  background: #fff;
  font-size: 17px;
  cursor: pointer;
}
.p-heart:disabled { opacity: .35; cursor: not-allowed; }
.p-heart.on { color: #e0483a; border-color: #e0483a; background: #fdecea; }
.p-card.is-selected { border-color: #e0483a; box-shadow: 0 8px 22px rgba(224, 72, 58, 0.16); }
.p-card.is-locked { border-color: #e7cfc9; background: #fdf8f7; }
.p-locked-note { margin: 0 0 12px; font-size: 12px; font-weight: 700; color: #c0442e; line-height: 1.45; }

.r-title-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}
.top-back-btn {
  background: #fff;
  border: 1.5px solid var(--card-border, #d9d4cc);
  border-radius: 8px;
  color: var(--text-muted, #777267);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  padding: 6px 12px;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  transition: background 0.15s, color 0.15s;
}
.top-back-btn:hover {
  background: #f7f5f0;
  color: var(--text-dark, #2f2d29);
}

.next-row { display: flex; justify-content: space-between; align-items: stretch; gap: 24px; margin-top: 20px; padding: 0 12px; }
.cta-prev {
  flex: 1;
  max-width: 300px;
  padding: 15px 24px;
  border-radius: 12px;
  background: #ffffff;
  border: 1.5px solid var(--card-border, #d9d4cc);
  color: #444;
  font-size: 15.5px;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.15s;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.cta-prev:hover {
  background: #f7f5f0;
  color: #111;
}
.cta { flex: 1; max-width: 300px; margin: 0; padding: 15px 24px; }

/* 푸터 */
.rec-footer { background: #46413a; color: #cdc7bc; margin-top: 36px; }
.footer-inner {
  max-width: 1140px; margin: 0 auto; padding: 30px 32px 36px;
  display: grid; grid-template-columns: 1fr 1fr; gap: 40px;
}
.footer-col h4 { color: #fff; font-size: 14px; font-weight: 700; margin: 0 0 8px; }
.footer-col ul { margin: 0; padding-left: 16px; }
.footer-col li { font-size: 12.5px; line-height: 1.7; color: #b7b1a6; }

@media (max-width: 760px) {
  .r-head { flex-direction: column; }
  .r-stats { border-left: none; padding-left: 0; }
  .card-grid { grid-template-columns: 1fr; }
  .footer-inner { grid-template-columns: 1fr; gap: 18px; }
  .cta { width: 100%; }
}
</style>
