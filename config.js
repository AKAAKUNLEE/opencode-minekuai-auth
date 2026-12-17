// 供应商与静态模型声明。模型元数据来自 GET /app/llm/models/public 实测结果。
import { API_BASE } from "./api.js"

export const PROVIDER = "minekuai"
export const DISPLAY_NAME = "麦块云"

// capabilities 为空：该模型不支持工具调用，也不会推理。
export const STATIC_MODELS = {
  "deepseek-v4.1-flash-1017": {
    name: "DeepSeek V4.1 Flash 1017",
    id: "deepseek-v4.1-flash-1017",
    limit: { context: 200000, output: 32768 },
    tool_call: false,
    modalities: { input: ["text"], output: ["text"] },
    cost: { input: 0, output: 0 },
    free: true,
    tag: "deepseek",
  },
}

// 一律用 ??= 追加，绝不覆盖用户已有的同名供应商配置。
export async function config(cfg) {
  cfg.provider ??= {}
  cfg.provider[PROVIDER] ??= {
    name: DISPLAY_NAME,
    npm: "@ai-sdk/openai-compatible",
    api: API_BASE,
    models: STATIC_MODELS,
  }
}

/** 把 /app/llm/models/public 的一条记录映射成 magpie 模型对象。 */
export function modelFrom(m) {
  const code = m && (m.code || m.id)
  if (!code) return null
  const capabilities = Array.isArray(m.capabilities) ? m.capabilities : []
  const context = Number(m.contextWindow) || Number(m.maxInputTokens) || 128000
  const output = Number(m.maxOutput) || 32768
  const prices = [m.inputPrice, m.cacheReadPrice, m.cacheWritePrice, m.outputPrice, m.perRequestPrice].map((v) =>
    Number(v) || 0,
  )
  const free = prices.every((v) => v === 0)
  const model = {
    name: m.name || code,
    id: code,
    limit: { context, output },
    tool_call: capabilities.includes("tool_call") || capabilities.includes("function_calling"),
    cost: { input: 0, output: 0 },
    free,
  }
  if (Array.isArray(capabilities) && capabilities.includes("vision")) {
    model.modalities = { input: ["text", "image"], output: ["text"] }
  }
  if (typeof m.vendor === "string" && m.vendor) model.tag = m.vendor.slice(0, 16)
  return model
}
