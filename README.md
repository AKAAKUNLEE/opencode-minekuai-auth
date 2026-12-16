# 麦块云 Token 订阅插件

Magpie 订阅插件：麦块云 Token 管理（认证、额度查询、签到、兑换）

## 功能特性

- **认证登录**：手机号 + 短信验证码登录，获取 JWT token
- **Token 管理**：创建 API Key，查看已有 Key，删除 Key
- **额度查询**：查看余额、可用 Token 数量、鱼币余额
- **签到功能**：每日签到（10鱼币），连续签到奖励
- **额度兑换**：用鱼币兑换当日 5000 万 Token 额度
- **通道选择**：配置额度通道（按量/不限量）
- **自动兑换**：每日自动兑换额度开关

## 安装

```bash
magpie plugin add ./opencode-minekuai-auth
```

## 登录

```bash
magpie plugin login minekuai
# 交互式输入手机号和验证码
```

## 使用

### 查看额度

```bash
magpie quota
# 显示：余额 5000万，鱼币 100，今日已用 1234567
```

### 创建 Token

```bash
magpie provider test minekuai
# 测试连接并自动创建测试 Token
```

### 签到

```bash
magpie plugin action minekuai:checkin
# 签到并返回：成功，获得 10 鱼币
```

### 额度兑换

```bash
magpie plugin action minekuai:convert
# 自动兑换 10 鱼币 = 5000万 Token
```

## API 协议

### 认证

**POST** `/api/auth/login`

请求：
```json
{
  "phone": "13800138000",
  "code": "123456"
}
```

响应：
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user_info": {
    "phone": "138****8000",
    "level": "free",
    "fish_balance": 100
  }
}
```

### Token 管理

**GET** `/api/token/list`

响应：
```json
{
  "tokens": [
    {
      "id": "xxxx",
      "name": "测试密钥",
      "created_at": "2026-12-16T10:30:00Z",
      "status": "active"
    }
  ]
}
```

**POST** `/api/token/create`

请求：
```json
{
  "name": "测试密钥",
  "channel": "limited"
}
```

响应：
```json
{
  "token": "sk-xxxxxxxxxxxxxxxx",
  "created_at": "2026-12-16T10:30:00Z"
}
```

**DELETE** `/api/token/delete/{id}`

### 额度查询

**GET** `/api/quota`

响应：
```json
{
  "balance": 50000000,
  "fish_balance": 100,
  "used_today": 1234567,
  "channel": "limited",
  "expires_at": "2026-12-16T23:59:59Z"
}
```

### 签到

**POST** `/api/checkin`

响应：
```json
{
  "success": true,
  "fish_amount": 10,
  "consecutive_days": 7
}
```

### 兑换额度

**POST** `/api/convert`

请求：
```json
{
  "amount": 50000000
}
```

响应：
```json
{
  "success": true,
  "balance_after": 50000000
}
```

## 配置

```yaml
# 插件配置
config:
  provider_id: minekuai
  display_name: 麦块云
  api_base: https://minekuai.cn/v1
  models:
    - id: deepseek-v4.1-flash-1017
      name: DeepSeek V4.1 Flash
      context_limit: 256000
      output_limit: 4096
      cost_per_1k_input: 0.00001
      cost_per_1k_output: 0.00003
  auth:
    type: api
    methods:
      - name: phone
        description: "手机号登录"
        fields:
          - key: phone
            type: string
            required: true
            placeholder: "手机号"
          - key: code
            type: string
            required: true
            placeholder: "短信验证码"
  usage:
    refresh_lead: 300  # 5 分钟前刷新 token
  checkin:
    enabled: true
    daily_reward: 10   # 鱼币
    bonus_per_7_days: 20
  convert:
    fish_to_token: 50000000  # 10 鱼币 = 5000万 Token
```

## 错误处理

| 错误码 | 含义 | 处理方式 |
|-------|------|---------|
| 401 | 登录失效 | 提示重新登录 |
| 403 | 无权限/额度不足 | 提示充值或签到 |
| 404 | Token 不存在 | 提示重新创建 |
| 42001 | Token 过期 | 自动刷新并重试 |
| 89501 | 账号被封 | 提示联系客服 |

## 模型列表

- `deepseek-v4.1-flash-1017` - DeepSeek V4.1 Flash（免费档上下文 256K）

## 注意事项

1. 免费额度只在当天有效（24:00 前清零）
2. 连续签到 7 天额外奖励 20 鱼币
3. 鱼币和余额是两套账，1 元 = 10 鱼币
4. 调用先冻结后结算，失败不扣
5. 虚拟产品开通后不退款
6. 遵守平台规则，一人一号，团队共用等于违规

## 许可证

MIT
