// 麦块云 HTTP 客户端：统一处理 clientid 头、Bearer 鉴权与 {code,msg,data} 包。
// 响应包 code !== 200 或 HTTP 401 视为登录失效（与网页前端 yk() 的判定一致）。

export const SITE = "https://minekuai.cn"
// 推理基地址：2026-12 起从 minekuai.cn/v1 迁到 ai-api.minekuai.cn/v1（旧地址返回 410 endpoint_moved）。
export const LLM_BASE = "https://ai-api.minekuai.cn/v1"
export const CLIENT_ID = "428a8310cd442757ae699df5d894f051"
export const UA = "opencode-minekuai-auth/1.1.1"

export class MinekuaiError extends Error {
  constructor(code, message, extra = {}) {
    super(message)
    this.name = "MinekuaiError"
    this.code = code
    if (extra.reason !== undefined) this.reason = extra.reason
    if (extra.signIn !== undefined) this.signIn = extra.signIn
  }
}

function buildUrl(path, query) {
  const target = new URL(path.startsWith("http") ? path : SITE + path)
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") continue
    target.searchParams.set(key, String(value))
  }
  return target.toString()
}

function combineSignals(signal, timeoutMs) {
  const list = []
  if (signal) list.push(signal)
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
    list.push(AbortSignal.timeout(timeoutMs))
  }
  if (list.length === 0) return undefined
  if (list.length === 1) return list[0]
  if (typeof AbortSignal.any === "function") return AbortSignal.any(list)
  return list[0]
}

/**
 * 调用 /app/* 接口，返回响应包里的 data。
 * @param {string} path 以 / 开头的站内路径
 * @param {{method?: string, body?: unknown, token?: string, query?: object, signal?: AbortSignal, timeoutMs?: number}} options
 */
export async function call(path, options = {}) {
  const { method = "GET", body, token, query, signal, timeoutMs = 15000 } = options
  const headers = { clientid: CLIENT_ID, accept: "application/json", "user-agent": UA }
  if (token) headers.Authorization = `Bearer ${token}`
  const init = { method, headers }
  if (body !== undefined) {
    headers["content-type"] = "application/json"
    init.body = JSON.stringify(body)
  }
  const merged = combineSignals(signal, timeoutMs)
  if (merged) init.signal = merged

  let response
  try {
    response = await fetch(buildUrl(path, query), init)
  } catch (error) {
    const text = error && error.message ? error.message : String(error)
    throw new MinekuaiError(0, `无法连接麦块云：${text}`)
  }

  let payload = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (response.status === 401 || (payload && payload.code === 401)) {
    throw new MinekuaiError(401, (payload && payload.msg) || "登录已失效，请重新登录", { signIn: "expired" })
  }
  if (!payload) {
    throw new MinekuaiError(response.status || 0, `麦块云返回了非 JSON 响应（HTTP ${response.status}）`)
  }
  if (payload.code !== 200) {
    const reason = payload.data && typeof payload.data === "object" ? payload.data.reason : undefined
    throw new MinekuaiError(payload.code ?? response.status, payload.msg || `请求失败（HTTP ${response.status}）`, {
      reason: typeof reason === "string" ? reason : undefined,
    })
  }
  return payload.data
}

/** 手机号登录：短信验证码或密码，返回 access_token 与过期时间（毫秒时间戳）。 */
export async function login({ phone, smsCode, password, signal }) {
  const body = password
    ? { grantType: "password", phone, password: String(password) }
    : { grantType: "sms", phone, smsCode: String(smsCode ?? "").trim() }
  const data = await call("/app/auth/login", { method: "POST", body: { ...body, clientId: CLIENT_ID }, signal })
  const token = data && data.access_token
  if (!token) throw new MinekuaiError(0, "登录响应里没有 access_token")
  const seconds = Number(data.expire_in)
  const expiresAt = Date.now() + (Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 7 * 86400000)
  return { token, expiresAt }
}

export function getTokenInfo(token, signal) {
  return call("/app/token", { token, signal })
}

export function getCheckinStatus(token, signal) {
  return call("/app/checkin", { token, signal })
}

export function signCheckin(token, signal) {
  return call("/app/checkin", { method: "POST", token, signal })
}

export function exchangeUnits(token, units, idemKey, signal) {
  return call("/app/token/exchange", { method: "POST", token, body: { units, idemKey }, signal, timeoutMs: 20000 })
}

export function listKeys(token, signal) {
  return call("/app/apikeys", { token, signal })
}

export function createKey(token, body, signal) {
  return call("/app/apikeys", { method: "POST", token, body, signal })
}

export function publicModels(signal) {
  return call("/app/llm/models/public", { signal, timeoutMs: 8000 })
}

/** 32 位十六进制幂等键，与网页端 crypto.randomUUID() 去横线一致。 */
export function idemKey() {
  const c = globalThis.crypto
  if (c && typeof c.randomUUID === "function") return c.randomUUID().replace(/-/g, "")
  let out = ""
  for (let i = 0; i < 32; i += 1) out += Math.floor(Math.random() * 16).toString(16)
  return out
}

export function num(value) {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

export function formatTokens(value) {
  const n = num(value)
  if (n >= 1e8) return `${(n / 1e8).toFixed(2).replace(/\.?0+$/, "")} 亿`
  if (n >= 1e4) return `${(n / 1e4).toFixed(2).replace(/\.?0+$/, "")} 万`
  return String(n)
}

/** 下一个北京日 00:00 的 ISO 时间（今日额度与签到都按北京日重置）。 */
export function nextBeijingMidnight(now = Date.now()) {
  const offset = 8 * 3600000
  const day = Math.floor((now + offset) / 86400000)
  return new Date((day + 1) * 86400000 - offset).toISOString()
}
