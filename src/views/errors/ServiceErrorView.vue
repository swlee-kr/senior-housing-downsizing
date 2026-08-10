<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import LoginHeader from '@/components/auth/LoginHeader.vue'
import LoginFooter from '@/components/auth/LoginFooter.vue'

const route = useRoute()
const router = useRouter()

const variants = {
  '400': { icon: '⚠️', code: 'ERROR 400', title: '요청을 처리할 수 없어요', message: '요청 내용이 올바르지 않습니다.\n입력한 내용을 확인하고 다시 시도해 주세요.', primary: '홈으로 가기', action: () => router.push('/') },
  '401': { icon: '🔒', code: 'ERROR 401', title: '로그인이 필요한 페이지예요', message: '안전한 서비스 이용을 위해\n로그인 후 다시 시도해 주세요.', primary: '로그인하러 가기', action: () => router.push({ path: '/login', query: { redirect: route.query.redirect || '/' } }) },
  '403': { icon: '⛔', code: 'ERROR 403', title: '접근할 수 없는 페이지예요', message: '이 페이지를 볼 수 있는 권한이 없습니다.\n계정과 접근 권한을 확인해 주세요.', primary: '홈으로 가기', action: () => router.push('/') },
  '500': { icon: '🛠️', code: 'ERROR 500', title: '잠시 점검 중이에요', message: '서버에서 문제가 발생했습니다.\n잠시 후 다시 시도해 주세요.', primary: '다시 시도', action: () => window.location.reload() },
  network: { icon: '📡', code: 'NETWORK ERROR', title: '연결이 잠시 끊겼어요', message: '서버에 연결할 수 없습니다.\n인터넷 연결과 서버 상태를 확인해 주세요.', primary: '다시 시도', action: () => window.location.reload() },
}
const error = computed(() => variants[String(route.params.code)] || variants['500'])
</script>

<template>
  <div class="error-page">
    <LoginHeader :show-navigation="false" />
    <main class="error-page__body" aria-labelledby="service-error-title">
      <div class="error-page__icon" aria-hidden="true">{{ error.icon }}</div>
      <p class="error-page__code">{{ error.code }}</p>
      <h1 id="service-error-title">{{ error.title }}</h1>
      <p class="error-page__message">{{ error.message }}</p>
      <div class="error-page__actions">
        <button type="button" class="error-page__button error-page__button--secondary" @click="router.back()">이전 페이지</button>
        <button type="button" class="error-page__button error-page__button--primary" @click="error.action">{{ error.primary }}</button>
      </div>
    </main>
    <LoginFooter />
  </div>
</template>

<style scoped>
.error-page { min-height: 100vh; display: flex; flex-direction: column; background: #fff; color: #2f2d29; }
.error-page__body { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 56px 20px 72px; text-align: center; }
.error-page__icon { width: 56px; height: 56px; display: grid; place-items: center; margin-bottom: 22px; border-radius: 50%; background: #fff4d8; font-size: 24px; }
.error-page__code { margin: 0 0 7px; color: #d39a19; font-size: 12px; font-weight: 800; letter-spacing: .08em; }
h1 { margin: 0; font-size: clamp(22px, 3vw, 28px); font-weight: 800; letter-spacing: -.04em; }
.error-page__message { margin: 14px 0 26px; color: #777167; font-size: 14px; line-height: 1.7; white-space: pre-line; }
.error-page__actions { display: flex; gap: 8px; }
.error-page__button { min-width: 104px; padding: 10px 16px; border-radius: 7px; font-size: 13px; font-weight: 700; cursor: pointer; }
.error-page__button--secondary { border: 1px solid #e6e1d8; background: #fff; color: #6a6358; }
.error-page__button--primary { border: 1px solid #e2a500; background: #fabb22; color: #3f331b; box-shadow: 0 3px 8px rgba(218, 157, 25, .22); }
.error-page__button:focus-visible { outline: 3px solid rgba(255, 188, 0, .45); outline-offset: 3px; }
</style>
