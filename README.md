# OpenCode Go 渠道（`@local/dsh-opencode-go`）

> **本仓库是 `jiejunf/dsh-opencode-go` fork**。相对上游
> `ModerRAS/dsh-opencode-go@e7c0091` 有两处改动：
>
> 1. **自动切换按 provider 过滤**：新增 `provider` 配置（默认 `opencode-go`），
>    `agent/request-error` 只处理该 provider 的 quota 错误；其他 provider 报 quota
>    不会误切 OpenCode Go 的 key。
> 2. **远程域名额度面板**：`sameOrigin()` 改为接受 Origin/Referer 与 Host 同 authority
>    的非回环请求（或 `Sec-Fetch-Site: same-origin`），使通过反向代理域名访问时
>    `/api/opencode-go/snapshot` 可用；跨站请求仍拒绝，路由仍在 DSH 鉴权之后。
>
> 从本 fork 安装：
>
> ```bash
> dsh plugin --profile <profile> add github:jiejunf/dsh-opencode-go
> ```
>
> 与上游同步：`git remote add upstream https://github.com/ModerRAS/dsh-opencode-go.git`，
> 然后 `git fetch upstream && git merge upstream/main`。许可证保持 GPL-3.0-only；
> 修改说明也见提交记录。

一条渠道（`opencode-go`）、一个模型、多把 key，一件装齐：

- **设置 → OpenCode Go 渠道**：每个槽位存一把 key，点一下切换；额度耗尽还能自动换并重发。
- **侧栏底部**：显示当前生效那把 key 还剩多少额度，点开看 5 小时 / 每周 / 每月三个窗口。

切换的是渠道的凭证引用（默认 `OPENCODE_GO_API_KEY`）：模型选择器里仍是同一个 `deepseek-v4.1-flash`，
会话、历史、思考档位都不变；下一个模型请求开始使用新 key。

**key 不落在插件自己的文件里**：每个槽位是 DSH 凭证库里独立的一个引用
（`%USERPROFILE%\.dsh\.credentials.yaml`），设置页用 `ctx.remote.credentials.set/unset` 写、
`describe` 读掩码——和「设置 → 模型」同一个 Remote。渠道引用只是「当前生效值」，切换就是把它覆盖成
选中槽位的值；槽位引用本身永远不会被覆盖。

## 安装

```bash
dsh plugin --profile <profile> add github:jiejunf/dsh-opencode-go
```

装好后打开 **设置 → OpenCode Go 渠道** 逐个槽位存 key；侧栏底部随即出现额度那一行。Host 半装完即时生效，Client 半（界面）刷新一次页面即可。

要求：DeepSeek Harness 0.2.x 或 0.3.x（上游声明 0.2.x；本 fork 在 0.3.0-rc.1 上试用。用到 `settings.section`、`sidebar.footer.action`、`shell.overlay` 三个座位，以及 `ctx.credentials` 与 `ctx.webServer`）。没有 HTTP 载体的 profile 仍能切 key，只是没有额度面板。

## 三个座位

| 座位 | 位置 | 作用 |
| --- | --- | --- |
| `settings.section` | 设置 → OpenCode Go 渠道 | 槽位列表、每槽位 key 输入框、切换按钮、＋添加槽位 |
| `sidebar.footer.action` | 侧栏脚部，Settings 上方 | 圆环 + 当前生效 key + 最紧窗口的剩余，例如 `◔ Go 额度 ●●● B 5h 剩 68%` |
| `shell.overlay` | 点开上面那行 | 卡片：每个 key 的每个窗口、剩余、重置倒计时、已限流标记 |

**`refs` 只有一份**：设置页里加一个槽位，侧栏和卡片立刻多一个 key，不用改两处配置。

## 用法

1. 打开 **设置 → OpenCode Go 渠道**。
2. 每个槽位下面一个密码输入框（显示 Host 给的掩码 / `○ 未配置`）：粘贴 key → **保存 key**。
3. 点上面的槽位按钮切换；下一个模型请求生效。
4. **槽位数量不限**：点槽位列表下方的 **＋ 添加槽位** 会追加一个新的凭证引用
   （`OPENCODE_GO_KEY_C`、`_D`…），存好 key 就能用；自动轮换按顺序遍历所有已配置槽位。
