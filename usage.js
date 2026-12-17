// 用量卡片：今日额度 / 永久额度 / 鱼币，数据来自 GET /app/token 与 GET /app/checkin。
import { call, formatTokens, nextBeijingMidnight, num } from "./api.js"

function maskPhone(phone) {
  const text = typeof phone === "string" ? phone : ""
  return text.length === 11 ? `${text.slice(0, 3)}****${text.slice(7)}` : text
}

export async function usage(getAuth) {
  let auth = null
  try {
    auth = await getAuth()
  } catch {
    auth = null
  }
  if (!auth) return { windows: [] }

  const token = auth.metadata && auth.metadata.webToken
  // 只填了 API Key 的账号拿不到网页会话，额度接口用不了，但不能当成掉登录。
  if (!token) return { plan: "API Key", windows: [] }

  let quota
  let checkin = null
  try {
    const [tokenInfo, checkinStatus] = await Promise.all([
      call("/app/token", { token }),
      call("/app/checkin", { token }).catch(() => null),
    ])
    quota = tokenInfo
    checkin = checkinStatus
  } catch (error) {
    const message = error && error.message ? error.message : String(error)
    if (error && error.signIn === "expired") {
      return { error: "麦块云登录已失效，请重新登录", windows: [], signIn: "expired" }
    }
    return { error: `麦块云额度查询失败：${message}`, windows: [] }
  }

  const today = (quota && quota.today) || {}
  const permanent = (quota && quota.permanent) || {}
  const exchange = (quota && quota.exchange) || {}
  const cap = num(exchange.cap)
  const windows = []

  windows.push({
    name: "今日额度",
    amount: num(today.remaining),
    limit: cap > 0 ? cap : undefined,
    unit: "tokens",
    resetsAt: nextBeijingMidnight(),
    span: 86400,
  })

  windows.push({
    name: "永久额度",
    amount: num(permanent.balance),
    unit: "tokens",
    aside: true,
  })

  windows.push({
    name: "鱼币",
    amount: num(exchange.coins),
    unit: "鱼币",
    aside: true,
  })

  if (checkin && checkin.enabled) {
    const label = checkin.checkedIn ? "今日已签到" : "今日未签到"
    const extra = checkin.checkedIn && num(checkin.awardedToday) > 0 ? ` +${num(checkin.awardedToday)} 鱼币` : ""
    windows.push({
      name: "签到",
      display: `${label}${extra}${num(checkin.streakDays) > 0 ? ` · 连续 ${num(checkin.streakDays)} 天` : ""}`,
      aside: true,
    })
  }

  const actions = []
  if (exchange.open !== false) {
    const unitCoins = num(exchange.unitCoins) || 10
    const unitTokens = num(exchange.unitTokens) || 1e8
    actions.push({
      id: "exchange",
      label: "兑换 1 单位额度",
      confirm: `消耗 ${unitCoins} 鱼币兑换 1 单位（${formatTokens(unitTokens)} tokens）？`,
    })
  }
  actions.push({ id: "new-key", label: "新建 API Key" })
  actions.push({ id: "keys", label: "查看 API Key" })

  return {
    plan: quota && quota.paid ? "付费按量" : "免费按量",
    user: maskPhone(auth.metadata && auth.metadata.phone),
    windows,
    actions,
  }
}
