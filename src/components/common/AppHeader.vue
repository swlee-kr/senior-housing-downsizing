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
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
  height: 60px;
  background-color: #545045;
}

.logo-area {
  border: 0;
  background: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
}

.logo {
  width: 28px;
  height: 28px;
}

.right-area {
  display: flex;
  align-items: center;
  gap: 16px;
}

.mypage-btn {
  border-radius: 20px;
  background-color: #545045;
  border: 2px solid #A69C8C;
  padding: 8px 16px;
  color: white;
}

.logout-btn {
  background: none;
  border: none;
  color: white;
  font-size: 14px;
  text-decoration: underline;
  cursor: pointer;
  padding: 0;
}

.user-name {
  color: white;
}

.title-name {
  color: white;
}
</style>
