// 麦块云（minekuai.cn）订阅插件入口。
// 模型元数据（limit.context / limit.output / tool_call / cost / free）在 config.js 声明。
import { PROVIDER, config } from "./config.js"
import { createAuth } from "./auth.js"
import { models } from "./provider.js"

export default {
  id: PROVIDER,
  server: async () => ({
    config,
    auth: createAuth(),
    provider: { id: PROVIDER, models },
  }),
}
