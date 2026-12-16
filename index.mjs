import { tool } from "@opencode-ai/plugin"
import { config } from "./config.js"
import { auth } from "./auth.js"
import { providerModels } from "./provider.js"
import { usage } from "./usage.js"
import { refresh } from "./refresh.js"
import { checkin } from "./checkin.js"
import { convert } from "./convert.js"
import { createToken, listTokens, deleteToken, getToken } from "./token.js"

export default {
  id: "minekuai",
  name: "麦块云",
  server: async (input, options) => {
    switch (input.type) {
      case "config":
        return config()
      case "auth":
        return auth(input, options)
      case "provider.models":
        return providerModels()
      case "usage":
        return usage()
      case "refresh":
        return refresh()
      case "checkin":
        return checkin()
      case "convert":
        return convert()
      default:
        return { error: "unknown hook" }
    }
  },
  tool: {
    balance: tool({
      description: "查余额",
      args: {},
      async execute() {
        return { content: [] }
      },
    }),
    checkin: tool({
      description: "每日签到",
      args: {},
      async execute() {
        return { content: [] }
      },
    }),
    convert: tool({
      description: "兑换额度",
      args: {},
      async execute() {
        return { content: [] }
      },
    }),
  },
}