5. **额度耗尽自动切换并重发**：`provider` 配置的路由（默认 `opencode-go`）报 `QUOTA` / `ACCOUNT_QUOTA`
   （或错误文案里带 quota / balance / 额度 / 余额）时，插件在 `agent/request-error` 上拦下这次失败 →
   把渠道引用切到下一个已配置槽位 →
   返回 `{ kind: 'retry' }`，agent loop 用同一份请求（同模型、同历史）重新发一次。
   每个槽位每轮只试一次，全试过就停手，不会死循环；页面底部会显示「上次自动切换」的原因。
   想关掉设 `autoRotate: false`。

## 额度从哪来

`opencode.ai` 给 Go 订阅开了额度接口，用 API key 直接问：

```http
GET https://opencode.ai/inference/go/v1/usage
Authorization: Bearer <api-key>
```

```json
{ "usage": {
  "rolling": { "status": "ok",           "percent": 12,  "resetsAt": "2026-01-01T04:30:00.000Z" },
  "weekly":  { "status": "ok",           "percent": 34,  "resetsAt": "2026-01-05T00:00:00.000Z" },
  "monthly": { "status": "rate-limited", "percent": 100, "resetsAt": "2026-01-20T00:00:00.000Z" }
} }
```

两个要点：

1. **`percent` 是「已用」百分比，不是剩余。** 插件在 Host 侧换算成 `remainingPercent = 100 - percent`，界面上一律写「剩 N%」。
2. `status` 不是 `ok`（常见 `rate-limited`）代表该窗口已被限流，卡片里标出来，数字照实显示。

旧拼写 `https://opencode.ai/zen/go/v1/usage` 也还能用；只在主接口返回 404/405 时回退过去。这是订阅侧的窗口用量，**不是**按 key 的独立余额，也不是「本机用了多少 token」。

## 什么时候会去查

按「有没有新信息」决定，不按固定节拍无脑查：

| 槽位状态 | 行为 |
| --- | --- |
| 正在生效的那把，尚未用尽 | 每隔 `intervalMs` 查一次（默认 60 秒） |
| 正在生效的那把，但某个窗口已用尽 / 被标 `rate-limited` | **停查到该窗口的 `resetsAt`**（+60 秒余量）才再查一次，中间一次都不发 |
| 备用槽位 | 不轮询。只有打开卡片（或点「刷新」）时才查，且距离上次超过 5 分钟才真的发请求 |
| 槽位里的 key 被换掉 | 立刻查一次（指纹变了），不受上面任何等待限制 |
| 找不到匹配的当前 key | 退回「每个槽位按普通节奏查」，因为无法判断哪把在用 |

判定「哪把在用」不靠配置里的槽位号，而是把 `targetRef` 的当前值做 SHA-256 后与每个槽位的指纹比对——同值多槽位时取第一个。两个槽位存了同一把 key 时，卡片里第二行会写「使用中 · 同一把」。

## 读界面

| 显示 | 含义 |
| --- | --- |
| `…` | 第一次读取还没回来（启动后 1–2 秒） |
| `—` | 有数据但当前 key 没匹配到任何槽位 |
| `读取中…` | 这个槽位还没被读过（刚启动，或轮询关着） |
| `空槽位` | 这个凭证引用里没有值，不是接口故障 |
| `数据停在 12:03:11` | 该刷新却没刷新，仍是最后一次成功值 |
| `已用尽` | 该窗口剩余 0% |
| `已限流` | 接口把该窗口标成 `rate-limited`（`status != ok`） |

## 配置

写在 `~/.dsh/profiles/<profile>/cordis.patch.yml` 的 `opencode-go` 行：

