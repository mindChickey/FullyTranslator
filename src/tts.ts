type Current = {
  utterance?: SpeechSynthesisUtterance
  audio?: HTMLAudioElement
  onEnd: () => void
}

let current: Current | null = null
let timer: ReturnType<typeof setTimeout> | undefined

function clearTimer() {
  if (timer !== undefined) clearTimeout(timer)
  timer = undefined
}

function splitText(text: string) {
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

function ttsUrl(text: string, lang: string) {
  let query = new URLSearchParams({ ie: "UTF-8", client: "gtx", tl: lang || "en", q: text })
  return "https://translate.googleapis.com/translate_tts?" + query.toString()
}

// Roxy 等 Chromium 衍生浏览器里 speechSynthesis 可能被指纹功能接管或没有可用语音
function speakWithAudio(text: string, lang: string, onEnd: () => void) {
  let chunks = splitText(text)
  if (chunks.length === 0) {
    onEnd()
    return
  }
  let item: Current = { onEnd }
  current = item
  let index = 0
  let next = () => {
    if (current !== item) return
    if (index >= chunks.length) {
      current = null
      onEnd()
      return
    }
    let audio = new Audio(ttsUrl(chunks[index++], lang))
    item.audio = audio
    audio.onended = next
    audio.onerror = next
    audio.play().catch(next)
  }
  next()
}

function speakWithWebSpeech(text: string, lang: string, onEnd: () => void): boolean {
  if (typeof SpeechSynthesisUtterance === "undefined") return false
  if (typeof speechSynthesis === "undefined" || typeof speechSynthesis.speak !== "function") return false
  let item: Current | undefined
  try {
    let utterance = new SpeechSynthesisUtterance(text)
    if (lang) utterance.lang = lang
    item = { utterance, onEnd }
    let done = () => {
      if (current !== item) return
      clearTimer()
      current = null
      onEnd()
    }
    let started = false
    utterance.onstart = () => {
      started = true
      clearTimer()
    }
    utterance.onend = done
    utterance.onerror = () => {
      if (current !== item) return
      clearTimer()
      current = null
      try {
        speechSynthesis.cancel?.()
      } catch {}
      speakWithAudio(text, lang, onEnd)
    }
    current = item
    speechSynthesis.speak(utterance)
  } catch {
    if (item && current === item) current = null
    return false
  }
  if (current !== item) return true
  timer = setTimeout(() => {
    if (current !== item || started) return
    let speaking = false
    try {
      speaking = !!speechSynthesis.speaking
    } catch {}
    if (speaking) return
    clearTimer()
    current = null
    try {
      speechSynthesis.cancel?.()
    } catch {}
    speakWithAudio(text, lang, onEnd)
  }, 1000)
  return true
}

export function speak(text: string, lang: string, onEnd: () => void) {
  if (current) stopSpeaking()
  // detectLanguage returns "zh" without region; match the common voice code
  if (lang === "zh") lang = "zh-CN"
  if (speakWithWebSpeech(text, lang, onEnd)) return
  speakWithAudio(text, lang, onEnd)
}

export function pauseSpeaking() {
  if (current?.audio) {
    current.audio.pause()
    return
  }
  try {
    speechSynthesis.pause?.()
  } catch {}
}

export function resumeSpeaking() {
  if (current?.audio) {
    current.audio.play().catch(() => {})
    return
  }
  try {
    speechSynthesis.resume?.()
  } catch {}
}

export function stopSpeaking() {
  let prev = current
  current = null
  clearTimer()
  if (prev?.audio) {
    prev.audio.onended = null
    prev.audio.onerror = null
    prev.audio.pause()
    prev.audio.src = ""
  } else if (prev) {
    try {
      speechSynthesis.cancel?.()
    } catch {}
  }
  prev?.onEnd()
}
