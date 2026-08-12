<script setup>
import LoginHeader from '@/components/auth/LoginHeader.vue'
import LoginFooter from '@/components/auth/LoginFooter.vue'
</script>

<template>
  <div class="error-page">
    <LoginHeader :show-navigation="false" />
    <main class="error-page__body" aria-labelledby="error-title">
      <div class="error-page__icon" aria-hidden="true">🍞</div>
      <p class="error-page__code">ERROR 404</p>
      <h1 id="error-title">길을 잃으셨나요?</h1>
      <p class="error-page__message">
        입력하신 주소가 존재하지 않거나<br />
        삭제된 페이지일 수 있어요.
      </p>
      <div class="error-page__actions">
        <button type="button" class="error-page__button error-page__button--secondary" @click="$router.back()">
          이전 페이지
        </button>
        <button type="button" class="error-page__button error-page__button--primary" @click="$router.push('/')">
          홈으로 가기
        </button>
      </div>
    </main>
    <LoginFooter />
  </div>
</template>

<style scoped>
.error-page { min-height: 100vh; display: flex; flex-direction: column; background: #fff; color: #2f2d29; }
.error-page__body { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 56px 20px 72px; text-align: center; }
.error-page__icon { width: 56px; height: 56px; display: grid; place-items: center; margin-bottom: 22px; border-radius: 50%; background: #fff4d8; font-size: 25px; }
.error-page__code { margin: 0 0 7px; color: #d39a19; font-size: 12px; font-weight: 800; letter-spacing: .08em; }
h1 { margin: 0; font-size: clamp(22px, 3vw, 28px); font-weight: 800; letter-spacing: -.04em; }
.error-page__message { margin: 14px 0 26px; color: #777167; font-size: 14px; line-height: 1.7; }
.error-page__actions { display: flex; gap: 8px; }
.error-page__button { min-width: 104px; padding: 10px 16px; border-radius: 7px; font-size: 13px; font-weight: 700; cursor: pointer; }
.error-page__button--secondary { border: 1px solid #e6e1d8; background: #fff; color: #6a6358; }
.error-page__button--primary { border: 1px solid #e2a500; background: #fabb22; color: #3f331b; box-shadow: 0 3px 8px rgba(218, 157, 25, .22); }
.error-page__button:focus-visible { outline: 3px solid rgba(255, 188, 0, .45); outline-offset: 3px; }
@media (max-width: 420px) { .error-page__actions { width: 100%; max-width: 250px; } .error-page__button { flex: 1; min-width: 0; } }
</style>
