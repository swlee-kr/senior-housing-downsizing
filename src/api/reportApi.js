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

  const url = URL.createObjectURL(data)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}
