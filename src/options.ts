import { stringify } from "yaml"
import { defaultConfig, parseConfig } from "./config"

let statusDiv = document.getElementById("status") as HTMLDivElement
let saveButton = document.getElementById("save") as HTMLButtonElement
let exportButton = document.getElementById("export") as HTMLButtonElement
let importButton = document.getElementById("import") as HTMLButtonElement
let fileInput = document.getElementById("file") as HTMLInputElement
let editor = document.getElementById("editor") as HTMLTextAreaElement

function showMessage(text: string, isErr: boolean): void {
  statusDiv.textContent = text
  statusDiv.className = `msg ${isErr ? 'error' : 'success'}`
}

async function saveConfig(): Promise<void> {
  let config
  try {
    config = parseConfig(editor.value)
  } catch (err) {
    showMessage((err as Error).message, true)
    return
  }
  await chrome.storage.local.set(config)
  showMessage('Configuration saved successfully.', false)
}

async function loadConfig() {
  let config = await chrome.storage.local.get(defaultConfig)
  editor.value = stringify(config)
}

function exportConfig(): void {
  let url = URL.createObjectURL(new Blob([editor.value], { type: 'text/yaml' }))
  let a = document.createElement('a')
  a.href = url
  a.download = 'config.yaml'
  a.click()
  URL.revokeObjectURL(url)
}

function importConfig(): void {
  fileInput.click()
}

async function onFileChange(): Promise<void> {
  let file = fileInput.files?.[0]
  if (!file) return
  editor.value = await file.text()
  fileInput.value = ''
  showMessage('File loaded. Click Save Changes to apply.', false)
}

document.addEventListener('DOMContentLoaded', () => {
  saveButton.onclick = saveConfig
  exportButton.onclick = exportConfig
  importButton.onclick = importConfig
  fileInput.onchange = onFileChange
  loadConfig()
})
