export type TranslatorT = 'google' | 'llm'

function storageKey(windowId: number) {
  return `translator:${windowId}`
}

export async function getTranslator(windowId: number | undefined): Promise<TranslatorT> {
  if (windowId === undefined) return 'google'
  let key = storageKey(windowId)
  let { [key]: translator } = await chrome.storage.session.get(key)
  return translator === 'llm' ? 'llm' : 'google'
}

export async function setTranslator(windowId: number, translator: TranslatorT) {
  await chrome.storage.session.set({ [storageKey(windowId)]: translator })
}

export async function clearTranslator(windowId: number) {
  await chrome.storage.session.remove(storageKey(windowId))
}
