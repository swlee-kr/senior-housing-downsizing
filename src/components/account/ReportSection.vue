<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Download, Info } from '@lucide/vue'
import surveyApi from '@/api/survey'
import { downloadReportPdf } from '@/api/reportApi'

const router = useRouter()

const issues = ref([])
const loading = ref(true)
const busy = ref(null)
const error = ref('')

const hasAny = computed(() => issues.value.length > 0)

function formatDateTime(value) {
  if (!value) return ''
  const at = new Date(value)
  if (Number.isNaN(at.getTime())) return ''
  const time = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`
  return `${at.getFullYear()}. ${at.getMonth() + 1}. ${at.getDate()}. ${time}`
}

async function load() {
  loading.value = true
  try {
    const rows = await surveyApi.reports()
    issues.value = Array.isArray(rows) ? rows : []
  } catch {
    issues.value = []
  } finally {
    loading.value = false
  }
}

onMounted(load)

/**
 * 그 설문으로 갈아 끼운 뒤 받는다.
 * 보고서는 서버가 지금 값으로 만들어 주므로, 설문을 먼저 지정하지 않으면
 * 엉뚱한 설문의 보고서가 나온다.
 */
async function download(issue) {
  if (busy.value) return
  busy.value = issue.surveyId + '-' + issue.issuedAt
  error.value = ''
  try {
    if (issue.surveyId) await surveyApi.findById(issue.surveyId)
    await downloadReportPdf()
    await load()
  } catch (e) {
    error.value =
      e.response?.status === 404
        ? '이 설문의 보고서를 만들지 못했어요. 설문이 지워졌을 수 있어요.'
        : '보고서를 받지 못했어요. 잠시 후 다시 시도해주세요.'
  } finally {
    busy.value = null
  }
}

async function downloadCurrent() {
  if (busy.value) return
  busy.value = 'current'
  error.value = ''
  try {
    await downloadReportPdf()
    await load()
  } catch (e) {
    error.value =
      e.response?.status === 404
        ? '아직 만들 수 있는 보고서가 없어요. 설문과 금융상품 선택을 먼저 마쳐주세요.'
        : '보고서를 받지 못했어요. 잠시 후 다시 시도해주세요.'
  } finally {
    busy.value = null
  }
}
</script>

<template>
  <section class="panel">
    <div class="head">
      <div>
        <h2 class="panel-title">내 보고서함</h2>
        <p class="panel-sub">지금까지 받아 가신 보고서예요.</p>
      </div>
      <button type="button" class="line-btn" :disabled="busy === 'current'" @click="downloadCurrent">
        <Download :size="16" aria-hidden="true" />{{ busy === 'current' ? '만드는 중…' : '지금 받기' }}
      </button>
    </div>

    <p class="notice">
      <Info :size="19" class="notice-icon" aria-hidden="true" />
      <span>
        <b>보고서 파일은 따로 보관하지 않아요.</b><br />
        다시 받으시면 그 설문의 지금 내용으로 새로 만들어 드려요.
      </span>
    </p>

    <p v-if="loading" class="muted">불러오는 중이에요…</p>

    <div v-else-if="!hasAny" class="empty">
      <p class="empty-title">아직 받아 가신 보고서가 없어요</p>
      <p class="muted">
        설문과 매물·금융상품 선택을 마치시면<br />
        결과를 한 부로 정리해 드려요.
      </p>
      <button type="button" class="fill-btn wide narrow-btn" @click="router.push('/summary')">
        결과 보러 가기
      </button>
    </div>

    <ul v-else class="report-list">
      <li v-for="issue in issues" :key="issue.surveyId + '-' + issue.issuedAt" class="report-row">
        <span class="pdf-mark" aria-hidden="true">PDF</span>

        <span class="report-body">
          <span class="report-title">
            {{ issue.regionSummary || '지역 미지정' }}
            <span v-if="issue.selectedHouseName" class="report-house">
              · {{ issue.selectedHouseName }}
            </span>
          </span>
          <span class="report-date">{{ formatDateTime(issue.issuedAt) }}</span>
        </span>

        <button
          type="button"
          class="line-btn"
          :disabled="busy === issue.surveyId + '-' + issue.issuedAt"
          @click="download(issue)"
        >
          <Download :size="16" aria-hidden="true" />
          {{ busy === issue.surveyId + '-' + issue.issuedAt ? '만드는 중…' : '다시 받기' }}
        </button>
      </li>
    </ul>

    <p v-if="error" class="msg danger" aria-live="polite">{{ error }}</p>
  </section>
</template>

<style scoped>
.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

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

.report-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.report-row {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 18px 4px;
  border-bottom: 1px solid #e9e6df;
}

.report-row:first-child {
  border-top: 1px solid #e9e6df;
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
  word-break: keep-all;
}

.report-house {
  font-weight: 500;
  color: #77736b;
}

.report-date {
  font-size: 15px;
  color: #918b80;
}

.line-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.narrow-btn {
  max-width: 320px;
  margin-inline: auto;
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
