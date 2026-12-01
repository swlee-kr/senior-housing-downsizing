<div align="center">
  <img
    src="./frontend/src/assets/senior-downsizing-hero.png"
    width="280"
    alt="시니어 주거 다운사이징을 표현한 홀가분 서비스 이미지"
  />

  <h1>홀가(家)분</h1>

  <p><strong>부동산에 묶인 자산을 안전한 주거공간과 지속 가능한 노후 생활비로 연결합니다.</strong></p>
  <p>60세 이상 주택 보유자를 위한 주거 다운사이징·금융 의사결정 서비스</p>

  <p>
    <img src="https://img.shields.io/badge/Vue.js_3-4FC08D?style=flat-square&logo=vuedotjs&logoColor=white" alt="Vue.js 3" />
    <img src="https://img.shields.io/badge/Java_17-007396?style=flat-square&logo=openjdk&logoColor=white" alt="Java 17" />
    <img src="https://img.shields.io/badge/Spring_MVC-6DB33F?style=flat-square&logo=spring&logoColor=white" alt="Spring MVC" />
    <img src="https://img.shields.io/badge/MySQL_8-4479A1?style=flat-square&logo=mysql&logoColor=white" alt="MySQL 8" />
    <img src="https://img.shields.io/badge/BigQuery-669DF6?style=flat-square&logo=googlebigquery&logoColor=white" alt="Google BigQuery" />
    <img src="https://img.shields.io/badge/Prometheus-E6522C?style=flat-square&logo=prometheus&logoColor=white" alt="Prometheus" />
    <img src="https://img.shields.io/badge/Grafana-F46800?style=flat-square&logo=grafana&logoColor=white" alt="Grafana" />
  </p>

  <p>
    <a href="./docs/assets/holgabun-demo-720p.mp4"><strong>▶ 시연 영상</strong></a>
    &nbsp;·&nbsp;
    <a href="./docs/assets/holgabun-portfolio.pdf"><strong>📄 발표 자료 PDF</strong></a>
  </p>
</div>

## Why 홀가분?

60세 이상 가구는 자산의 상당 부분이 부동산에 편중되어 있지만, 매월 사용할 수 있는 노후 생활비는 부족할 수 있습니다. 기존 서비스는 매물 탐색, 세금 계산, 금융상품 비교가 서로 분리되어 있어 시니어 사용자가 전체 결과를 한 번에 판단하기 어렵습니다.

홀가분은 **현재 집을 매도하고 새 집을 매수한 뒤 실제로 남는 자금**을 계산하고, 안전한 매물 탐색부터 금융상품 구성과 결과 보고서까지 하나의 흐름으로 제공합니다.

| 확인한 문제 | 홀가분의 해결 방식 |
| --- | --- |
| 부동산 자산 편중과 생활비 부족 | 매도·매수 비용을 반영한 순가용자금 계산 |
| 매물·세금·금융정보의 분산 | 주거 선택과 자금 설계를 하나의 사용자 흐름으로 연결 |
| 복잡한 비교와 디지털 사용 부담 | 단계형 입력, 비교 근거, PDF·음성 요약 제공 |

> 문제 정의 근거: 2024 통계청 가계금융복지조사, 2025 KB골든라이프보고서

## Demo

<div align="center">
  <a href="./docs/assets/holgabun-demo-720p.mp4">
    <img src="./docs/assets/holgabun-demo-thumbnail.jpg" width="900" alt="홀가분 서비스 시연 영상 썸네일" />
  </a>
  <p><strong>이미지를 클릭하면 전체 시연 영상을 확인할 수 있습니다.</strong></p>
</div>

## Service Flow

```text
회원가입·로그인
    → 맞춤형 주거·자산 설문
    → 세금·대출·이사비를 반영한 순가용자금 계산
    → 안전·생활 편의·자산 안정 기준의 추천 매물 탐색
    → 관심 매물 비교·선택
    → 위험도와 운용기간에 맞는 금융상품 구성
    → 통합 결과 확인·PDF 보고서 다운로드
```

## Key Features

