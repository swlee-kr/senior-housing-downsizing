<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { authStore } from '@/stores/authStore'
import { changePassword, getMe, updateMe } from '@/api/authApi'
import { isStrongPassword, PASSWORD_RULE_MESSAGE } from '@/utils/passwordPolicy'
import { CalendarDays, Check, ChevronLeft, ChevronRight, Eye, EyeOff, Lock, Mail, User } from '@lucide/vue'

const router = useRouter()

/** 'view' 계정 보기 · 'name' 이름 고치기 · 'password' 비밀번호 바꾸기 */
const mode = ref('view')

const me = ref({ name: '', email: '', birthYear: null })
const message = ref('')
const error = ref('')

const nameInput = ref('')
const birthYearInput = ref('')
const saving = ref(false)

/** 출생연도는 직접 칠 수도 있고 달력에서 고를 수도 있다. 회원가입 화면과 같은 방식이다. */
const thisYear = new Date().getFullYear()
const thisDecade = Math.floor(thisYear / 10) * 10
const yearOpen = ref(false)
const decade = ref(1960)

const decadeYears = computed(() =>
  Array.from({ length: 10 }, (_, index) => decade.value + index),
)

const isBirthYearValid = computed(() => {
  const year = Number(birthYearInput.value)
  return /^\d{4}$/.test(String(birthYearInput.value)) && year >= 1900 && year <= thisYear
})

function toggleYear() {
  if (!yearOpen.value) {
    decade.value = isBirthYearValid.value
      ? Math.floor(Number(birthYearInput.value) / 10) * 10
      : 1960
  }
  yearOpen.value = !yearOpen.value
}

function moveDecade(amount) {
  decade.value = Math.min(thisDecade, Math.max(1900, decade.value + amount))
}

function pickYear(year) {
  birthYearInput.value = String(year)
  yearOpen.value = false
}

/** 달력 안에서 버튼을 옮겨 다닐 때는 닫지 않는다. */
function onYearFocusOut(event) {
  if (!event.currentTarget.contains(event.relatedTarget)) {
    yearOpen.value = false
  }
}

const currentPassword = ref('')
const newPassword = ref('')
const newPasswordConfirm = ref('')
const changing = ref(false)
const showCurrent = ref(false)
const showNew = ref(false)
const showConfirm = ref(false)

const age = computed(() => {
  const year = Number(me.value.birthYear)
  return year ? new Date().getFullYear() - year + 1 : null
})

const displayName = computed(() => me.value.name || authStore.state.user?.name || '회원')

const isNewValid = computed(() => isStrongPassword(newPassword.value))
const isMatched = computed(
  () => Boolean(newPassword.value) && newPassword.value === newPasswordConfirm.value,
)
const canChange = computed(
  () => Boolean(currentPassword.value) && isNewValid.value && isMatched.value,
)

/** 규칙별로 따로 표시한다. 하나로 뭉뚱그리면 무엇이 모자란지 알 수 없다. */
const rules = computed(() => [
  { label: '8자 이상', ok: newPassword.value.length >= 8 },
  { label: '영문 포함', ok: /[A-Za-z]/.test(newPassword.value) },
  { label: '숫자와 특수문자 포함', ok: /\d/.test(newPassword.value) && /[^A-Za-z0-9]/.test(newPassword.value) },
])

onMounted(async () => {
  try {
    me.value = await getMe()
  } catch {
    // 서버가 못 주면 로그인할 때 받아 둔 값으로 채운다. 화면이 비지 않게.
    me.value = { ...authStore.state.user }
  }
})

function startEditName() {
  nameInput.value = me.value.name || ''
  birthYearInput.value = me.value.birthYear || ''
  message.value = ''
  error.value = ''
  mode.value = 'name'
}

async function saveName() {
  if (saving.value) return
  saving.value = true
  error.value = ''
  try {
    me.value = await updateMe({
      name: nameInput.value.trim(),
      birthYear: Number(birthYearInput.value),
    })
    message.value = '내 정보를 저장했어요.'
    mode.value = 'view'
  } catch (e) {
    error.value = e.response?.data?.message || '저장하지 못했어요.'
  } finally {
    saving.value = false
  }
}

function startChangePassword() {
  currentPassword.value = ''
  newPassword.value = ''
  newPasswordConfirm.value = ''
  message.value = ''
  error.value = ''
  mode.value = 'password'
}

async function submitPassword() {
  if (!canChange.value || changing.value) return
  changing.value = true
  error.value = ''
  try {
    await changePassword(currentPassword.value, newPassword.value, newPasswordConfirm.value)
    // 비밀번호를 바꾸면 기존 세션을 버린다. 새 비밀번호로 다시 들어오시게.
    authStore.clearSession()
    await router.push('/login/email')
  } catch (e) {
    error.value = e.response?.data?.message || '비밀번호를 바꾸지 못했어요.'
  } finally {
    changing.value = false
  }
}
</script>

