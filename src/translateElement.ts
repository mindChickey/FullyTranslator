import { cacheTranslate } from "./cacheTranslate"
import { getTargetLangage } from "./config"
import { elementMap, makeElement, makeLoadingElement } from "./makeElement"
import { stopSpeaking } from "./tts"
import { detectLanguage, shouldTranslate } from "./utils"

const pending = new Map<Element, symbol>()
const loadingMap = new Map<Element, Element>()

async function translateAndPush(element: Element, srcLang: any, targetLang: string, srcText: string, token: symbol) {
  if (!shouldTranslate(srcLang, targetLang)) return
  if (pending.get(element) !== token) return

  let loading = makeLoadingElement()
  loadingMap.set(element, loading)
  element.appendChild(loading)
  try {
    let translateResult = await cacheTranslate(srcLang, targetLang, srcText)
    if (pending.get(element) !== token) return
    if(translateResult.srcLang !== targetLang){
      let element1 = makeElement(element, translateResult)
      elementMap.set(element, element1)
      element.appendChild(element1)
    }
  } finally {
    if (loadingMap.get(element) === loading) loadingMap.delete(element)
    loading.remove()
  }
}

async function handleElement(element: Element, token: symbol) {
  let srcText = element instanceof HTMLElement ? element.innerText : element.textContent
  if(typeof srcText !== 'string') return
  if(srcText.trim().length === 0) return

  let srcLang = await detectLanguage(srcText)
  let targetLang = await getTargetLangage()

  await translateAndPush(element, srcLang, targetLang, srcText, token)
}

export async function translateElement(element: Element): Promise<void> {
  if (elementMap.has(element) || pending.has(element)) return
  let token = Symbol()
  pending.set(element, token)
  try {
    await handleElement(element, token)
  } catch(err){
    console.log("translateElement:", err)
  } finally {
    if (pending.get(element) === token) pending.delete(element)
  }
}

export function clearAll(){
  stopSpeaking()
  for (const el of elementMap.values()) {
    el.remove()
  }
  elementMap.clear()
  for (const el of loadingMap.values()) {
    el.remove()
  }
  loadingMap.clear()
  pending.clear()
}