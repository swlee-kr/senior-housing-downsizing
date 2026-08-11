<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { authStore } from '@/stores/authStore'
import { requestDeletion } from '@/api/authApi'
import { WITHDRAW_REASONS } from '@/constants/support'
import { Clock, TriangleAlert } from '@lucide/vue'

const router = useRouter()

const reason = ref(WITHDRAW_REASONS[0])
const agreed = ref(false)
const password = ref('')
const submitting = ref(false)
const error = ref('')
const done = ref(false)

const canSubmit = computed(() => agreed.value && Boolean(password.value) && !submitting.value)

async function submit() {
  if (!canSubmit.value) return
  submitting.value = true
  error.value = ''
  try {
    await requestDeletion(password.value)
    done.value = true
  } catch (e) {
    error.value = e.response?.data?.message || '탈퇴를 처리하지 못했어요. 비밀번호를 확인해주세요.'
  } finally {
    submitting.value = false
  }
}

/** 완료 화면에서 나갈 때 비로소 세션을 버린다. 안내를 읽으실 시간을 드린다. */
async function goHome() {
  authStore.clearSession()
  await router.push('/')
}
</script>

<template>
  <section v-if="done" class="panel center-panel">
    <span class="done-icon" aria-hidden="true"><Clock :size="30" /></span>
    <h2 class="done-title">회원 탈퇴가 접수되었어요</h2>
    <p class="done-sub">그동안 작은 둥지를 이용해주셔서<br />감사했습니다</p>

    <ul class="done-list">
      <li>계정은 지금부터 <b>30일간 보관</b>된 뒤 완전히 삭제돼요</li>
      <li>이 기간 안에 <b>다시 로그인</b>하시면 탈퇴가 취소되고 그대로 이용하실 수 있어요</li>
      <li>30일이 지나면 모든 정보가 복구 불가능하게 삭제돼요</li>
    </ul>

    <button type="button" class="fill-btn wide" @click="goHome">메인 화면으로</button>
  </section>

  <section v-else class="panel">
    <h2 class="panel-title">회원 탈퇴</h2>
    <p class="panel-sub">탈퇴 전에 아래 내용을 꼭 확인해주세요</p>

    <div class="warn">
      <p class="warn-title"><TriangleAlert :size="18" aria-hidden="true" /> 탈퇴하면 이렇게 돼요</p>
      <ul>
        <li>탈퇴 신청 후 30일간 계정이 보관되며, 이 기간 안에 로그인하시면 탈퇴가 취소돼요</li>
        <li>30일이 지나면 관심 매물, 설문 결과, 금융상품 추천 결과가 모두 삭제돼요</li>
        <li>삭제된 정보는 다시 복구할 수 없어요</li>
      </ul>
    </div>

    <p class="ask">탈퇴하시는 이유를 알려주세요 (선택)</p>
    <div class="reasons">
      <label
        v-for="item in WITHDRAW_REASONS"
        :key="item"
        class="reason"
        :class="{ on: reason === item }"
      >
        <input v-model="reason" type="radio" name="withdraw-reason" :value="item" />
        <span>{{ item }}</span>
      </label>
    </div>

    <label class="field">
      <span class="field-label">비밀번호 확인</span>
      <span class="field-box">
        <input
          v-model="password"
          type="password"
          placeholder="본인 확인을 위해 비밀번호를 입력해주세요"
          autocomplete="current-password"
        />
      </span>
    </label>

    <label class="agree" :class="{ on: agreed }">
      <input v-model="agreed" type="checkbox" />
      <span>위 안내사항을 모두 확인했으며, 탈퇴에 동의합니다</span>
    </label>

    <p v-if="error" class="msg danger" aria-live="polite">{{ error }}</p>

    <!-- 계속 이용하기를 크게 둔다. 탈퇴는 되돌리기 어려운 쪽이라 손이 먼저 가면 안 된다. -->
    <button type="button" class="fill-btn wide" @click="router.push('/')">계속 이용하기</button>
    <button type="button" class="quiet-btn" :disabled="!canSubmit" @click="submit">
      {{ submitting ? '처리 중…' : '회원 탈퇴하기' }}
    </button>
  </section>
</template>

<style scoped>
.panel-sub {
  margin: -6px 0 22px;
  font-size: 17px;
  color: #77736b;
}

.warn {
  padding: 20px 22px;
  margin-bottom: 26px;
  border-radius: 9px;
  background: #fff4cc;
}

.warn-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 10px;
  font-size: 17px;
  font-weight: 700;
  color: #6b5a1e;
}

.warn ul {
  margin: 0;
  padding-left: 20px;
  display: grid;
  gap: 7px;
}

.warn li {
  font-size: 16px;
  line-height: 1.6;
  color: #6b5a1e;
  word-break: keep-all;
}

.ask {
  margin: 0 0 12px;
  font-size: 17px;
  font-weight: 600;
  color: #5a564d;
}

.reasons {
  display: grid;
  gap: 10px;
  margin-bottom: 24px;
}

.reason {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 20px;
  border: 1px solid #e4e0d8;
  border-radius: 9px;
  background: #fff;
  font-size: 17px;
  color: #545045;
  cursor: pointer;
}

.reason.on {
  border-color: #ffbb08;
  background: #fffcf0;
}

.reason input {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  accent-color: #2b6cd4;
}

.agree {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 20px;
  margin: 20px 0 22px;
  border-radius: 9px;
  background: #efece4;
  font-size: 16px;
  color: #5a564d;
  cursor: pointer;
  word-break: keep-all;
}

.agree.on {
  background: #fffcf0;
}

.agree input {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  accent-color: #ffbb08;
}

.quiet-btn {
  display: block;
  width: 100%;
  margin-top: 12px;
  padding: 15px 20px;
  border: 1px solid #e4e0d8;
  border-radius: 9px;
  background: #fff;
  color: #a19a8d;
  font-size: 17px;
  cursor: pointer;
}

.quiet-btn:not(:disabled):hover {
  border-color: #d08a8a;
  color: #a84b43;
}

.quiet-btn:disabled {
  cursor: default;
  opacity: 0.6;
}

.center-panel {
  max-width: 480px;
  margin-inline: auto;
  text-align: center;
}

.done-icon {
  display: grid;
  place-items: center;
  width: 66px;
  height: 66px;
  margin: 8px auto 20px;
  border-radius: 33px;
  background: #f7d774;
  font-size: 30px;
}

.done-title {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  color: #545045;
}

.done-sub {
  margin: 12px 0 24px;
  font-size: 17px;
  line-height: 1.6;
  color: #77736b;
}

.done-list {
  display: grid;
  gap: 10px;
  margin: 0 0 26px;
  padding: 22px 24px 22px 42px;
  border-radius: 9px;
  background: #efece4;
  text-align: left;
}

.done-list li {
  font-size: 16px;
  line-height: 1.6;
  color: #5a564d;
  word-break: keep-all;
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
  outline: none;
}
</style>