| 字段 | 默认 | 说明 |
| --- | --- | --- |
| `targetRef` | `OPENCODE_GO_API_KEY` | 渠道 profile 的 `apiKeyEnv`；切换写入这个引用 |
| `provider` | `opencode-go` | 只处理该 provider 路由的 quota 错误；其他 provider 的失败不触发自动切换 |
| `refs` | `OPENCODE_GO_KEY_A/B/C` | 每个槽位自己的凭证引用（不会被切换覆盖），额度面板读同一份 |
| `labels` | `Key A/B/C` | 设置页与卡片显示的槽位名 |
| `active` | `1` | 当前槽位（1 起） |
| `nonce` | `""` | 客户端重读令牌，让重复点击当前项也能重新应用 |
| `autoRotate` | `true` | 额度耗尽时自动切到下一个已配置槽位并重试 |
| `lastRotation` | `""` | 最近一次自动切换的原因（设置页显示） |
| `quotaPolling` | `true` | 额度轮询开关；关掉只服务已缓存数据 |
| `intervalMs` | `60000` | 轮询间隔（15s–1h） |
| `timeoutMs` | `15000` | 单次查询超时 |
| `endpoint` | `.../inference/go/v1/usage` | 额度接口；404/405 时自动回退旧路径 |

## 隐私与边界

- key 只在 **Host** 里被 `credentials.resolve` 读出来：切换要写渠道引用，额度查询要发一次 HTTPS 请求。**浏览器侧拿不到 key**，设置页只有掩码，额度路由返回体里只有标签、状态、百分比、重置时间。
- 路由 `GET /api/opencode-go/snapshot` 只接受同源请求（Origin/Referer 与 Host 同 authority，或 `Sec-Fetch-Site: same-origin`；没有同源证据时只接受回环 Host），其余一律 403。
- 读失败不会把面板清空：保留上一次成功的数据并标 `stale`，失败按 15s 退避重试，成功数据 60s 内不重复查。槽位是并发查的，冷启动最坏等待等于一次超时。
- 一个引用只存一把 key，切换是**全局**的：所有会话、subagent、标题生成一起换。
- 选中槽位没配 key 时**不会清空**当前 key，只记一条 warn；页面上的 `○ 未配置` 就是提示。

> 凭证库是明文 YAML，靠 OS 用户 ACL 保护。DSH 官方文档明确说它不是「防 agent」的边界——agent 的工具进程和你是同一个用户。它的价值是单一来源、配置里只有引用、UI 只显示掩码、写入有校验与锁。

## 从旧的两个插件迁移

旧版本是 `@local/dsh-opencode-key`（切换）+ `@local/dsh-opencode-quota`（额度）两件，靠配置里的
`refs` 手动对齐。现在合成一件，行 id 是 `opencode-go`：

1. 卸载旧的两件（`dsh plugin --profile <profile> remove @local/dsh-opencode-key` / `...-quota`）。
2. 把旧 `opencode-key` 行里的 `targetRef` / `refs` / `labels` / `active` / `autoRotate` 抄进新的
   `opencode-go` 行；额度相关的 `intervalMs` / `endpoint` 等沿用默认即可。
3. **凭证不用动**：槽位引用名没变，`OPENCODE_GO_KEY_A/B/C` 里的 key 继续有效；渠道引用
   `OPENCODE_GO_API_KEY` 里当前生效的那把也照旧。

首次升级仍保留一段旧布局自迁移：若 `refs` 里出现渠道引用本身（v1.2 的写法），插件会把值复制到
独立槽位引用并改写 `refs`。

## 实现笔记

- 客户端半访问 Remote 必须声明命名空间级注入：`inject: ['slots','locale','configForms','remote','remote.credentials']`。
  少写 `'remote.credentials'` 时，`ctx.remote.credentials` 会抛
  `cannot get property "remote.credentials" without inject`——设置页能渲染，但读写 key 全部失败。
- Host 半不在 apply 里写自己的配置：`configEditor.edit()` 在「由配置变更触发的 apply」中会抛
  `HMR transactions cannot be nested`；自动切换后的持久化放在 `setTimeout(0)` 里做。
- 自动切换挂在 `agent/request-error` 瀑布上：先 `await next()` 让 `dsh-llm-retry` 先决定（它若已
  决定 retry 就直接返回），否则才切 key 并返回 `{ kind: 'retry' }`。
- 额度那半对 `webServer` 走可选注入（`ctx.inject(['webServer'], …)`）：没有 HTTP 载体的 profile
  仍然能用 key 切换，只是没有地方画面板。

## 许可

GPL-3.0-only，全文见 [LICENSE](LICENSE)。
