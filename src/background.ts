import { defaultConfig, reverseOpen } from "./config"
import { gemmaTranslate } from "./gemmaTranslate"
import { sendTurnMessage } from "./sendMessage"
import { clearTranslator, getTranslator } from "./translator"
import { TranslateResultT } from "./types"
import { getHost } from "./utils"

async function googleTranslate(tl: string, text: string): Promise<TranslateResultT> {
  const args = { client: "gtx", hl: tl, sl: "auto", tl, q: text, dj: "1" }
  const query = new URLSearchParams(args)
  const url = "https://translate.googleapis.com/translate_a/single?dt=t&dt=bd&dt=qc&dt=rm&dt=ex&" + query.toString()
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: { 
        Accept: "text/html,application/xhtml+xml,application/xmlq=0.9,*/*q=0.8",
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0 Win64 x64) AppleWebKit/537.36'
      }
    })
    const t = await res.json()
    let srcLang = t.src
    let targetLines =  t.sentences.map((s: { trans: string }) => s.trans).filter((s: string) => s)
    return { succ: true, srcLang, srcText: text, targetLines, isCache: false }
  } catch(err: any){
    return { succ: false, srcLang: "", srcText: text, targetLines: [err.toString()], isCache: false }
  }
}

chrome.runtime.onInstalled.addListener((details) => {
  chrome.storage.local.set(defaultConfig)
  chrome.contextMenus.create({
    id: "translatePage",
    title: "translate page",
  })
})

async function turn(){
  let [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if(!tab) return
  let host = getHost(tab.url)
  let open = await reverseOpen(host)
  await sendTurnMessage(tab, open)
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "translatePage"){
    turn()
  }
})

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command === "run-translate"){
    turn()
  }
})


chrome.windows.onRemoved.addListener((windowId) => {
  clearTranslator(windowId)
})

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.kind === 'translate') {
    async function f() {
      let { srcLang, targetLang, text } = request
      let translator = await getTranslator(sender.tab?.windowId)
      const res = translator === 'llm'
        ? await gemmaTranslate(srcLang, targetLang, text)
        : await googleTranslate(targetLang, text)
      sendResponse(res)
    }
    f()
  }
  return true
})