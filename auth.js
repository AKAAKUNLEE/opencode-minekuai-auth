import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs"
import { dirname, join } from "path"
import { fileURLToPath } from "url"

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const AUTH_FILE = join(__dirname, ".auth.json")

const ensureAuthDir = () => {
  const dir = dirname(AUTH_FILE)
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
}

export const auth = async (input, options) => {
  const { magpie } = input

  switch (input.action) {
    case "login": {
      const { phone, code } = magpie.option
      const response = await fetch("https://minekuai.cn/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ phone, code }),
      })

      if (!response.ok) {
        const error = await response.text()
        return {
          error,
          message: "登录失败，请检查手机号和验证码",
        }
      }

      const data = await response.json()
      ensureAuthDir()

      const authData = {
        token: data.token,
        phone: data.user_info.phone,
        level: data.user_info.level,
        fish_balance: data.user_info.fish_balance,
        created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      }

      writeFileSync(AUTH_FILE, JSON.stringify(authData, null, 2))

      return {
        success: true,
        message: "登录成功",
        user_info: data.user_info,
      }
    }

    case "logout": {
      if (existsSync(AUTH_FILE)) {
        writeFileSync(AUTH_FILE, JSON.stringify({}))
      }
      return {
        success: true,
        message: "已退出登录",
      }
    }

    case "status": {
      if (!existsSync(AUTH_FILE)) {
        return {
          authenticated: false,
          message: "未登录",
        }
      }

      const authData = JSON.parse(readFileSync(AUTH_FILE, "utf-8"))
      const now = new Date()
      const expiresAt = new Date(authData.expires_at)

      if (now > expiresAt) {
        return {
          authenticated: false,
          message: "Token 已过期，请重新登录",
          token_expired: true,
        }
      }

      return {
        authenticated: true,
        phone: authData.phone,
        level: authData.level,
        fish_balance: authData.fish_balance,
        token_expired: false,
      }
    }

    default:
      return {
        error: "unknown action",
        message: "未知操作",
      }
  }
}
