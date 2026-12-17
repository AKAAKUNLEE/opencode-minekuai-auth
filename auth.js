// 登录：可直接粘贴网页创建的 API Key，也可用手机号（验证码 / 密码）登录后自动创建 Key。
import { LLM_BASE, UA, login } from "./api.js"
import { PROVIDER } from "./config.js"
import { action } from "./actions.js"
import { checkin } from "./checkin.js"
import { usage } from "./usage.js"
import { createApiKey } from "./token.js"

const phonePrompt = {
  type: "text",
  key: "phone",
  message: "手机号（11 位）",
  placeholder: "13800138000",
  validate: (value) => (/^1\d{10}$/.test(String(value ?? "").trim()) ? null : "请填写 11 位手机号"),
}

const codePrompt = {
  type: "text",
  key: "code",
  message: "短信验证码",
  placeholder: "6 位数字",
  validate: (value) => (/^\d{4,8}$/.test(String(value ?? "").trim()) ? null : "请填写短信里的验证码"),
}

const passwordPrompt = {
  type: "password",
  key: "password",
  message: "登录密码",
}

async function signIn(inputs, context) {
  const phone = String((inputs && inputs.phone) ?? "").trim()
  if (!/^1\d{10}$/.test(phone)) return { type: "failed", error: "请填写 11 位手机号" }
  const password = inputs && inputs.password
  const smsCode = inputs && inputs.code
  if (!password && !String(smsCode ?? "").trim()) return { type: "failed", error: "请填写短信验证码" }

  try {
    const session = await login({ phone, smsCode, password, signal: context && context.signal })
    const created = await createApiKey(session.token, context && context.signal)
    return {
      type: "success",
      key: created.key,
      metadata: {
        phone,
        webToken: session.token,
        expiresAt: session.expiresAt,
        keyId: created.id,
        keyName: created.name,
      },
    }
  } catch (error) {
    if (error && error.signIn === "expired") {
      return { type: "failed", error: "登录已失效，请重新登录" }
    }
    return {
      type: "failed",
      error: (error && error.message) || "登录失败，请稍后重试；也可在网页创建 API Key 后改用 API Key 方式登录",
    }
  }
}

export function createAuth() {
  return {
    provider: PROVIDER,
    methods: [
      {
        type: "api",
        label: "麦块云 API Key",
        placeholder: "在网页「API 密钥」页创建，形如 sk-…",
      },
      {
        type: "api",
        keyless: true,
        label: "手机号 + 短信验证码（自动创建 Key）",
        prompts: [phonePrompt, codePrompt],
        authorize: signIn,
      },
      {
        type: "api",
        keyless: true,
        label: "手机号 + 密码（自动创建 Key）",
        prompts: [phonePrompt, passwordPrompt],
        authorize: signIn,
      },
    ],

    // 每个账号运行一次；只注入 Key，不改写 method/body/signal。
    async loader(getAuth) {
      const auth = await getAuth()
      if (!auth || !auth.key) return {}
      return { baseURL: LLM_BASE, apiKey: auth.key, headers: { "user-agent": UA } }
    },

    usage,
    checkin,
    action,
  }
}
