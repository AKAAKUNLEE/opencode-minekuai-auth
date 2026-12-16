import { readFileSync, writeFileSync, existsSync } from "fs"
import { join, dirname } from "path"
import { fileURLToPath } from "url"

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const TOKENS_FILE = join(__dirname, ".tokens.json")

const readTokens = () => {
  if (!existsSync(TOKENS_FILE)) {
    return []
  }
  return JSON.parse(readFileSync(TOKENS_FILE, "utf-8"))
}

const writeTokens = (tokens) => {
  writeFileSync(TOKENS_FILE, JSON.stringify(tokens, null, 2))
}

const loadAuth = () => {
  if (!existsSync(join(__dirname, ".auth.json"))) {
    return null
  }
  return JSON.parse(readFileSync(join(__dirname, ".auth.json"), "utf-8"))
}

export const createToken = async (name, channel) => {
  const authData = loadAuth()
  if (!authData || !authData.token) {
    throw new Error("请先登录")
  }

  try {
    const response = await fetch("https://minekuai.cn/api/token/create", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${authData.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name, channel }),
    })

    if (!response.ok) {
      const error = await response.text()
      throw new Error(`创建 Token 失败: HTTP ${response.status}: ${error}`)
    }

    const data = await response.json()
    return data
  } catch (e) {
    throw e
  }
}

export const listTokens = async () => {
  const tokens = readTokens()
  return { tokens }
}

export const deleteToken = async (id) => {
  const tokens = readTokens()
  const newTokens = tokens.filter((t) => t.id !== id)
  writeTokens(newTokens)
  return { success: true }
}

export const getToken = async (id) => {
  const tokens = readTokens()
  return { token: tokens.find((t) => t.id === id) }
}
