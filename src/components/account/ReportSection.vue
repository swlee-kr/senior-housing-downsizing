<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Download, Info, Search, X } from '@lucide/vue'
import surveyApi from '@/api/survey'
import { fetchReportPdf, saveBlob } from '@/api/reportApi'

const router = useRouter()

const issues = ref([])
const loading = ref(true)
const busy = ref(null)
const error = ref('')

const hasAny = computed(() => issues.value.length > 0)

/** 미리보기로 띄운 파일. blob 주소는 다 쓰면 반드시 거둬야 메모리에 남지 않는다. */
const preview = ref(null)

function keyOf(issue) {
  return issue ? `${issue.surveyId}-${issue.issuedAt}` : 'current'
}

async function openPreview(issue) {
  if (busy.value) return
  busy.value = keyOf(issue)
  error.value = ''
  try {
    if (issue?.surveyId) await surveyApi.findById(issue.surveyId)
    const { blob, fileName } = await fetchReportPdf()
    closePreview()
    preview.value = { url: URL.createObjectURL(blob), blob, fileName }
    await load()
  } catch (e) {
    error.value = messageOf(e)
  } finally {
    busy.value = null
  }
}

function closePreview() {
  if (preview.value) {
    URL.revokeObjectURL(preview.value.url)
    preview.value = null
  }
}

function savePreview() {
  if (preview.value) saveBlob(preview.value.blob, preview.value.fileName)
}

function messageOf(e) {
  return e.response?.status === 404
    ? '아직 만들 수 있는 보고서가 없어요. 설문과 금융상품 선택을 먼저 마쳐주세요.'
    : '보고서를 받지 못했어요. 잠시 후 다시 시도해주세요.'
}

onBeforeUnmount(closePreview)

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
  busy.value = keyOf(issue)
  error.value = ''
  try {
    if (issue?.surveyId) await surveyApi.findById(issue.surveyId)
    const { blob, fileName } = await fetchReportPdf()
    saveBlob(blob, fileName)
    await load()
  } catch (e) {
    error.value = messageOf(e)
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
      <span class="head-actions">
        <button type="button" class="line-btn" :disabled="!!busy" @click="openPreview(null)">
          <Search :size="16" aria-hidden="true" />{{ busy === 'current' ? '여는 중…' : '지금 보기' }}
        </button>
        <button type="button" class="line-btn" :disabled="!!busy" @click="download(null)">
          <Download :size="16" aria-hidden="true" />받기
        </button>
      </span>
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

        <span class="row-actions">
          <button
            type="button"
            class="icon-btn"
            :disabled="!!busy"
            :aria-label="`${issue.regionSummary} 보고서 미리보기`"
            @click="openPreview(issue)"
          >
            <Search :size="18" aria-hidden="true" />
          </button>
          <button type="button" class="line-btn" :disabled="!!busy" @click="download(issue)">
            <Download :size="16" aria-hidden="true" />
            {{ busy === keyOf(issue) ? '여는 중…' : '다시 받기' }}
          </button>
        </span>
      </li>
    </ul>

    <p v-if="error" class="msg danger" aria-live="polite">{{ error }}</p>
  </section>

  <!-- 내려받지 않고 화면에서 바로 본다. 브라우저가 blob 주소의 PDF 를 직접 그린다. -->
  <div v-if="preview" class="pv-backdrop" @click.self="closePreview">
    <div class="pv-card" role="dialog" aria-modal="true" aria-label="보고서 미리보기">
      <header class="pv-head">
        <span class="pv-name">{{ preview.fileName }}</span>
        <span class="pv-actions">
          <button type="button" class="line-btn" @click="savePreview">
            <Download :size="16" aria-hidden="true" />내려받기
          </button>
          <button type="button" class="icon-btn" aria-label="닫기" @click="closePreview">
            <X :size="18" aria-hidden="true" />
          </button>
        </span>
      </header>
      <iframe :src="preview.url" class="pv-frame" title="보고서 미리보기"></iframe>
    </div>
  </div>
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

.head-actions,
.row-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.icon-btn {
  display: grid;
  place-items: center;
  width: 45px;
  height: 45px;
  flex-shrink: 0;
  border: 1px solid #ddd8d0;
  border-radius: 8px;
  background: #fff;
  color: #625c54;
  cursor: pointer;
}

.icon-btn:hover:not(:disabled) {
  border-color: #ffb800;
  color: #a27617;
}

.icon-btn:disabled {
  color: #cdc8c0;
  cursor: default;
}

.pv-backdrop {
  position: fixed;
  inset: 0;
  z-index: 90;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(28, 27, 24, 0.55);
}

.pv-card {
  display: flex;
  flex-direction: column;
  width: min(920px, 100%);
  height: min(90vh, 1100px);
  border-radius: 13px;
  background: #fff;
  overflow: hidden;
}

.pv-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid #e9e6df;
}

.pv-name {
  min-width: 0;
  font-size: 15px;
  font-weight: 700;
  color: #545045;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pv-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

/* 브라우저 기본 PDF 뷰어가 그린다. 별도 라이브러리를 넣지 않는다. */
.pv-frame {
  flex: 1;
  width: 100%;
  border: 0;
  background: #f7f5f0;
}

.narrow-btn {
  max-width: 320px;
  margin-inline: auto;
}

@media (max-width: 620px) {
  .report-row {
    flex-wrap: wrap;
  }

  .row-actions {
    width: 100%;
  }

  .report-row .line-btn {
    flex: 1;
    justify-content: center;
  }

  .pv-card {
    height: 92vh;
  }

  .pv-name {
    font-size: 13px;
  }
}
</style>
