import { readFileSync, existsSync } from "fs"
import { join, dirname } from "path"
import { fileURLToPath } from "url"

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const AUTH_FILE = join(__dirname, ".auth.json")

const readAuth = () => {
  if (!existsSync(AUTH_FILE)) {
    return null
  }
  return JSON.parse(readFileSync(AUTH_FILE, "utf-8"))
}

export const usage = async () => {
  const authData = readAuth()
  if (!authData || !authData.token) {
    return {
      error: "未登录",
      windows: [],
    }
  }

  const response = await fetch("https://minekuai.cn/api/quota", {
    headers: {
      "Authorization": `Bearer ${authData.token}`,
      "Content-Type": "application/json",
    },
  })

  if (!response.ok) {
    return {
      error: `HTTP ${response.status}`,
      windows: [],
    }
  }

  const data = await response.json()

  return {
    plan: authData.level,
    user: {
      phone: authData.phone,
      level: authData.level,
    },
    until: data.expires_at,
    renew: null,
    balance: data.balance,
    fish_balance: data.fish_balance,
    error: null,
    windows: [],
    resets: {},
    signIn: null,
    actions: [],
  }
}
