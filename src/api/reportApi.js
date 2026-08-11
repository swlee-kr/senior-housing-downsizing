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
/**
 * 내려받지 않고 화면에서 볼 수 있게 PDF 를 그대로 가져온다.
 *
 * 파일과 이름을 함께 돌려준다 — 미리보기에서 "내려받기" 를 누를 때 같은 이름을 써야
 * 화면에서 본 것과 저장된 것이 어긋나지 않는다.
 */
export async function fetchReportPdf() {
  const res = await http.get('/api/reports/pdf', { responseType: 'blob' })
  return {
    blob: res.data,
    fileName: fileNameFrom(res.headers?.['content-disposition']) || '홀가분_다운사이징보고서.pdf',
  }
}

/** 이미 받아 둔 파일을 저장한다. 같은 것을 두 번 내려받지 않게 한다. */
export function saveBlob(blob, fileName) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}

export async function downloadReportPdf(fallbackName = '홀가분_다운사이징보고서.pdf') {
  const res = await http.get('/api/reports/pdf', { responseType: 'blob' })

  // link.download 이 서버 헤더를 덮어쓴다. 이름을 두 곳에서 정하면 어긋나므로
  // 서버가 보낸 이름을 그대로 쓴다. 날짜·시각이 붙어 있어 겹치지 않는다.
  const url = URL.createObjectURL(res.data)
  const link = document.createElement('a')
  link.href = url
  link.download = fileNameFrom(res.headers?.['content-disposition']) || fallbackName
  link.click()
  URL.revokeObjectURL(url)
}

/** Content-Disposition 의 filename*=UTF-8''... 를 읽는다. 없으면 null. */
function fileNameFrom(disposition) {
  if (!disposition) return null
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(disposition)
  if (encoded) {
    try {
      return decodeURIComponent(encoded[1])
    } catch {
      return null
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(disposition)
  return plain ? plain[1] : null
}

/**
 * 보고서를 소리로 들려줄 요약.
 *
 * PDF와 따로 부른다 — 종이만 받으려는 사람이 AI 응답(3~6초)을 기다릴 이유가 없다.
 * 서버가 요약을 못 만들면 204라서 본문이 비어 온다. 그때는 재생을 시작하지 않는다.
 */
export async function fetchReportNarration() {
  const { data } = await http.get('/api/reports/narration')
  return data?.summary ?? ''
}
