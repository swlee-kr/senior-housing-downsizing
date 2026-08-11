import { http } from "./http";

export default {
  /** 계산만 한다. 저장하지 않으므로 로그인 없이도 호출할 수 있다. */
  calculate(payload) {
    return http.post("/api/survey/calculate", payload).then((res) => res.data);
  },

  /**
   * 설문 답변과 계산 결과를 저장하고 설문을 마감한다. 로그인 필요.
   * 응답의 calculation은 calculate()가 주는 것과 같은 형태다.
   */
  submit(payload) {
    return http.post("/api/survey/submit", payload).then((res) => res.data);
  },

  /** 지금까지 낸 설문 이력. 최신순. 마이페이지에서 쓴다. */
  histories() {
    return http.get("/api/survey/histories").then((res) => res.data);
  },

  /** 보고서를 받아 간 기록. 최신순. */
  reports() {
    return http.get("/api/survey/reports").then((res) => res.data);
  },

  /** 지난 설문 하나. 남의 것이거나 없으면 404. */
  findById(surveyId) {
    return http.get(`/api/survey/detail/${surveyId}`).then((res) => res.data);
  },

  /** 가장 최근 완료 설문. 완료한 설문이 없으면 404. */
  findLatest(userId) {
    return http.get(`/api/survey/${userId}`).then((res) => res.data);
  },
};