<template>
  <!-- 비밀번호 바꾸기 -->
  <section v-if="mode === 'password'" class="panel narrow">
    <h2 class="panel-title center">새 비밀번호 설정</h2>

    <label class="field">
      <span class="field-label">현재 비밀번호</span>
      <span class="field-box">
        <input
          v-model="currentPassword"
          :type="showCurrent ? 'text' : 'password'"
          placeholder="현재 비밀번호를 입력해주세요"
          autocomplete="current-password"
        />
        <button type="button" class="eye" :aria-label="showCurrent ? '숨기기' : '보기'" @click="showCurrent = !showCurrent">
          <component :is="showCurrent ? EyeOff : Eye" :size="19" />
        </button>
      </span>
    </label>

    <label class="field">
      <span class="field-label">새 비밀번호</span>
      <span class="field-box">
        <input
          v-model="newPassword"
          :type="showNew ? 'text' : 'password'"
          placeholder="새 비밀번호를 입력해주세요"
          autocomplete="new-password"
        />
        <button type="button" class="eye" :aria-label="showNew ? '숨기기' : '보기'" @click="showNew = !showNew">
          <component :is="showNew ? EyeOff : Eye" :size="19" />
        </button>
      </span>
    </label>

    <ul class="rules">
      <li v-for="rule in rules" :key="rule.label" :class="{ ok: rule.ok }">
        <Check :size="15" aria-hidden="true" />{{ rule.label }}
      </li>
    </ul>

    <label class="field">
      <span class="field-label">새 비밀번호 확인</span>
      <span class="field-box">
        <input
          v-model="newPasswordConfirm"
          :type="showConfirm ? 'text' : 'password'"
          placeholder="새 비밀번호를 다시 입력해주세요"
          autocomplete="new-password"
        />
        <button type="button" class="eye" :aria-label="showConfirm ? '숨기기' : '보기'" @click="showConfirm = !showConfirm">
          <component :is="showConfirm ? EyeOff : Eye" :size="19" />
        </button>
      </span>
    </label>

    <p v-if="newPasswordConfirm && !isMatched" class="msg danger">비밀번호가 서로 달라요.</p>
    <p v-if="error" class="msg danger" aria-live="polite">{{ error }}</p>
    <p v-if="newPassword && !isNewValid" class="msg danger">{{ PASSWORD_RULE_MESSAGE }}</p>

    <button class="fill-btn wide" type="button" :disabled="!canChange || changing" @click="submitPassword">
      {{ changing ? '바꾸는 중…' : '변경 완료' }}
    </button>
    <button class="text-btn center-btn" type="button" @click="mode = 'view'">돌아가기</button>
  </section>

  <!-- 이름 고치기 -->
  <section v-else-if="mode === 'name'" class="panel narrow">
    <h2 class="panel-title center">내 정보 수정</h2>

    <label class="field">
      <span class="field-label">이름</span>
      <span class="field-box"><input v-model.trim="nameInput" name="name" /></span>
    </label>

    <div class="field">
      <span class="field-label">출생연도</span>
      <div class="year-picker" @focusout="onYearFocusOut" @keydown.esc="yearOpen = false">
        <span class="field-box">
          <input
            v-model="birthYearInput"
            name="birthYear"
            inputmode="numeric"
            maxlength="4"
            placeholder="예: 1958 (직접 입력하거나 달력에서 고르세요)"
            @focus="yearOpen = false"
          />
          <button
            type="button"
            class="eye"
            :aria-expanded="yearOpen"
            aria-label="출생연도 달력 열기"
            @click="toggleYear"
          >
            <CalendarDays :size="19" />
          </button>
        </span>

        <div v-if="yearOpen" class="year-panel" role="dialog" aria-label="출생연도 선택">
          <div class="year-head">
            <button type="button" :disabled="decade <= 1900" aria-label="이전 10년" @click="moveDecade(-10)">
              <ChevronLeft :size="18" />
            </button>
            <strong>{{ decade }}년대</strong>
            <button type="button" :disabled="decade >= thisDecade" aria-label="다음 10년" @click="moveDecade(10)">
              <ChevronRight :size="18" />
            </button>
          </div>

          <div class="year-grid">
            <button
              v-for="year in decadeYears"
              :key="year"
              type="button"
              class="year-option"
              :class="{ on: String(birthYearInput) === String(year) }"
              :disabled="year > thisYear"
              @click="pickYear(year)"
            >
              {{ year }}
            </button>
          </div>
        </div>
      </div>
      <p v-if="birthYearInput && !isBirthYearValid" class="msg danger">
        1900년부터 {{ thisYear }}년 사이로 입력해주세요.
      </p>
    </div>

    <p v-if="error" class="msg danger" aria-live="polite">{{ error }}</p>

    <button class="fill-btn wide" type="button" :disabled="saving || !isBirthYearValid" @click="saveName">
      {{ saving ? '저장 중…' : '저장' }}
    </button>
    <button class="text-btn center-btn" type="button" @click="mode = 'view'">돌아가기</button>
  </section>

  <!-- 계정 보기 -->
  <section v-else class="panel">
    <h2 class="panel-title">계정 정보</h2>

    <p v-if="message" class="msg ok" aria-live="polite">{{ message }}</p>

    <dl class="rows">
      <div class="row">
        <dt><User :size="17" aria-hidden="true" /> 이름</dt>
        <dd class="strong">{{ displayName }}<span v-if="age"> ({{ age }}세)</span></dd>
        <button type="button" class="line-btn" @click="startEditName">변경</button>
      </div>

      <div class="row">
        <dt><Mail :size="17" aria-hidden="true" /> 이메일</dt>
        <dd class="strong">{{ me.email || '—' }}</dd>
        <span class="row-note">로그인 계정 · 변경 불가</span>
      </div>

      <div class="row">
        <dt><Lock :size="17" aria-hidden="true" /> 비밀번호</dt>
        <dd class="dots">••••••••</dd>
        <button type="button" class="line-btn" @click="startChangePassword">변경</button>
      </div>
    </dl>
  </section>
