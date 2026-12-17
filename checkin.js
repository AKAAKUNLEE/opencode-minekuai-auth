// 每日签到：先 GET /app/checkin 判断状态，可领再 POST /app/checkin。
import { formatTokens, getCheckinStatus, num, signCheckin } from "./api.js"

function bonusText(status) {
  const bonus = num(status && status.bonus)
  const streak = num(status && status.streakDays)
  if (bonus <= 0) return ""
  return `（含连续签到${streak > 0 ? ` ${streak} 天` : ""}奖励 ${bonus} 鱼币）`
}

function tokenText(status) {
  const tokens = num(status && (status.tokensToday ?? status.tokens))
  return tokens > 0 ? `，另得 ${formatTokens(tokens)} tokens` : ""
}

export async function checkin(getAuth) {
  let auth = null
  try {
    auth = await getAuth()
  } catch {
    auth = null
  }
  const token = auth && auth.metadata && auth.metadata.webToken
  if (!token) return { outcome: "ineligible", message: "该账号用 API Key 登录，没有网页会话，无法签到" }

  try {
    const status = await getCheckinStatus(token)
    if (!status || status.enabled === false) {
      return { outcome: "inactive", message: "麦块云签到当前未开放" }
    }
    if (status.checkedIn) {
      return { outcome: "done", message: `今日已签到${bonusText(status)}${tokenText(status)}` }
    }
    if (status.capReached) {
      const cap = num(status.balanceCap)
      return {
        outcome: "ineligible",
        message: `鱼币余额已达上限${cap > 0 ? ` ${cap}` : ""}，用掉一些后今天还能再签`,
      }
    }
    if (status.ipLimitReached) {
      return { outcome: "ineligible", message: "当前网络今日的签到名额已用完，请明天再来" }
    }
    if (!(num(status.awardable) > 0)) {
      return { outcome: "ineligible", message: "今天暂无可领取的鱼币" }
    }

    const result = await signCheckin(token)
    const awarded = num(result && (result.awarded ?? result.awardedToday)) || num(status.awardable)
    const streak = num(result && result.streakDays) || num(status.streakDays)
    const capHit = Boolean(result && result.capReached)
    return {
      outcome: "claimed",
      credit: awarded > 0 ? awarded : undefined,
      streak: streak > 0 ? streak : undefined,
      message: `签到成功，获得 ${awarded} 鱼币${bonusText(result || status)}${tokenText(result || status)}${
        capHit ? "（鱼币已到上限）" : ""
      }`,
    }
  } catch (error) {
    const reason = error && error.reason
    if (reason === "already_checked_in") return { outcome: "done", message: "今日已签到" }
    if (reason === "checkin_ip_limit") {
      return { outcome: "ineligible", message: "当前网络今日的签到名额已用完，请明天再来" }
    }
    if (error && error.signIn === "expired") {
      return { outcome: "failed", message: "麦块云登录已失效，请重新登录" }
    }
    return { outcome: "failed", message: (error && error.message) || "签到失败，请稍后重试" }
  }
}
