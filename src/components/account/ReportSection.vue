<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { downloadReportPdf } from '@/api/reportApi'
import { Download, Info } from '@lucide/vue'

const router = useRouter()
const downloading = ref(false)
const error = ref('')

/**
 * 보관함이라기보다 "지금 받기"다.
 * 서버에 지난 보고서를 쌓아 두는 곳이 없어서, 누를 때마다 최신 자료로 새로 만들어 준다.
 */
async function download() {
  if (downloading.value) return
  downloading.value = true
  error.value = ''
  try {
    await downloadReportPdf('작은둥지_금융상품_추천보고서.pdf')
  } catch (e) {
    error.value = e.response?.status === 404
      ? '아직 만들 수 있는 보고서가 없어요. 설문과 금융상품 선택을 먼저 마쳐주세요.'
      : '보고서를 받지 못했어요. 잠시 후 다시 시도해주세요.'
  } finally {
    downloading.value = false
  }
}
</script>

<template>
  <section class="panel">
    <h2 class="panel-title">내 보고서함</h2>
    <p class="panel-sub">지금까지 고르신 내용을 모아 보고서로 만들어 드려요.</p>

    <p class="notice">
      <Info :size="19" class="notice-icon" aria-hidden="true" />
      <span>
        <b>보고서는 누르실 때마다 최신 내용으로 새로 만들어져요.</b><br />
        받으신 파일은 따로 저장해 두셔야 해요.
      </span>
    </p>

    <div class="report-row">
      <span class="pdf-mark" aria-hidden="true">PDF</span>
      <span class="report-body">
        <span class="report-title">금융상품 추천 보고서</span>
        <span class="report-desc">설문 조건 · 고르신 매물 · 담아둔 금융상품을 한 부로</span>
      </span>
      <span class="tag">금융상품</span>
      <button type="button" class="line-btn" :disabled="downloading" @click="download">
        <Download :size="16" aria-hidden="true" />{{ downloading ? '만드는 중…' : '내려받기' }}
      </button>
    </div>

    <p v-if="error" class="msg danger" aria-live="polite">{{ error }}</p>

    <p class="muted foot">
      보고서를 화면으로 먼저 보시려면
      <button type="button" class="text-btn inline" @click="router.push('/summary')">
        요약 보기 →
      </button>
    </p>
  </section>
</template>

<style scoped>
.panel-sub {
  margin: -6px 0 20px;
  font-size: 17px;
  color: #77736b;
  word-break: keep-all;
}

.notice-icon {
  flex-shrink: 0;
  margin-top: 2px;
}

.notice {
  display: flex;
  gap: 10px;
  padding: 18px 20px;
  margin: 0 0 22px;
  border-radius: 9px;
  background: #fff4cc;
  font-size: 16px;
  line-height: 1.6;
  color: #6b5a1e;
  word-break: keep-all;
}

.report-row {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px 4px;
  border-top: 1px solid #e9e6df;
  border-bottom: 1px solid #e9e6df;
}

.report-row .line-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.pdf-mark {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  flex-shrink: 0;
  border-radius: 8px;
  background: #eaf3ea;
  color: #3f7a4a;
  font-size: 13px;
  font-weight: 700;
}

.report-body {
  display: grid;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.report-title {
  font-size: 18px;
  font-weight: 700;
  color: #545045;
}

.report-desc {
  font-size: 15px;
  color: #918b80;
  word-break: keep-all;
}

.tag {
  flex-shrink: 0;
  padding: 6px 12px;
  border-radius: 8px;
  background: #eef1e8;
  color: #5c6b45;
  font-size: 14px;
  font-weight: 600;
}

.foot {
  margin-top: 22px;
  font-size: 16px;
}

.text-btn.inline {
  padding: 0;
  font-size: 16px;
}

@media (max-width: 620px) {
  .report-row {
    flex-wrap: wrap;
  }

  .report-row .line-btn {
    width: 100%;
    justify-content: center;
  }
}
</style>