</template>

<style scoped>
.rows {
  margin: 0;
}

.row {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 18px 4px;
  border-bottom: 1px solid #e9e6df;
}

.row:last-child {
  border-bottom: 0;
}

.row dt {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 132px;
  flex-shrink: 0;
  font-size: 17px;
  color: #77736b;
}

.row dd {
  flex: 1;
  min-width: 0;
  margin: 0;
  font-size: 18px;
  color: #545045;
  word-break: break-all;
}

.row dd.strong {
  font-weight: 700;
}

.row dd.dots {
  letter-spacing: 3px;
  color: #918b80;
}

.row-note {
  flex-shrink: 0;
  font-size: 15px;
  color: #a19a8d;
}

/* label 은 기본이 inline 이라 안쪽 칸이 폭을 못 채운다. 버튼과 끝이 어긋났다. */
.field {
  display: block;
}

.field + .field {
  margin-top: 18px;
}

.field-label {
  display: block;
  margin-bottom: 8px;
  font-size: 16px;
  font-weight: 600;
  color: #5a564d;
}

.field-box {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 16px;
  border: 1px solid #e4e0d8;
  border-radius: 9px;
  background: #faf8f2;
}

.field-box input {
  flex: 1;
  min-width: 0;
  height: 52px;
  border: 0;
  background: none;
  font-size: 17px;
  color: #545045;
  outline: none;
}

.eye {
  flex-shrink: 0;
  padding: 6px;
  border: 0;
  background: none;
  font-size: 16px;
  cursor: pointer;
}

.rules {
  display: grid;
  gap: 6px;
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
}

.rules li {
  font-size: 15px;
  color: #b3ada3;
}

.rules li {
  display: flex;
  align-items: center;
  gap: 6px;
}

.rules li.ok {
  color: #5a564d;
}

.year-picker {
  position: relative;
}

.year-panel {
  position: absolute;
  z-index: 20;
  top: calc(100% + 6px);
  left: 0;
  width: 100%;
  padding: 12px;
  border: 1px solid #ddd8d0;
  border-radius: 9px;
  background: #fff;
  box-shadow: 0 10px 24px rgba(50, 44, 34, 0.15);
}

.year-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.year-head strong {
  font-size: 16px;
  font-weight: 800;
  color: #545045;
}

.year-head button {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border: 1px solid #ddd8d0;
  border-radius: 8px;
  background: #fff;
  color: #625c54;
  cursor: pointer;
}

.year-head button:disabled {
  color: #cdc8c0;
  cursor: default;
}

.year-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 6px;
}

.year-option {
  height: 42px;
  border: 1px solid #e4e0d8;
  border-radius: 8px;
  background: #fff;
  color: #5a564d;
  font-size: 15px;
  cursor: pointer;
}

.year-option:hover:not(:disabled) {
  border-color: #ffb800;
}

.year-option.on {
  border-color: #ffbb08;
  background: #ffbb08;
  color: #342e22;
  font-weight: 800;
}

.year-option:disabled {
  color: #cdc8c0;
  background: #f7f5f0;
  cursor: default;
}

.center-btn {
  display: block;
  margin: 14px auto 0;
}
</style>
