
// @ts-ignore
import styleContent from "./style.css" with { type: "text" }
import { TranslateResultT } from "./types"
import { getTargetLangage } from "./config"
import { cacheTranslate } from "./cacheTranslate"
import { pauseSpeaking, resumeSpeaking, speak } from "./tts"
import { splitSentences } from "./utils"

export let elementMap = new Map<Element, Element>()

function makeSpeakButton(translateResult: TranslateResultT): HTMLButtonElement {
  let { srcText, srcLang } = translateResult
  let sentences = splitSentences(srcText)
  let index = 0
  let button = document.createElement("button")
  button.type = "button"
  button.className = "speak-btn"
  let state: "idle" | "speaking" | "paused" = "idle"
  const setState = (next: typeof state) => {
    state = next
    button.textContent = next === "idle" ? "Read" : next === "speaking" ? "Pause" : "Continue"
  }
  setState("idle")
  button.onclick = () => {
    if (state === "idle") {
      if (sentences.length === 0) return
      setState("speaking")
      speak(
        sentences[index],
        srcLang,
        () => setState("idle"),
        () => { index = (index + 1) % sentences.length }
      )
    } else if (state === "speaking") {
      pauseSpeaking()
      setState("paused")
    } else {
      resumeSpeaking()
      setState("speaking")
    }
  }
  return button
}

// shortcut: 宿主在 window 捕获阶段且早于 content script 注册的监听无法拦截
export function initWidgetIsolation() {
  let events = ["click", "pointerdown", "mousedown", "touchstart", "pointerup", "mouseup", "touchend", "dblclick"]
  for (let type of events) {
    window.addEventListener(type, (e) => {
      let target = e.target
      if (!(target instanceof Element) || !target.closest("translate-text, translate-fail")) return
      e.stopImmediatePropagation()
      if (type !== "click") return
      e.preventDefault()
      let actionEl = target.closest(".speak-btn, translate-fail")
      if (actionEl instanceof HTMLElement && typeof actionEl.onclick === "function") {
        actionEl.onclick.call(actionEl, e as MouseEvent)
      }
    }, true)
  }
}

function makeSuccElement(translateResult: TranslateResultT): Element {
  let { targetLines, isCache } = translateResult
  let element1 = document.createElement("translate-text")
  
  element1.textContent = targetLines.join("\n")
  element1.appendChild(makeSpeakButton(translateResult))
  if(isCache) element1.classList.add("cache")
  return element1
}

function makeErrorElement(element: Element, translateResult: TranslateResultT) {
  let element1 = document.createElement("translate-fail")
  element1.textContent = "Retranslate ↻"
  element1.onclick = async () => {
    let { srcText, srcLang } = translateResult
    let targetLang = await getTargetLangage()

    let translateResult1 = await cacheTranslate(srcLang, targetLang, srcText)
    let { succ, targetLines } = translateResult1
    if(succ){
      let element2 = makeSuccElement(translateResult1)
      elementMap.set(element, element2)
      element1.replaceWith(element2)
    }
  }
  return element1
}

export function makeElement(element: Element, translateResult: TranslateResultT){
  let { succ, targetLines } = translateResult
  if(succ){
    return makeSuccElement(translateResult)
  } else {
    return makeErrorElement(element, translateResult)
  }
}

export function makeLoadingElement(){
  let element1 = document.createElement("translate-loading")
  element1.setAttribute("aria-label", "Translating")
  return element1
}

export function initStyleElement(){
  let style = document.createElement("style")
  style.textContent = styleContent
  document.head.appendChild(style)
}