# 麦块云（minekuai.cn）Magpie 订阅插件

把 <https://minekuai.cn/token> 的能力接进 Magpie / OpenCode：登录拿 API Key、看额度、每日签到、鱼币兑换、管理密钥。

## 功能

| 能力 | 说明 |
|---|---|
| 供应商 `minekuai` | OpenAI 兼容协议，基地址 `https://ai-api.minekuai.cn/v1`（旧的 `https://minekuai.cn/v1` 已被平台关闭，返回 410 `endpoint_moved`） |
| 登录方式 | ① 直接粘贴 API Key ② 手机号 + 短信验证码 ③ 手机号 + 密码（②③ 登录后自动创建一个 API Key） |
| 用量卡片 | 今日额度（已用/上限，北京日 00:00 重置）、永久额度余额、鱼币余额、签到状态 |
| 每日签到 | 每个北京日一次，先查状态再签，回报获得的鱼币与连续签到天数 |
| 卡片动作 | 兑换 1 单位额度（默认 10 鱼币 = 1 亿 tokens）、新建 API Key、查看 API Key |
| 模型列表 | 静态声明 + 每次按账号拉 `/app/llm/models/public`，失败回退静态列表 |

## 安装

```bash
magpie plugin add ./opencode-minekuai-auth
magpie plugin list            # 确认 minekuai 已加载
magpie provider test minekuai # 可选：发一次测试请求
```

## 登录

三种方式，任选其一：

1. **麦块云 API Key**：在网页「API 密钥」页创建并复制完整 Key，直接粘贴。这种方式只有模型可用，用量卡片拿不到额度（没有网页会话）。
2. **手机号 + 短信验证码**：短信接口强制图形验证码，插件不能代发，请先在网页点「获取验证码」，再在 Magpie 里填手机号和收到的验证码。
3. **手机号 + 密码**：适合长期使用，不依赖验证码。

②③ 成功后插件会：

- 用网页会话调用 `POST /app/apikeys` 新建一个名为 `magpie-xxxx` 的 API Key，把明文 Key 作为该账号的请求凭据；
- 把网页会话 token（`access_token`，按 `expire_in` 计算过期时间）与手机号一起写进账号 metadata，供用量卡片、签到、卡片动作使用。

> 每登录一次会新建一个 Key（网页只显示一次明文，插件也拿不回旧 Key）。旧 Key 可在网页「API 密钥」页停用或删除。

## 用量卡片

```
今日额度   1.20 亿 / 1.50 亿 tokens     （北京日 00:00 重置）
永久额度   3200 万 tokens
鱼币       86
签到       今日已签到 +10 鱼币 · 连续 7 天
```

- 「今日额度」= `today.remaining`，上限取 `exchange.cap`（付费按量时是 `paidCap`）。
- 「永久额度」= `permanent.balance`，「鱼币」= `exchange.coins`，两者都标 `aside`，用完也不会停用模型路由。
- 网页会话过期后卡片显示「登录已失效」并把账号标记为 `signIn: "expired"`；模型请求不受影响（用的是 API Key），重新登录即可恢复。

## 卡片动作

| id | 行为 |
|---|---|
| `exchange` | `POST /app/token/exchange` `{units:1, idemKey:<32位hex>}`，先校验兑换通道开关、剩余次数与鱼币是否够 |
| `new-key` | `POST /app/apikeys` 新建 `magpie-xxxx`，完整 Key 只在提示里出现一次 |
| `keys` | `GET /app/apikeys`，列出前 10 个 Key 的名称、前缀与状态 |

## API 协议（实测）

站点：`https://minekuai.cn`，所有 `/app/*` 接口带公共头 `clientid: 428a8310cd442757ae699df5d894f051`，登录后带 `Authorization: Bearer <access_token>`。响应包统一为 `{code,msg,data}`：`code === 200` 成功，HTTP 401 或 `code === 401` 表示登录失效，其余 `code` 用 `msg` 作为错误信息（`data.reason` 是机器可读原因）。

### 认证

| 接口 | 请求 | 响应 |
|---|---|---|
| `POST /app/auth/login` | `{grantType:"sms", phone, smsCode, clientId}` 或 `{grantType:"password", phone, password, clientId}` | `{access_token, expire_in}`（秒） |
| `POST /app/auth/sms/send` | `{phone, purpose?, captchaUuid?, captchaCode?}` | 需要图形验证码，插件不调用 |
| `GET /auth/code` | — | 图形验证码 `{uuid, img}` |
| `POST /app/auth/logout` | — | 注销网页会话 |
| `GET /app/member/me` | — | 会员信息 |

