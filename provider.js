// 按账号列模型：拉 /app/llm/models/public，失败一律回退到配置里的静态列表。
import { publicModels } from "./api.js"
import { modelFrom } from "./config.js"

export async function models(provider) {
  try {
    const list = await publicModels()
    if (!Array.isArray(list) || list.length === 0) return provider.models
    const out = {}
    for (const item of list) {
      const model = modelFrom(item)
      if (model) out[model.id] = model
    }
    return Object.keys(out).length > 0 ? out : provider.models
  } catch {
    return provider.models
  }
}
