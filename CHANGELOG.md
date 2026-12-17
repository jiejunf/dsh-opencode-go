# Changelog

本仓库是 [ModerRAS/dsh-opencode-go](https://github.com/ModerRAS/dsh-opencode-go) 的 fork，基线为 `e7c0091`。许可证 GPL-3.0-only。

## 1.2.1 — 2026-12-18

- `@deepseek-ai/schemastery` 从 `dependencies` 移到 `peerDependencies`（`^3.18.5`），由 DSH 运行时提供；插件目录不再需要自己的 `node_modules`，实际使用 DSH 自带的 `schemastery` 3.20.0。

## 1.2.0 — 2026-12-18

- 包名 `@local/dsh-opencode-go` → `dsh-opencode-go`；插件行 id `opencode-go` → `opencode-go-keys`（provider 路由仍为 `opencode-go`）。
- 额度 footer 支持自适应与手动模式：设置页的“侧栏额度显示”保存在浏览器 `localStorage`（自动 / 紧凑 / 完整），不写入 profile；自动模式检测到其他 `sidebar.footer.action` 条目（其他插件注册的控件）时自动变紧凑，只保留进度环；独占时保留上游完整行；紧凑 / 完整可强制。悬停看槽位与剩余，点开看窗口详情。
- 新增插件详情页：`docs/DETAIL.md` + `docs/preview.svg`，`locale` 的 `meta.detail` 指向它，不再回退 README。
- 替换插件图标：深色圆角底 + 高对比度钥匙与额度环，深色主题下可见。

## 1.1.0 — 2026-12-17

- 新增 `provider` 配置（默认 `opencode-go`），自动切换只处理该 provider 的 quota 错误。
- 额度快照路由接受同 authority 的非回环 Host（反向代理域名），跨站仍拒绝。
