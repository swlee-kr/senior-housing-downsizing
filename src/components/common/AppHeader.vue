<template>
  <header class="header">
    <button type="button" class="logo-area" @click="goHome">
      <img :src="logo" class="logo" alt="" />
      <span class="title-name">홀가(家)분</span>
    </button>

    <div class="right-area">
      <button class="mypage-btn" @click="goToMyPage">마이페이지</button>
      <span class="user-name">{{ userName }}님 환영합니다.</span>
      <button class="logout-btn" @click="handleLogout">로그아웃</button>
    </div>
  </header>
</template>

<script setup>
import logo from '@/assets/jiphyeonjeon-header-logo.png';
import { authStore } from '@/stores/authStore.js';
import { useRoute, useRouter } from 'vue-router';
import { computed } from 'vue';
import { useSurveyStore } from '@/stores/survey';

const router = useRouter();
const route = useRoute();
const survey = useSurveyStore();
const userName = computed(() => authStore.state.user?.name || authStore.state.user?.userName || '회원');

/** 어느 화면에서 들어왔는지 남긴다. 마이페이지가 그 자리로 되돌려 보낸다. */
function goToMyPage() {
  router.push({ path: '/me', query: { from: route.fullPath } });
}

/** 설문을 마친 분은 추천 목록으로, 아직이면 설문으로 보낸다. */
function goHome() {
  router.push(survey.done ? '/recommend' : '/survey');
}

async function handleLogout() {
  await authStore.logout()
  router.push('/login');
}
</script>

<style scoped>
/* 흰 바탕이라 어두운 바 대신 아래 경계선으로 본문과 나눈다. */
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 28px;
  height: 64px;
  background: #fff;
  border-bottom: 1px solid #e4e0d8;
}

.logo-area {
  display: flex;
  align-items: center;
  gap: 9px;
  border: 0;
  background: none;
  cursor: pointer;
}

.logo {
  width: 28px;
  height: 28px;
}

.title-name {
  color: #545045;
  font-size: 17px;
  font-weight: 800;
  letter-spacing: -0.03em;
}

.right-area {
  display: flex;
  align-items: center;
  gap: 14px;
}

.user-name {
  color: #77736b;
  font-size: 15px;
}

.mypage-btn {
  height: 38px;
  padding: 0 16px;
  border: 1px solid #ddd8d0;
  border-radius: 8px;
  background: #fff;
  color: #545045;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}

.mypage-btn:hover {
  border-color: #ffb800;
  color: #a27617;
}

.logout-btn {
  padding: 0;
  border: 0;
  background: none;
  color: #918b80;
  font-size: 14px;
  cursor: pointer;
}

.logout-btn:hover {
  color: #545045;
  text-decoration: underline;
}

@media (max-width: 620px) {
  .header {
    padding: 0 16px;
  }

  .user-name {
    display: none;
  }
}
</style>
