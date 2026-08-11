<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppHeader from '@/components/common/AppHeader.vue'
import { MYPAGE_MENU } from '@/constants/support'
import { useSurveyStore } from '@/stores/survey'
import { ArrowLeft } from '@lucide/vue'
import AccountInfoSection from '@/components/account/AccountInfoSection.vue'
import SurveySection from '@/components/account/SurveySection.vue'
import ReportSection from '@/components/account/ReportSection.vue'
import SupportSection from '@/components/account/SupportSection.vue'
import WithdrawSection from '@/components/account/WithdrawSection.vue'

const route = useRoute()
const router = useRouter()
const survey = useSurveyStore()

/** 설문을 마친 분은 추천 목록으로, 아직이면 설문으로 돌아간다. */
function leave() {
  router.push(survey.done ? '/recommend' : '/survey')
}

const SECTIONS = {
  account: AccountInfoSection,
  survey: SurveySection,
  report: ReportSection,
  support: SupportSection,
  withdraw: WithdrawSection,
}

/**
 * 어느 칸을 보고 있는지 주소에 남긴다(`/me?tab=report`).
 * 새로고침해도 자리를 잃지 않고, 다른 화면에서 특정 칸으로 바로 보낼 수 있다.
 */
const current = ref(SECTIONS[route.query.tab] ? route.query.tab : 'account')

watch(
  () => route.query.tab,
  (tab) => {
    if (SECTIONS[tab] && tab !== current.value) current.value = tab
  },
)

function select(key) {
  if (key === current.value) return
  current.value = key
  router.replace({ path: '/me', query: key === 'account' ? {} : { tab: key } })
}

const section = computed(() => SECTIONS[current.value])
</script>

<template>
  <div class="mypage">
    <AppHeader />

    <div class="layout">
      <nav class="side" aria-label="마이페이지 메뉴">
        <button type="button" class="leave-btn" @click="leave">
          <ArrowLeft :size="17" aria-hidden="true" />서비스로 돌아가기
        </button>

        <h1 class="side-title">마이페이지</h1>

        <ul class="side-list">
          <li v-for="item in MYPAGE_MENU" :key="item.key">
            <button
              type="button"
              class="side-item"
              :class="{ on: current === item.key }"
              :aria-current="current === item.key ? 'page' : undefined"
              @click="select(item.key)"
            >
              {{ item.label }}
            </button>
          </li>
        </ul>

        <hr class="side-line" />

        <button
          type="button"
          class="side-item danger"
          :class="{ on: current === 'withdraw' }"
          :aria-current="current === 'withdraw' ? 'page' : undefined"
          @click="select('withdraw')"
        >
          회원 탈퇴
        </button>
      </nav>

      <main class="main">
        <component :is="section" />
      </main>
    </div>
  </div>
</template>

<style>
/*
 * 칸마다 겉모양이 다르면 왼쪽 메뉴를 오갈 때 화면이 들썩인다.
 * 상자와 버튼 모양은 여기서 한 번만 정하고 각 칸이 가져다 쓴다.
 * scoped 를 안 쓰는 이유는 자식 컴포넌트에도 닿아야 하기 때문이다.
 */
.mypage .panel {
  padding: 30px 32px 34px;
  border: 1px solid #e4e0d8;
  border-radius: 13px;
  background: #fff;
}

.mypage .panel.narrow {
  max-width: 460px;
  margin-inline: auto;
}

.mypage .panel-title {
  margin: 0 0 20px;
  font-size: 22px;
  font-weight: 900;
  letter-spacing: -0.04em;
  color: #545045;
}

.mypage .panel-title.center {
  margin-bottom: 26px;
  text-align: center;
}

.mypage .fill-btn {
  height: 50px;
  padding: 0 25px;
  border: 0;
  border-radius: 9px;
  background: #ffbb08;
  color: #342e22;
  font-size: 16px;
  font-weight: 800;
  cursor: pointer;
}

