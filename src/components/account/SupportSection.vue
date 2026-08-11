<script setup>
import { ref } from 'vue'
import { FAQS, NOTICES, POLICIES } from '@/constants/support'

/** null | 'notice' | 'faq' | 'policy' */
const openModal = ref(null)
/** 펼친 FAQ 질문. 시니어 화면이라 처음엔 모두 펼쳐 둔다. */
const closedFaq = ref(new Set())

function toggleFaq(question) {
  const next = new Set(closedFaq.value)
  next.has(question) ? next.delete(question) : next.add(question)
  closedFaq.value = next
}

function isOpen(question) {
  return !closedFaq.value.has(question)
}
</script>

<template>
  <section class="panel">
    <h2 class="panel-title">고객센터</h2>

    <div class="menu-grid">
      <button type="button" class="menu-item" @click="openModal = 'notice'">
        공지사항 <span aria-hidden="true">›</span>
      </button>
      <button type="button" class="menu-item" @click="openModal = 'faq'">
        자주 묻는 질문 <span aria-hidden="true">›</span>
      </button>
      <button type="button" class="menu-item" @click="openModal = 'policy'">
        약관 / 정책 <span aria-hidden="true">›</span>
      </button>
    </div>

    <div class="call-card">
      <div>
        <p class="call-title">궁금한 점이 있으신가요?</p>
        <p class="call-sub">평일 09:00 - 18:00 · 상담원과 바로 통화할 수 있어요</p>
      </div>
      <a class="call-btn" href="tel:15880000">📞 전화 상담 연결</a>
    </div>
  </section>

  <div v-if="openModal" class="backdrop" @click.self="openModal = null">
    <div class="modal" role="dialog" aria-modal="true">
      <header class="modal-head">
        <h3>
          {{ openModal === 'notice' ? '공지사항' : openModal === 'faq' ? '자주 묻는 질문' : '약관 및 정책' }}
        </h3>
        <button type="button" class="close" aria-label="닫기" @click="openModal = null">✕</button>
      </header>

      <div class="modal-body">
        <ul v-if="openModal === 'notice'" class="notice-list">
          <li v-for="notice in NOTICES" :key="notice.title">
            <span v-if="notice.required" class="req">필수</span>
            <span class="notice-title">{{ notice.title }}</span>
            <span class="notice-date">{{ notice.date }}</span>
          </li>
        </ul>

        <div v-else-if="openModal === 'faq'" class="faq">
          <section v-for="group in FAQS" :key="group.group" class="faq-group">
            <h4>{{ group.group }}</h4>
            <div v-for="item in group.items" :key="item.q" class="faq-item">
              <button type="button" class="faq-q" @click="toggleFaq(item.q)">
                <span class="badge">Q</span>
                <span class="faq-text">{{ item.q }}</span>
                <span class="chevron" aria-hidden="true">{{ isOpen(item.q) ? '⌃' : '⌄' }}</span>
              </button>
              <p v-if="isOpen(item.q)" class="faq-a">
                <span class="badge dark">A</span>
                <span class="faq-text">{{ item.a }}</span>
              </p>
            </div>
          </section>
        </div>

        <ul v-else class="policy-list">
          <li v-for="policy in POLICIES" :key="policy.title">
            <span class="policy-body">
              <span class="policy-title">
                {{ policy.title }}
                <span v-if="policy.current" class="badge-now">현재 적용중</span>
              </span>
              <span class="policy-sub">
                시행일자 {{ policy.date }}<span v-if="policy.note"> · {{ policy.note }}</span>
              </span>
            </span>
            <span class="chevron" aria-hidden="true">›</span>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<style scoped>
.menu-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-bottom: 28px;
}

.menu-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 22px;
  border: 1px solid #e5e0d4;
  border-radius: 12px;
  background: #fff;
  color: #1a1a1a;
  font-size: 18px;
  font-weight: 600;
  cursor: pointer;
}

.menu-item:hover {
  border-color: #b8930a;
  background: #fffdf7;
}

.call-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 22px 24px;
  border-radius: 14px;
  background: #f7d774;
}

.call-title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: #3d2f00;
}

.call-sub {
  margin: 6px 0 0;
  font-size: 15px;
  color: #6b5a1e;
  word-break: keep-all;
}

.call-btn {
  flex-shrink: 0;
  padding: 13px 20px;
  border-radius: 10px;
  background: #fff;
  color: #3d2f00;
  font-size: 16px;
  font-weight: 700;
  text-decoration: none;
}

.backdrop {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(25, 30, 36, 0.5);
}

.modal {
  display: flex;
  flex-direction: column;
  width: min(620px, 100%);
  max-height: min(78vh, 720px);
  border-radius: 16px;
  background: #fff;
  overflow: hidden;
}

.modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 22px 24px;
  border-bottom: 1px solid #f0ece2;
}

.modal-head h3 {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: #1a1a1a;
}

.close {
  width: 36px;
  height: 36px;
  border: 1px solid #e5e0d4;
  border-radius: 10px;
  background: #fff;
  font-size: 15px;
  cursor: pointer;
}

.modal-body {
  padding: 8px 24px 24px;
  overflow-y: auto;
}

.notice-list,
.policy-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.notice-list li {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 0;
  border-bottom: 1px solid #f4f1ea;
}

.req {
  flex-shrink: 0;
  padding: 4px 9px;
  border-radius: 6px;
  background: #f0e5c4;
  color: #6b5a1e;
  font-size: 13px;
  font-weight: 700;
}

.notice-title {
  flex: 1;
  min-width: 0;
  font-size: 16px;
  color: #1a1a1a;
  word-break: keep-all;
}

.notice-date {
  flex-shrink: 0;
  font-size: 14px;
  color: #a8a29a;
}

.faq-group + .faq-group {
  margin-top: 22px;
  padding-top: 22px;
  border-top: 1px solid #f4f1ea;
}

.faq-group h4 {
  margin: 0 0 10px;
  font-size: 15px;
  font-weight: 700;
  color: #8a857d;
}

.faq-item + .faq-item {
  margin-top: 6px;
}

.faq-q {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  padding: 10px 0;
  border: 0;
  background: none;
  text-align: left;
  cursor: pointer;
}

.faq-a {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin: 0 0 10px;
  padding-left: 0;
}

.badge {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  border-radius: 6px;
  background: #f0ece2;
  color: #6b6660;
  font-size: 13px;
  font-weight: 700;
}

.badge.dark {
  background: #3f3b34;
  color: #fff;
}

.faq-text {
  flex: 1;
  min-width: 0;
  font-size: 16px;
  line-height: 1.6;
  color: #1a1a1a;
  word-break: keep-all;
}

.faq-q .faq-text {
  font-weight: 600;
}

.faq-a .faq-text {
  color: #4a453e;
}

.chevron {
  flex-shrink: 0;
  color: #a8a29a;
}

.policy-list li {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 18px 0;
  border-bottom: 1px solid #f4f1ea;
}

.policy-body {
  display: grid;
  gap: 5px;
  flex: 1;
  min-width: 0;
}

.policy-title {
  font-size: 17px;
  font-weight: 600;
  color: #1a1a1a;
  word-break: keep-all;
}

.badge-now {
  margin-left: 8px;
  padding: 3px 9px;
  border-radius: 6px;
  background: #e9eee2;
  color: #5c6b45;
  font-size: 13px;
  font-weight: 600;
}

.policy-sub {
  font-size: 14px;
  color: #a8a29a;
}

@media (max-width: 620px) {
  .menu-grid {
    grid-template-columns: 1fr;
  }

  .call-btn {
    width: 100%;
    text-align: center;
  }
}
</style>
