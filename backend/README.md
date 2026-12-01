# 집현전 백엔드

시니어 주거 다운사이징 서비스의 Spring MVC 기반 백엔드입니다.

## 개발 환경

- Java 17
- Spring Framework 5.3
- Maven
- MyBatis
- MySQL 8
- Servlet 4.0

## 로컬 실행 준비

1. 예시 설정을 복사합니다.

   ```bash
   cp src/main/resources/application.properties.example \
     src/main/resources/application.properties
   ```

2. `application.properties`의 데이터베이스와 JWT 값을 로컬 환경에 맞게 설정합니다.
3. Gmail SMTP를 사용할 경우 `GMAIL_USERNAME`, `GMAIL_APP_PASSWORD` 환경변수를 설정합니다.

실제 설정 파일과 환경변수 파일은 Git에서 제외됩니다. 비밀번호, JWT 비밀키, API 키를 저장소에 커밋하지 마세요.

## 실행 및 검증

```bash
mvn clean test
mvn jetty:run
```

기본 서버 주소는 `http://localhost:8080`입니다.
