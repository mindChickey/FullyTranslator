import { TranslateResultT } from "./types"

export function translate(srcLang: string, targetLang: string, text: string): Promise<TranslateResultT> {
  // return chromeTranslate(srcLang, targetLang, text)
  return new Promise((resolve) =>
    chrome.runtime.sendMessage({ kind: 'translate', targetLang, text }, resolve)
  )
}

export async function detectLanguage(text: string) {
  let result = await chrome.i18n.detectLanguage(text)
  if (!result || !result.isReliable || result.languages.length === 0) {
    return ""
  } else {
    const topLang = result.languages[0]
    return topLang.percentage > 50 ? topLang.language : ""
  }
}

export function shouldTranslate(srcLang: any, targetLang: any){
  if(typeof(srcLang) === 'string' && srcLang.length > 0){
    if(typeof(targetLang) === 'string' && targetLang.length > 0){
      return srcLang.split("-")[0] !== targetLang.split("-")[0]
    }
  }
  return true
}

export function getHost(url: string | undefined){
  if(url){
    let url1 = new URL(url)
    return url1.host
  } else {
    return ""
  }
}

const sentenceEnd = new Set(["。", "！", "？", "!", "?", "…"])
const closing = new Set(["”", "’", "\"", "'", "）", ")", "]", "】", "》", "」", "』", "〕", "〉", "］", "｝", "}"])

function periodEnds(text: string, i: number) {
  let j = i + 1
  while (j < text.length && closing.has(text[j])) j++
  return j === text.length || /\s/.test(text[j])
}

export function splitSentences(text: string): string[] {
  let sentences: string[] = []
  let start = 0
  const push = (end: number) => {
    let sentence = text.slice(start, end).trim()
    if (sentence) sentences.push(sentence)
  }
  let i = 0
  while (i < text.length) {
    let ch = text[i]
    if (ch === "\n" || ch === "\r") {
      push(i)
      i++
      start = i
      continue
    }
    if (!sentenceEnd.has(ch) && !(ch === "." && periodEnds(text, i))) {
      i++
      continue
    }
    let j = i + 1
    while (j < text.length && (sentenceEnd.has(text[j]) || text[j] === ".")) j++
    while (j < text.length && closing.has(text[j])) j++
    push(j)
    i = j
    start = j
  }
  push(text.length)
  return sentences
}