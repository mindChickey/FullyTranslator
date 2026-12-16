
# 介绍
  这是一个 chrome 扩展， 用于全页翻译

# 设计要点
  有缓存，初次翻译的用浅绿色背景，有缓存的用浅蓝色背景
  如果语句本身就是目标语言，不需要翻译
  调用翻译API，可能有跨域问题，所以在 background 脚本中进行
  翻译 API 有 google translate， chrome translate, 本地大模型（目前）
  当页面新增元素，也会新增翻译
  朗读优先使用浏览器 Web Speech API，不可用或失败时回退到 Google TTS 音频，朗读译文块对应的原文，在 content script 中直接调用，不需要 API Key 和 background 请求
  状态只保存在本地
  在 options 页用 YAML 编辑，支持导入/导出 config.yaml；保存后需手动刷新页面生效

# 配置
  language: 目标语言
  openMap: 自动启动翻译的域名表
  ruleMap: 对于每个网站的规则表，默认在 defaultRuleMap.ts, 如果没有，则使用 commonSelectors