| 기능 | 설명 |
| --- | --- |
| 맞춤형 온보딩 | 현재 주거·자산·대출·희망 지역과 생활 우선순위를 단계별로 수집합니다. |
| 순가용자금 계산 | 양도소득세, 취득세, 중개보수, 대출 상환과 이사비를 반영해 실제 사용 가능한 금액을 계산합니다. |
| 데이터 기반 매물 탐색 | 공공 실거래·생활 인프라 데이터를 결합하고 안전·편의·자산 점수와 산정 근거를 제공합니다. |
| 관심 매물 비교 | 최대 3개 매물을 가격, 면적, 시설, 점수와 이사 후 여유자금 기준으로 비교합니다. |
| 안전 지향 금융상품 구성 | 위험등급 상한과 운용기간을 기준으로 금융상품을 구분하고 기간별 자금 로드맵을 제공합니다. |
| 통합 결과 보고서 | 주택 선택과 금융상품 구성 결과를 PDF로 저장하고 AI·TTS 요약으로 확인합니다. |
| 안전한 회원 관리 | 이메일 인증, 소셜 로그인, JWT Access Token과 HttpOnly Refresh Token 회전을 지원합니다. |
| 운영·분석 기반 | 운영 상태는 Grafana에서, 사용자·상품 분석은 BigQuery·Looker Studio에서 분리해 확인합니다. |

## Monitoring & Data Analytics

### 운영 모니터링

- Micrometer로 HTTP 요청량, 오류율, 응답시간과 JVM 메트릭 수집
- Prometheus와 MySQL Exporter로 애플리케이션·커넥션 풀·MySQL 상태 통합
- Grafana에서 Golden Signals, RED, USE 기준의 대시보드 구성
- 백엔드 중단, 5xx 오류율, p95 지연시간, HikariCP·MySQL 연결 포화 알림 구성
- 원본 URL이나 사용자 식별자 대신 Spring 라우트 패턴을 사용해 개인정보 노출과 고카디널리티 방지

### 데이터 분석 파이프라인

- 분석용 읽기 전용 계정으로 MySQL의 필요한 필드만 추출해 BigQuery에 증분 적재
- 임시 테이블 검증, PK 기준 MERGE와 워터마크 갱신으로 중복 적재 방지
- 매일 오전 2시에 사용자 조건·상품·선택 이력 데이터를 갱신
- Looker Studio에서 연령·자산·위험 선호별 금융상품 이용 패턴 시각화
- 분석 결과는 추천값에 직접 사용하지 않고 화면과 정보 제공 방식 개선을 위한 인사이트로 활용

> 현재 분석 화면은 합성 사용자 데이터로 파이프라인과 시각화 구조를 검증한 결과이며, 실제 고객 행동이나 인과관계로 일반화하지 않습니다.

## System Architecture

```mermaid
flowchart LR
    U["User"] --> F["Vue.js Web App"]
    F -->|"REST API"| B["Spring MVC Backend"]
    B -->|"MyBatis"| M[("MySQL")]

    M -->|"매일 증분 적재"| E["Analytics Pipeline"]
    E --> Q[("BigQuery")]
    Q --> L["Looker Studio"]

    B -->|"Micrometer"| P["Prometheus"]
    M --> X["MySQL Exporter"]
    X --> P
    P --> G["Grafana"]
    P --> A["Alertmanager"]
```

## Monorepo Structure

```text
senior-housing-downsizing/
├── frontend/       # Vue 3 사용자 화면과 주거·금융 의사결정 흐름
├── backend/        # Spring MVC API, 인증, 추천, 보고서, 분석·모니터링
├── database/       # MySQL 스키마, 증분 변경과 시드 데이터
└── docs/assets/    # 시연 영상, 발표 자료 PDF와 대표 이미지
```

각 폴더는 `PJT29-3team`의 원본 저장소 Git 이력을 유지한 채 하나의 포트폴리오 저장소로 통합했습니다. 실행과 환경변수 설정은 각 폴더의 README를 따릅니다.

## Tech Stack

| Layer | Stack |
| --- | --- |
| Frontend | Vue.js 3, Vite, Pinia, Vue Router, Axios, Bootstrap 5, Vitest |
| Backend | Java 17, Spring Framework 5.3, Spring MVC, MyBatis, Maven |
| Auth | JWT, HttpOnly Refresh Token, Kakao OAuth, Email Verification |
| Database | MySQL 8 |
| Data & Analytics | Google BigQuery, Looker Studio, MySQL → BigQuery 분석 파이프라인 |
| Monitoring | Micrometer, Prometheus, Grafana, Alertmanager, MySQL Exporter |
| Report | OpenHTMLToPDF, Generative AI, TTS |

## Original Repositories

| Repository | Description |
| --- | --- |
| [frontend](./frontend) · [원본](https://github.com/PJT29-3team/frontend) | Vue.js 기반 사용자 화면과 주거·금융 의사결정 흐름 |
| [backend](./backend) · [원본](https://github.com/PJT29-3team/backend) | Spring MVC 기반 API, 인증, 추천, 보고서, 데이터 파이프라인과 모니터링 |
| [database](./database) · [원본](https://github.com/PJT29-3team/database) | 홀가(家)분 서비스의 데이터베이스 스키마와 데이터 자원 |
