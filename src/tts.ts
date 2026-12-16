type Current = {
  utterance: SpeechSynthesisUtterance
  onEnd: () => void
}

let current: Current | null = null

export function speak(text: string, lang: string, onEnd: () => void) {
  stopSpeaking()
  let utterance = new SpeechSynthesisUtterance(text)
  // detectLanguage returns "zh" without region; match the common voice code
  if (lang === "zh") lang = "zh-CN"
  if (lang) utterance.lang = lang
  current = { utterance, onEnd }
  let done = () => {
    if (current?.utterance !== utterance) return
    current = null
    onEnd()
  }
  utterance.onend = done
  utterance.onerror = done
  speechSynthesis.speak(utterance)
}

export function pauseSpeaking() {
  speechSynthesis.pause()
}

export function resumeSpeaking() {
  speechSynthesis.resume()
}

export function stopSpeaking() {
  let prev = current
  current = null
  speechSynthesis.cancel()
  prev?.onEnd()
}
