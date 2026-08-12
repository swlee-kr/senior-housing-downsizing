import { http } from '@/api/http'

/**
 * 다운사이징 보고서 PDF.
 *
 * 서버가 설문·관심매물·관심상품을 읽어 만든다. 보낼 값이 없다 —
 * 프론트가 금액을 보내면 그건 PDF 위조다.
 *
 * `window.location.href` 로 받으면 안 된다. 인증이 Authorization 헤더에 실리는데
 * 브라우저가 직접 거는 요청에는 그 헤더가 안 붙어 401 이 난다. axios 로 받아야
 * 인터셉터가 토큰을 붙여 준다.
 */
export async function downloadReportPdf(fileName = '다운사이징_보고서.pdf') {
  const { data } = await http.get('/api/reports/pdf', { responseType: 'blob' })

  // 실패도 200 으로 온다 — 서버가 거래를 끊지 않고 사유를 본문에 싣는다.
  // 성공은 application/pdf, 실패는 application/json 이라 타입만 보면 갈라진다.
  if (data.type?.includes('application/json')) {
    const { errorCode, message } = JSON.parse(await data.text())
    throw Object.assign(new Error(message), { errorCode })
  }

  const url = URL.createObjectURL(data)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}

/**
 * 보고서를 소리로 들려줄 요약.
 *
 * PDF와 따로 부른다 — 종이만 받으려는 사람이 AI 응답(3~6초)을 기다릴 이유가 없다.
 * 서버가 요약을 못 만들면 204라서 본문이 비어 온다. 그때는 재생을 시작하지 않는다.
 */
export async function fetchReportNarration() {
  const { data } = await http.get('/api/reports/narration')
  // PDF 와 같다 — 실패도 200 + JSON 으로 온다. 사유를 안 꺼내면 "잠시 뒤에 다시" 만 남는다.
  if (data?.errorCode) {
    throw Object.assign(new Error(data.message), { errorCode: data.errorCode })
  }
  return data?.summary ?? ''
}
