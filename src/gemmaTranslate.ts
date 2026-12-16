import { TranslateResultT } from "./types"

const CHAT_URL = "http://mac.local:11434/api/chat"
const MODEL = "translategemma:4b"

function languageName(code: string){
  if(code === "zh-TW") return "Traditional Chinese"
  if(code === "zh" || code === "zh-CN" || code.startsWith("zh-")) return "Chinese"
  try {
   // let name = new Intl.DisplayNames(["en"], { type: "language" }).of(code)
   // if(name) return name
    return "English"
  } catch {}
  return code
}

function systemPrompt(srcLang: string, targetLang: string){
  let target = languageName(targetLang || "zh-CN")
  if(srcLang){
    let src = languageName(srcLang)
    return `Translate the user text from ${src} into ${target} accurately. Output only the translation.`
  }
  return `Translate the user text into ${target} accurately. Output only the translation.`
}

function splitSentences(text: string): string[] {
  if (!text) return []
  const separator = /(?<=[。！？!?…]|\.\s+|\n+)\s*/

  let text0 = text.split(separator)
  let text1 = text0.map(s => s.trim())
  let text2 = text1.filter(s => s.length > 0)
  return text2
}

async function translateText(srcLang: string, targetLang: string, text: string) {
  let res = await fetch(CHAT_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      stream: false,
      messages: [
        { role: "system", content: systemPrompt(srcLang, targetLang) },
        { role: "user", content: text }
      ]
    })
  })
  if(!res.ok){
    let detail = (await res.text()).trim()
    if(!detail && res.status === 502){
      detail = "empty body; the request was probably sent through the system proxy"
    }
    throw new Error(`translate request failed: ${res.status} ${detail}`)
  }
  let data = await res.json()
  let content = data?.message?.content
  if(typeof content !== "string" || content.trim().length === 0){
    throw new Error("translate response missing message.content")
  }
  return splitSentences(content)
}

let queue: Promise<void> = Promise.resolve()

export function gemmaTranslate(srcLang: string, targetLang: string, text: string): Promise<TranslateResultT> {
  let job = queue.then(() => gemmaTranslateOne(srcLang, targetLang, text))
  queue = job.then(() => {}, () => {})
  return job
}

async function gemmaTranslateOne(srcLang: string, targetLang: string, text: string): Promise<TranslateResultT> {
  try {
    console.log("start translateText")
    let r = await translateText(srcLang, targetLang, text)
    console.log("end translateText")
    console.log("gemmaTranslate", srcLang, targetLang, text, r)
    return { succ: true, srcLang, srcText: text, targetLines: r, isCache: false }
  } catch(err: any){
    let msg = `FullyTranslator: srcLang: ${srcLang}, targetLang: ${targetLang}, text: ${text}`
    console.log(msg, err)
    return { succ: false, srcLang, srcText: text, targetLines: [err.toString()], isCache: false }
  }
}
