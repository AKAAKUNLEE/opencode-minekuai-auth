// API Key 与额度兑换的封装，供登录流程和卡片动作复用。
import { call, createKey, exchangeUnits, formatTokens, getTokenInfo, idemKey, listKeys, num } from "./api.js"

export function keyName() {
  const suffix = Math.floor(Math.random() * 0xffff)
    .toString(16)
    .padStart(4, "0")
  return `magpie-${suffix}`
}

/** 创建 API Key，返回明文 key（仅此一次）。 */
export async function createApiKey(token, signal, name = keyName()) {
  const data = await createKey(token, { name }, signal)
  const key = data && (data.key || data.apiKey)
  if (!key) {
    throw Object.assign(new Error("创建 API Key 失败：响应里没有明文 key"), { code: 0 })
  }
  return { key, id: (data && (data.id ?? data.keyId)) || "", name: (data && data.name) || name }
}

/** 兑换 1 单位额度，返回给用户看的说明。 */
export async function exchangeOneUnit(token, signal) {
  const info = await getTokenInfo(token, signal)
  const exchange = (info && info.exchange) || {}
  if (exchange.open === false) {
    return exchange.pausedMessage || "兑换通道暂停中，请稍后再试"
  }
  const coins = num(exchange.coins)
  const unitCoins = num(exchange.unitCoins) || 10
  const unitsLeft = num(exchange.unitsLeft)
  if (unitsLeft <= 0) return "今日兑换次数已用完，明天再来"
  if (coins < unitCoins) return `鱼币不足：兑换 1 单位需要 ${unitCoins} 鱼币，当前只有 ${coins}`

  const result = await exchangeUnits(token, 1, idemKey(), signal)
  const tokens = num(result && result.tokens) || num(exchange.unitTokens)
  const spent = num(result && result.coins) || unitCoins
  const left = result && result.coinsLeft !== undefined ? num(result.coinsLeft) : coins - unitCoins
  const replay = Boolean(result && result.replay)
  return `${replay ? "本次兑换重复提交，未重复扣费：" : "兑换成功："}+${formatTokens(tokens)} tokens，扣 ${spent} 鱼币，剩余鱼币 ${left}`
}

/** 列出 API Key，返回概览与逐条明细。 */
export async function describeKeys(token, signal) {
  const data = await listKeys(token, signal)
  const rows = Array.isArray(data) ? data : Array.isArray(data && data.rows) ? data.rows : []
  if (rows.length === 0) return { message: "还没有 API Key，可用「新建 API Key」创建", messages: [] }
  const enabled = rows.filter((row) => row && row.enabled !== false)
  const messages = rows.slice(0, 10).map((row) => {
    const name = (row && row.name) || "未命名"
    const prefix = (row && row.keyPrefix) || ""
    const state = row && row.enabled === false ? "已停用" : "正常"
    return `${name} · ${prefix}… · ${state}`
  })
  const tail = rows.length > 10 ? [`…… 共 ${rows.length} 个，仅显示前 10 个`] : []
  return {
    message: `共 ${rows.length} 个 API Key，其中 ${enabled.length} 个可用`,
    messages: messages.concat(tail),
  }
}
