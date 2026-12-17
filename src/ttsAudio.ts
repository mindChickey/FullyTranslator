export function splitText(text: string): string[] {
  let s = text.trim()
  let chunks: string[] = []
  while (s.length > 180) {
    let cut = 180
    for (let i = 180; i > 90; i--) {
      if (/[\s。！？；，、.!?,;]/.test(s[i - 1])) {
        cut = i
        break
      }
    }
    chunks.push(s.slice(0, cut))
    s = s.slice(cut).trim()
  }
  if (s) chunks.push(s)
  return chunks
}

export function ttsUrl(text: string, lang: string): string {
  let query = new URLSearchParams({ ie: "UTF-8", client: "gtx", tl: lang || "en", q: text })
  return "https://translate.googleapis.com/translate_tts?" + query.toString()
}
