import { readFileSync, existsSync } from "fs"
import { join, dirname } from "path"
import { fileURLToPath } from "url"

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const AUTH_FILE = join(__dirname, ".auth.json")

const loadAuth = () => {
  if (!existsSync(AUTH_FILE)) {
    return null
  }
  return JSON.parse(readFileSync(AUTH_FILE, "utf-8"))
}

export const convert = async () => {
  const authData = loadAuth()
  if (!authData || !authData.token) {
    return {
      outcome: "failed",
      message: "请先登录",
    }
  }

  try {
    // 兑换额度：10 鱼币 = 5000万 Token
    const response = await fetch("https://minekuai.cn/api/convert", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${authData.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ amount: 50000000 }),
    })

    if (!response.ok) {
      return {
        outcome: "failed",
        message: `兑换失败: HTTP ${response.status}`,
      }
    }

    const data = await response.json()
    return {
      outcome: "success",
      message: "兑换成功",
      balance_after: data.balance_after,
    }
  } catch (e) {
    return {
      outcome: "failed",
      message: `兑换失败: ${e.message}`,
    }
  }
}
