import { splitText, ttsUrl } from "./ttsAudio"

type Current = {
  utterance?: SpeechSynthesisUtterance
  audio?: HTMLAudioElement
  requestId?: string
  onEnd: () => void
  onFinish?: () => void
}

let current: Current | null = null
let timer: ReturnType<typeof setTimeout> | undefined

function clearTimer() {
  if (timer !== undefined) clearTimeout(timer)
  timer = undefined
}

function isExtensionRuntime() {
  return typeof chrome !== "undefined" && !!chrome.runtime?.id
}

function sendRuntime(message: any): boolean {
  if (!isExtensionRuntime()) return false
  try {
    chrome.runtime.sendMessage(message, () => void chrome.runtime.lastError)
    return true
  } catch {
    return false
  }
}

if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) {
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.kind !== "ttsEnded") return
    let item = current
    if (!item || item.requestId !== message.requestId) return
    current = null
    item.onEnd()
    item.onFinish?.()
  })
}

// Roxy 等 Chromium 衍生浏览器里 speechSynthesis 可能被指纹功能接管或没有可用语音
function speakWithAudio(text: string, lang: string, onEnd: () => void, onFinish?: () => void) {
  if (isExtensionRuntime()) {
    let requestId = Date.now().toString(36) + Math.random().toString(36).slice(2)
    current = { requestId, onEnd, onFinish }
    if (!sendRuntime({ kind: "ttsSpeak", requestId, text, lang })) {
      current = null
      onEnd()
    }
    return
  }
  let chunks = splitText(text)
  if (chunks.length === 0) {
    onEnd()
    return
  }
  let item: Current = { onEnd, onFinish }
  current = item
  let index = 0
  let next = () => {
    if (current !== item) return
    if (index >= chunks.length) {
      current = null
      onEnd()
      onFinish?.()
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

function speakWithWebSpeech(text: string, lang: string, onEnd: () => void, onFinish?: () => void): boolean {
  if (typeof SpeechSynthesisUtterance === "undefined") return false
  if (typeof speechSynthesis === "undefined" || typeof speechSynthesis.speak !== "function") return false
  let item: Current | undefined
  let started = false
  try {
    let utterance = new SpeechSynthesisUtterance(text)
    if (lang) utterance.lang = lang
    item = { utterance, onEnd, onFinish }
    let done = () => {
      if (current !== item) return
      clearTimer()
      current = null
      onEnd()
      onFinish?.()
    }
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
      speakWithAudio(text, lang, onEnd, onFinish)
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
    clearTimer()
    current = null
    try {
      speechSynthesis.cancel?.()
    } catch {}
    speakWithAudio(text, lang, onEnd, onFinish)
  }, 1000)
  return true
}

export function speak(text: string, lang: string, onEnd: () => void, onFinish?: () => void) {
  if (current) stopSpeaking()
  // detectLanguage returns "zh" without region; match the common voice code
  if (lang === "zh") lang = "zh-CN"
  if (speakWithWebSpeech(text, lang, onEnd, onFinish)) return
  speakWithAudio(text, lang, onEnd, onFinish)
}

export function pauseSpeaking() {
  if (current?.requestId) {
    sendRuntime({ kind: "ttsPause" })
    return
  }
  if (current?.audio) {
    current.audio.pause()
    return
  }
  try {
    speechSynthesis.pause?.()
  } catch {}
}

export function resumeSpeaking() {
  if (current?.requestId) {
    sendRuntime({ kind: "ttsResume" })
    return
  }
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
  if (prev?.requestId) {
    sendRuntime({ kind: "ttsStop" })
  } else if (prev?.audio) {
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
