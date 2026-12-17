import { splitText, ttsUrl } from "./ttsAudio"

type Item = {
  tabId: number
  requestId: string
  lang: string
  chunks: string[]
  index: number
  audio?: HTMLAudioElement
}

let current: Item | null = null

function notify(item: Item) {
  try {
    chrome.runtime.sendMessage(
      { kind: "ttsAudioEnded", tabId: item.tabId, requestId: item.requestId },
      () => void chrome.runtime.lastError,
    )
  } catch {}
}

function cleanupAudio(item: Item) {
  if (!item.audio) return
  item.audio.onended = null
  item.audio.onerror = null
  item.audio.pause()
  item.audio.src = ""
  item.audio = undefined
}

function finish(item: Item) {
  if (current !== item) return
  current = null
  cleanupAudio(item)
  notify(item)
}

function stop(item: Item | null) {
  if (!item) return
  if (current === item) current = null
  cleanupAudio(item)
  notify(item)
}

function playNext(item: Item) {
  if (current !== item) return
  if (item.index >= item.chunks.length) {
    finish(item)
    return
  }
  let audio = new Audio(ttsUrl(item.chunks[item.index++], item.lang))
  item.audio = audio
  audio.onended = () => playNext(item)
  audio.onerror = () => playNext(item)
  audio.play().catch(() => playNext(item))
}

function speak(tabId: number, requestId: string, text: string, lang: string) {
  stop(current)
  let chunks = splitText(text)
  let item: Item = { tabId, requestId, lang, chunks, index: 0 }
  if (chunks.length === 0) {
    notify(item)
    return
  }
  current = item
  playNext(item)
}

chrome.runtime.onMessage.addListener((request) => {
  if (request?.kind === "ttsAudioSpeak") {
    speak(request.tabId, request.requestId, request.text, request.lang)
  } else if (request?.kind === "ttsAudioControl") {
    if (!current || current.tabId !== request.tabId) return
    if (request.action === "ttsPause") {
      current.audio?.pause()
    } else if (request.action === "ttsResume") {
      current.audio?.play().catch(() => {})
    } else if (request.action === "ttsStop") {
      stop(current)
    }
  }
})
