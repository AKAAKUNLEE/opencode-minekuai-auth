import { dirname, join } from "path"
import { fileURLToPath } from "url"

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

export const config = async () => {
  return {
    provider: {
      minekuai: {
        id: "minekuai",
        name: "麦块云",
        type: "openai",
        api: "https://minekuai.cn/v1",
        models: [
          {
            id: "deepseek-v4.1-flash-1017",
            name: "DeepSeek V4.1 Flash",
            context_limit: 256000,
            output_limit: 4096,
            cost_per_1k_input: 0.00001,
            cost_per_1k_output: 0.00003,
          },
        ],
        searches: false,
        passthrough: false,
        decide: false,
        disabled: false,
      },
    },
  }
}