.mypage .fill-btn:hover:not(:disabled) {
  background: #ffcc00;
}

.mypage .fill-btn:disabled {
  background: #efeeec;
  color: #a19a8d;
  cursor: default;
}

.mypage .fill-btn.wide {
  display: block;
  width: 100%;
  margin-top: 22px;
  font-size: 17px;
}

.mypage .line-btn {
  flex-shrink: 0;
  height: 45px;
  padding: 0 20px;
  border: 1px solid #ddd8d0;
  border-radius: 8px;
  background: #fff;
  color: #5a564d;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
}

.mypage .line-btn:hover:not(:disabled) {
  border-color: #ffb800;
  color: #a27617;
}

.mypage .line-btn:disabled {
  color: #a19a8d;
  cursor: default;
}

.mypage .text-btn {
  padding: 4px 0;
  border: 0;
  background: none;
  color: #a27617;
  font-size: 17px;
  font-weight: 600;
  cursor: pointer;
}

.mypage .text-btn:hover {
  text-decoration: underline;
}

.mypage .muted {
  margin: 0;
  color: #77736b;
  font-size: 17px;
  line-height: 1.7;
  word-break: keep-all;
}

.mypage .msg {
  margin: 14px 0 0;
  font-size: 16px;
}

.mypage .msg.danger {
  color: #a84b43;
}

.mypage .msg.ok {
  color: #3f7a4a;
}

.mypage .empty {
  padding: 44px 28px;
  border: 1px dashed #d5cebe;
  border-radius: 13px;
  background: #fffcf0;
  text-align: center;
}

.mypage .empty-title {
  margin: 0 0 10px;
  font-size: 20px;
  font-weight: 700;
  color: #545045;
}
</style>

<style scoped>
.mypage {
  min-height: 100vh;
  background: #f7f5f0;
}

.layout {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  gap: 40px;
  max-width: 1100px;
  margin: 0 auto;
  padding: 36px 32px 80px;
}

.side {
  position: sticky;
  top: 24px;
  align-self: start;
}

.leave-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 18px;
  padding: 9px 15px;
  border: 1px solid #ddd8d0;
  border-radius: 8px;
  background: #fff;
  color: #625c54;
  font-size: 15px;
  cursor: pointer;
}

.leave-btn:hover {
  border-color: #ffb800;
  color: #a27617;
}

.side-title {
  margin: 0 0 22px;
  font-size: clamp(22px, 1.7vw, 26px);
  font-weight: 900;
  letter-spacing: -0.05em;
  color: #545045;
}

.side-list {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.side-item {
  display: block;
  width: 100%;
  padding: 13px 16px;
  border: 0;
  border-left: 3px solid transparent;
  border-radius: 8px;
  background: none;
  color: #5a564d;
  font-size: 17px;
  text-align: left;
  cursor: pointer;
}

.side-item:hover {
  background: #f1efe8;
}

.side-item.on {
  border-left-color: #e8b400;
  background: #fff4cc;
  font-weight: 700;
  color: #545045;
}

.side-line {
  margin: 16px 0;
  border: 0;
  border-top: 1px solid #e4e0d8;
}

.side-item.danger {
  color: #a84b43;
  font-weight: 600;
}

.side-item.danger.on {
  border-left-color: #a84b43;
  background: #fbf0ef;
}

@media (max-width: 860px) {
  .layout {
    grid-template-columns: 1fr;
    gap: 22px;
    padding: 24px 16px 56px;
  }

  .side {
    position: static;
  }

  /* 좁은 화면에서는 메뉴를 가로로 눕혀 옆으로 넘긴다. */
  .side-list {
    display: flex;
    gap: 8px;
    overflow-x: auto;
  }

  .side-item {
    flex-shrink: 0;
    border-left: 0;
    border-bottom: 3px solid transparent;
  }

  .side-item.on {
    border-left: 0;
    border-bottom-color: #e8b400;
  }

  .side-item.danger.on {
    border-bottom-color: #a84b43;
  }
}
</style>