### 额度

`GET /app/token` 关键字段：

```json
{
  "today": { "exchanged": 0, "bonus": 0, "used": 0, "remaining": 120000000 },
  "permanent": { "balance": 32000000, "totalIn": 0, "totalUsed": 0 },
  "exchange": {
    "unitCoins": 10, "unitTokens": 100000000, "cap": 150000000,
    "unitsLeft": 3, "coins": 86, "open": true, "pausedMessage": null,
    "paid": false, "paidCap": 0, "exchangedToday": 0
  },
  "autoExchange": false, "paid": false,
  "lanes": { "laneOpen": true, "laneNotice": null, "laneMaxInput": 256000, "paidMaxInput": 0 }
}
```

- `POST /app/token/exchange`：请求 `{units, idemKey}`，响应 `{units, tokens, coins, today, coinsLeft, replay}`。`replay: true` 表示幂等键重复提交，没有二次扣费。
- `PUT /app/token/settings`：`{autoExchange}` 等设置。
- `GET /app/token/tasks`、`POST /app/token/tasks/{code}/claim`：任务领取。
- `GET /app/token/logs`：额度流水。
- `GET /app/wallet`、`POST /app/cdk/redeem` `{code}`：钱包与 CDK 兑换。
- `GET /app/fish/mine`、`GET /app/fish/tiers`：鱼币明细与等级。

### 签到

| 接口 | 说明 |
|---|---|
| `GET /app/checkin` | `{enabled, checkedIn, awardedToday, bonus, streakDays, tokens, tokensToday, capReached, balanceCap, ipLimitReached, awardable, date}` |
| `POST /app/checkin` | 签到，响应同上；失败 `reason`：`already_checked_in`、`checkin_ip_limit` 等 |

### API Key

| 接口 | 说明 |
|---|---|
| `GET /app/apikeys` | 列表：`id, name, keyPrefix, enabled, groupCode, modelAllow, quotaPoints, llmConcurrency, llmRpm, lastUsedTime, createTime, expireTime, mode` |
| `POST /app/apikeys` | 请求 `{name?, groupCode?, modelAllow?("a,b"), quotaPoints?, llmConcurrency?, llmRpm?}`，响应含一次性明文 `key` |
| `POST /app/apikeys/{id}/disable` | 停用（不可重新启用） |
| `DELETE /app/apikeys/{id}` | 删除 |
| `PUT /app/apikeys/{id}` | 改名称/分组/模型白名单/额度/并发/RPM |

### 模型

`GET /app/llm/models/public`（免登录）返回：

```json
{
  "code": "deepseek-v4.1-flash-1017",
  "name": "DeepSeek V4.1 Flash 1017（临时部署测试 后续可能调整）",
  "vendor": "deepseek",
  "contextWindow": 200000,
  "maxInputTokens": 256000,
  "maxOutput": 0,
  "capabilities": [],
  "billingMode": "token",
  "groupCode": "default"
}
```

`maxOutput: 0` 表示平台不限输出，插件按 32768 声明；`capabilities: []` 表示不支持工具调用，插件声明 `tool_call: false`。平台价格以鱼币/额度计费，`cost` 统一填 0，`free` 仅在该模型全部价格为 0 时为 `true`。

LLM 路径：`/v1/chat/completions`（OpenAI 兼容），另有 `/v1/responses`、`/v1/messages`。

## 实现说明

- 供应商与模型一律用 `??=` 追加，不覆盖用户已有配置。
- 凭据只交给 Magpie（`{type:"api", key, metadata}`），插件不写任何本地文件，也不打印请求体。
- `usage` / `checkin` / `action` 失败只回退成提示文案或 `{error, windows: []}`，不把异常抛给界面。
- 供应商请求走 `loader` 返回的 `baseURL` + `apiKey`，由宿主注入 `Authorization: Bearer`，不改写 method/body/signal。
- 只有「登录失效」才用 `signIn: "expired"`；模型不可用不会伪装成 401。

## 已知限制

1. 短信登录不能自动发码（短信接口强制图形验证码），需要先到网页取码。
2. 网页会话无法续期（没有 refresh 接口），过期后需重新登录才能看额度/签到/兑换。
3. 目前平台只公开了一个模型（`deepseek-v4.1-flash-1017`，临时部署测试），模型列表随平台变化。
4. 每次手机号登录都会新建一个 `magpie-xxxx` API Key。

## 许可证

MIT
