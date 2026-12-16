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

export const checkin = async () => {
  const authData = loadAuth()
  if (!authData || !authData.token) {
    return {
      outcome: "failed",
      message: "请先登录",
    }
  }

  try {
    const response = await fetch("https://minekuai.cn/api/checkin", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${authData.token}`,
        "Content-Type": "application/json",
      },
    })

    if (!response.ok) {
      return {
        outcome: "failed",
        message: `签到失败: HTTP ${response.status}`,
      }
    }

    const data = await response.json()
    if (data.success) {
      return {
        outcome: "claimed",
        message: `签到成功，获得 ${data.fish_amount} 鱼币`,
        fish_amount: data.fish_amount,
        consecutive_days: data.consecutive_days,
      }
    }

    return {
      outcome: "done",
      message: "今日已签到",
    }
  } catch (e) {
    return {
      outcome: "failed",
      message: `签到失败: ${e.message}`,
    }
  }
}
