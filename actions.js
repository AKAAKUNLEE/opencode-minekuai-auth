// 用量卡片上的按钮：兑换额度、新建 API Key、查看 API Key。
import { createApiKey, describeKeys, exchangeOneUnit } from "./token.js"

export async function action(getAuth, provider, context = {}) {
  const id = context && context.id
  const signal = context && context.signal
  let auth = null
  try {
    auth = await getAuth()
  } catch {
    auth = null
  }
  const token = auth && auth.metadata && auth.metadata.webToken
  if (!token) return { message: "该账号用 API Key 登录，没有网页会话；这些操作需要手机号登录" }

  try {
    if (id === "exchange") return { message: await exchangeOneUnit(token, signal) }
    if (id === "new-key") {
      const created = await createApiKey(token, signal)
      return {
        message: `已创建 API Key「${created.name}」，完整内容仅显示这一次：${created.key}`,
      }
    }
    if (id === "keys") {
      const overview = await describeKeys(token, signal)
      return { message: overview.message, messages: overview.messages }
    }
    return { message: `未知操作：${id}` }
  } catch (error) {
    if (error && error.signIn === "expired") return { message: "麦块云登录已失效，请重新登录" }
    return { message: (error && error.message) || "操作失败，请稍后重试" }
  }
}
