/**
 * OpenCode Go — browser half: the Settings key switch and the sidebar quota panel.
 *
 * Three seats out of one bundle:
 * - `settings.section` — the slot list, per-slot key input, and slot switch;
 * - `sidebar.footer.action` — the quota of the key in force, one dot per slot;
 * - `shell.overlay` — the detail card with every key and window.
 *
 * Key material never reaches this half: the switch writes through
 * `ctx.remote.credentials`, and the quota card reads labels, statuses, and
 * percentages from the Host's same-origin route.
 *
 * No Harness Client package is imported; React comes from the browser module table.
 */
window.__ModuleLoader__.load({
  id: 'dsh-opencode-go',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'opencode-go-keys'
    const ENTRY = 'opencode-go-keys'
    const SECTION_ID = 'opencode-go-keys'
    const SNAPSHOT = '/api/opencode-go/snapshot'
    const FOOTER_ID = 'opencode-quota'
    const OVERLAY_ID = 'opencode-quota.details'
    const FOOTER_MODE_KEY = 'dsh-opencode-go.footer-mode'

    const MUTED = 'var(--dsw-alias-text-secondary, var(--dsw-alias-label-secondary, #8a8a8a))'
    const LABEL = 'var(--dsw-alias-label-primary, var(--dsw-alias-text-primary, inherit))'
    const BORDER = 'var(--dsw-alias-border-secondary, var(--dsw-alias-border-l1, rgba(127,127,127,.28)))'
    const BORDER_STRONG = 'var(--dsw-alias-border-l2, rgba(127,127,127,.42))'
    const ACTIVE_BG = 'var(--dsw-alias-fill-secondary, var(--dsw-alias-bg-layer-2, rgba(127,127,127,.16)))'
    const SURFACE = 'var(--dsw-alias-bg-overlay, var(--dsw-alias-bg-layer-1, #2a2a2a))'
    const HOVER = 'var(--dsw-alias-bg-layer-2, rgba(127,127,127,.14))'
    const BRAND = 'var(--dsw-alias-brand-primary, #247bbf)'
    const OK = 'var(--dsw-alias-state-success-primary, #2e9e5b)'
    const WARN = 'var(--dsw-alias-state-warn-primary, #c08a1e)'
    const DANGER = 'var(--dsw-alias-state-error-primary, #d93a3a)'
    const IDLE = 'var(--dsw-alias-state-idle-primary, #9a9a9a)'
    const INPUT_BG = 'var(--dsw-alias-fill-tertiary, rgba(127,127,127,.08))'

    // The browser module table cannot require locale JSON, so the dictionary is
    // inlined here; `locale/*.json` carries only the plugin-list metadata.
    const STRINGS = {
      en: {
        title: 'OpenCode Go channel',
        subtitle: 'Every key for this channel lives here: store one per slot, switch with a click, and fail over when quota runs out. The model, session, and reasoning effort stay the same, and the sidebar foot shows these same slots\' remaining quota.',
        inUse: 'In use',
        switchTo: 'Switch',
        switching: 'Switching…',
        slot: 'Slot {n}',
        channel: 'Channel credential',
        configured: 'Key set',
        missing: 'No key',
        save: 'Save key',
        saving: 'Saving…',
        saved: 'Saved',
        placeholder: 'Paste the key for this slot',
        clear: 'Remove',
        hint: 'Keys are stored in the DSH credential store (.credentials.yaml) through the same credentials API the Models page uses; this page only shows the masked preview.',
        autoRotateOn: 'Exhausted quota switches to the next configured slot automatically, once per slot per turn.',
        lastRotation: 'Last automatic switch',
        addSlot: '＋ Add slot',
        autoRotateOff: 'Automatic quota failover is off; switch slots by hand.',
        footerMode: 'Sidebar quota display',
        footerModeAuto: 'Auto',
        footerModeCompact: 'Compact',
        footerModeFull: 'Full',
        unavailable: 'Settings unavailable',
        saveFailed: 'Save failed: the Host rejected this change',
        bumpFailed: 'Switched, but re-applying was rejected; click once more',
        removed: 'Key removed',
        qFooterLabel: 'Go quota',
        qTitle: 'OpenCode Go quota',
        qSameKey: 'same key',
        qNoActive: 'No slot matches the key in force',
        qUsedUp: 'used up',
        qThrottled: 'rate limited',
        qRemaining: '{value}% left',
        qResetsIn: 'resets in {value}',
        qResetSoon: 'resets shortly',
        qShortRolling: '5h',
        qShortWeekly: 'wk',
        qShortMonthly: 'mo',
        qUnitMinute: 'min',
        qUnitHour: 'h',
        qUnitDay: 'd',
        qRefresh: 'Refresh',
        qRefreshing: 'Refreshing…',
        qReading: 'Reading…',
        qClose: 'Close',
        qNotConfigured: 'Empty slot',
        qUnavailable: 'The quota route is not answering yet.',
        qUpdated: 'Updated {value}',
        qStale: 'data from {value}',
        qAutoEvery: 'auto refresh every {value}s',
        qDisabled: 'Polling is off in the plugin settings.',
        qLoadFailed: 'Quota query failed: {value}',
      },
      zh: {
        title: 'OpenCode Go 渠道',
        subtitle: '这个渠道的 key 都在这里：每个槽位存一把、点一下切换、额度耗尽还能自动换。模型、会话、思考档位都不变；侧边栏底部显示的就是这组槽位的剩余额度。',
        inUse: '使用中',
        switchTo: '点击切换',
        switching: '切换中…',
        slot: '槽位 {n}',
        channel: '当前渠道',
        configured: '已配置',
        missing: '未配置',
        save: '保存 key',
        saving: '保存中…',
        saved: '已保存',
        placeholder: '粘贴这一槽位的 key',
        clear: '删除',
        hint: 'key 存进 DSH 凭证库（.credentials.yaml），走的是和「设置 → 模型」同一个 credentials 接口；这里只显示 Host 给的掩码预览。',
        autoRotateOn: '额度耗尽会自动切到下一个已配置槽位并重试（每轮每个槽位只试一次）。',
        lastRotation: '上次自动切换',
        addSlot: '＋ 添加槽位',
        autoRotateOff: '自动轮换已关闭，只能手动切换。',
        footerMode: '侧栏额度显示',
        footerModeAuto: '自动',
        footerModeCompact: '紧凑',
        footerModeFull: '完整',
        unavailable: '设置不可用',
        saveFailed: '保存失败：Host 拒绝了这次修改',
        bumpFailed: '已切换，但重新应用的请求被拒绝；再点一次即可',
        removed: '已删除',
        qFooterLabel: 'Go 额度',
        qTitle: 'OpenCode Go 额度',
        qSameKey: '同一把',
        qNoActive: '没有槽位对应当前 key',
        qUsedUp: '已用尽',
        qThrottled: '已限流',
        qRemaining: '剩 {value}%',
        qResetsIn: '{value}后重置',
        qResetSoon: '即将重置',
        qShortRolling: '5h',
        qShortWeekly: '周',
        qShortMonthly: '月',
        qUnitMinute: '分钟',
        qUnitHour: '小时',
        qUnitDay: '天',
        qRefresh: '刷新',
        qRefreshing: '刷新中…',
        qReading: '读取中…',
        qClose: '关闭',
        qNotConfigured: '空槽位',
        qUnavailable: '额度接口暂时没有响应。',
        qUpdated: '更新于 {value}',
        qStale: '数据停在 {value}',
        qAutoEvery: '每 {value} 秒自动刷新',
        qDisabled: '插件设置里关掉了轮询。',
        qLoadFailed: '额度查询失败：{value}',
      },
    }

    function fill(template, params) {
      if (params === undefined) return template
      return template.replace(/\{(\w+)\}/g, (match, name) =>
        Object.hasOwn(params, name) ? String(params[name]) : match,
      )
    }

    function tr(t, key, params) {
      let template = STRINGS.zh[key] || key
      if (typeof t === 'function') {
        try {
          const value = params === undefined ? t(key) : t(key, params)
          if (typeof value === 'string' && value.length > 0 && value !== key) template = value
        } catch {
          /* missing catalog key — keep the fallback */
        }
      }
      return fill(template, params)
    }

    function slotLetter(index) {
      const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
      if (index < 26) return letters[index]
      return letters[index % 26] + String(Math.floor(index / 26) + 1)
    }

    function useForm(scope) {
      return React.useSyncExternalStore(
        (callback) => scope.subscribe(callback),
        () => scope.getSnapshot(),
      )
    }

    /** The remote result wrapper is `{ ok: true, value }` or `{ ok: false, error }`. */
    function unwrap(result) {
      if (result === undefined || result === null) return undefined
      if (result.ok === true) return result.value
      throw new Error(String(result.error?.message ?? 'remote call failed'))
    }

    // -------------------------------------------------------------------------
    // Settings section: the slot list and the keys behind it.
    // -------------------------------------------------------------------------

    function KeyInput(props) {
      const { refName, info, busy, onSave, onClear, t } = props
      const [draft, setDraft] = React.useState('')
      const [status, setStatus] = React.useState(null)
      const inputRef = React.useRef(null)

      const submit = async () => {
        const value = draft.trim()
        if (value.length === 0) return
        setStatus(null)
        const outcome = await onSave(refName, value)
        setDraft('')
        if (inputRef.current) inputRef.current.value = ''
        setStatus(outcome?.ok === true
          ? { text: tr(t, 'saved'), error: false }
          : { text: `${tr(t, 'saveFailed')}：${outcome?.message ?? 'unknown error'}`, error: true })
      }

      const clear = async () => {
        setStatus(null)
        const outcome = await onClear(refName)
        setStatus(outcome?.ok === true
          ? { text: tr(t, 'removed'), error: false }
          : { text: `${tr(t, 'saveFailed')}：${outcome?.message ?? 'unknown error'}`, error: true })
      }

      return h(
        'div',
        { style: { display: 'grid', gap: 6, padding: '10px 12px', border: `1px dashed ${BORDER}`, borderRadius: 10 } },
        h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, color: MUTED } },
          h('span', { style: { color: info?.configured === true ? OK : MUTED } },
            info?.configured === true ? '●' : '○'),
          h('code', { style: { fontFamily: 'var(--dsw-font-mono, monospace)' } }, refName),
          h('span', null, info?.configured === true
            ? `${tr(t, 'configured')}${info?.masked ? ` · ${info.masked}` : ''}`
            : tr(t, 'missing')),
        ),
        h('div', { style: { display: 'flex', gap: 8 } },
          h('input', {
            ref: inputRef,
            type: 'password',
            value: draft,
            placeholder: tr(t, 'placeholder'),
            autoComplete: 'new-password',
            spellCheck: false,
            onChange: (event) => setDraft(event.target.value),
            onKeyDown: (event) => { if (event.key === 'Enter') { event.preventDefault(); void submit() } },
            style: {
              flex: 1,
              minWidth: 0,
              padding: '7px 10px',
              borderRadius: 8,
              border: `1px solid ${BORDER}`,
              background: INPUT_BG,
              color: LABEL,
              font: 'inherit',
              fontSize: 13,
            },
          }),
          h('button', {
            type: 'button',
            disabled: busy || draft.trim().length === 0,
            onClick: () => void submit(),
            style: {
              padding: '7px 12px',
              borderRadius: 8,
              border: `1px solid ${BORDER}`,
              background: 'transparent',
              color: LABEL,
              font: 'inherit',
              fontSize: 13,
              cursor: busy ? 'progress' : 'pointer',
              opacity: busy || draft.trim().length === 0 ? 0.55 : 1,
            },
          }, busy ? tr(t, 'saving') : tr(t, 'save')),
          info?.configured === true
            ? h('button', {
                type: 'button',
                disabled: busy,
                onClick: () => void clear(),
                style: {
                  padding: '7px 10px',
                  borderRadius: 8,
                  border: `1px solid ${BORDER}`,
                  background: 'transparent',
                  color: MUTED,
                  font: 'inherit',
                  fontSize: 13,
                  cursor: busy ? 'progress' : 'pointer',
                },
              }, tr(t, 'clear'))
            : null,
        ),
        status === null ? null : h('span', {
          style: {
            fontSize: 12,
            color: status.error ? DANGER : MUTED,
            overflowWrap: 'anywhere',
          },
        }, status.text),
      )
    }

    function KeySection(props) {
      const scope = props.scope
      const t = props.t
      const remote = props.remote
      const snapshot = useForm(scope)
      const footerState = useStore(props.footerMode)
      const footerMode = footerState?.mode === 'compact' || footerState?.mode === 'full'
        ? footerState.mode
        : 'auto'
      const [pending, setPending] = React.useState(null)
      const [error, setError] = React.useState(null)
      const [infos, setInfos] = React.useState({})
      const [describeError, setDescribeError] = React.useState(null)

      const value = snapshot?.value || {}
      const labels = Array.isArray(value.labels) && value.labels.length > 0 ? value.labels : ['Key A', 'Key B', 'Key C']
      const refs = Array.isArray(value.refs) && value.refs.length > 0 ? value.refs : ['OPENCODE_GO_KEY_A']
      const targetRef = String(value.targetRef || 'OPENCODE_GO_API_KEY')
      const numeric = Number(value.active)
      const active = numeric >= 1 ? Math.trunc(numeric) : 1
      const slotCount = Math.max(labels.length, refs.length, 1)
      const labelFor = (index) => String(labels[index] ?? `Key ${slotLetter(index)}`)
      const current = labelFor(active - 1)

      const refresh = React.useCallback(async () => {
        if (remote === undefined) return
        try {
          const value = unwrap(await remote.credentials.describe(refs.map(String)))
          setInfos(value || {})
          setDescribeError(null)
        } catch (thrown) {
          setDescribeError(String((thrown && thrown.message) || thrown))
        }
      }, [remote, refs.join(',')])

      React.useEffect(() => { void refresh() }, [refresh])

      if (!snapshot || snapshot.status === 'unavailable') {
        return h('div', { style: { padding: 24, color: MUTED } }, tr(t, 'unavailable'))
      }

      const choose = async (slot) => {
        if (pending !== null) return
        setPending(slot)
        setError(null)
        try {
          const saved = await scope.set('active', slot)
          if (saved === false) {
            setError(tr(t, 'saveFailed'))
            return
          }
          const bumped = await scope.set('nonce', `${Date.now()}`)
          if (bumped === false) setError(tr(t, 'bumpFailed'))
          await refresh()
        } catch (thrown) {
          setError(String((thrown && thrown.message) || thrown))
        } finally {
          setPending(null)
        }
      }

      const saveKey = async (refName, key) => {
        if (remote === undefined) return { ok: false, message: 'ctx.remote 不可用（客户端没注入 remote 服务）' }
        try {
          const response = await remote.credentials.set(refName, key)
          if (response !== undefined && response !== null && response.ok === true) {
            await refresh()
            return { ok: true }
          }
          return { ok: false, message: String(response?.error?.message ?? response?.error?.code ?? 'Host 拒绝了这次写入') }
        } catch (thrown) {
          return { ok: false, message: String((thrown && thrown.message) || thrown) }
        }
      }

      const clearKey = async (refName) => {
        if (remote === undefined) return { ok: false, message: 'ctx.remote 不可用（客户端没注入 remote 服务）' }
        try {
          const response = await remote.credentials.unset(refName)
          if (response !== undefined && response !== null && response.ok === true) {
            await refresh()
            return { ok: true }
          }
          return { ok: false, message: String(response?.error?.message ?? response?.error?.code ?? 'Host 拒绝了这次删除') }
        } catch (thrown) {
          return { ok: false, message: String((thrown && thrown.message) || thrown) }
        }
      }

      // Append one more slot: a fresh credential reference plus its label. The
      // quota panel reads the same list, so it appears there immediately.
      const addSlot = async () => {
        if (pending !== null) return
        setPending(-1)
        setError(null)
        try {
          const used = new Set(refs.map(String))
          let index = refs.length
          let candidate = ''
          do {
            candidate = `OPENCODE_GO_KEY_${slotLetter(index)}`
            index += 1
          } while (used.has(candidate))
          const nextRefs = [...refs.map(String), candidate]
          const nextLabels = Array.from({ length: nextRefs.length }, (_, i) => labelFor(i))
          const refsSaved = await scope.set('refs', nextRefs)
          if (refsSaved === false) {
            setError(tr(t, 'saveFailed'))
            return
          }
          const labelsSaved = await scope.set('labels', nextLabels)
          if (labelsSaved === false) setError(tr(t, 'saveFailed'))
          await refresh()
        } catch (thrown) {
          setError(String((thrown && thrown.message) || thrown))
        } finally {
          setPending(null)
        }
      }

      return h(
        'div',
        { style: { padding: 24, display: 'grid', gap: 16, maxWidth: 680, color: LABEL } },
        h('div', { style: { display: 'grid', gap: 6 } },
          h('h2', { style: { margin: 0, fontSize: 18, fontWeight: 600 } }, tr(t, 'title')),
          h('p', { style: { margin: 0, color: MUTED, lineHeight: '22px', fontSize: 13 } }, tr(t, 'subtitle')),
        ),
        h(
          'div',
          { style: { display: 'grid', gap: 8 } },
          ...Array.from({ length: slotCount }, (_, index) => {
            const slot = index + 1
            const label = labelFor(index)
            const on = slot === active
            const busy = pending === slot
            return h(
              'button',
              {
                key: slot,
                type: 'button',
                'aria-pressed': on,
                disabled: pending !== null,
                onClick: () => choose(slot),
                style: {
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  width: '100%',
                  padding: '12px 14px',
                  borderRadius: 10,
                  border: `1px solid ${on ? BRAND : BORDER}`,
                  background: on ? ACTIVE_BG : 'transparent',
                  color: LABEL,
                  font: 'inherit',
                  fontSize: 14,
                  textAlign: 'left',
                  cursor: pending !== null ? 'progress' : 'pointer',
                },
              },
              h('span', { style: { display: 'grid', gap: 2, minWidth: 0 } },
                h('span', { style: { fontWeight: on ? 600 : 400 } }, label),
                h('span', { style: { fontSize: 12, color: MUTED, fontFamily: 'var(--dsw-font-mono, monospace)' } },
                  String(refs[index] ?? ''),
                ),
              ),
              h('span', { style: { fontSize: 12, color: on ? LABEL : MUTED } },
                busy ? tr(t, 'switching') : on ? tr(t, 'inUse') : tr(t, 'switchTo'),
              ),
            )
          }),
          h('button', {
            type: 'button',
            disabled: pending !== null,
            onClick: () => void addSlot(),
            style: {
              justifySelf: 'start',
              padding: '6px 12px',
              borderRadius: 8,
              border: `1px dashed ${BORDER}`,
              background: 'transparent',
              color: MUTED,
              font: 'inherit',
              fontSize: 12,
              cursor: pending !== null ? 'progress' : 'pointer',
            },
          }, tr(t, 'addSlot')),
        ),
        error === null ? null : h('p', { style: { margin: 0, color: DANGER, fontSize: 13 } }, error),
        h('div', { style: { display: 'grid', gap: 10 } },
          ...refs.map((refName) => h(KeyInput, {
            key: String(refName),
            refName: String(refName),
            info: infos[String(refName)],
            busy: pending !== null,
            onSave: saveKey,
            onClear: clearKey,
            t,
          })),
        ),
        h(
          'div',
          { style: { display: 'grid', gap: 4, fontSize: 12, color: MUTED, lineHeight: '20px' } },
          h('span', null, tr(t, 'channel'), '：', h('code', null, targetRef), ' → ', current),
          h('span', null, tr(t, 'hint')),
          h('span', null, value.autoRotate === false ? tr(t, 'autoRotateOff') : tr(t, 'autoRotateOn')),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
            h('span', null, tr(t, 'footerMode')),
            ...['auto', 'compact', 'full'].map((mode) => h('button', {
              key: mode,
              type: 'button',
              'aria-pressed': footerMode === mode,
              disabled: pending !== null,
              onClick: () => props.setFooterMode(mode),
              style: {
                padding: '2px 8px',
                borderRadius: 6,
                border: `1px solid ${footerMode === mode ? BRAND : BORDER}`,
                background: footerMode === mode ? ACTIVE_BG : 'transparent',
                color: LABEL,
                font: 'inherit',
                fontSize: 11,
                cursor: pending !== null ? 'progress' : 'pointer',
              },
            }, tr(t, `footerMode${mode[0].toUpperCase()}${mode.slice(1)}`))),
          ),
          typeof value.lastRotation === 'string' && value.lastRotation.length > 0
            ? h('span', null, `${tr(t, 'lastRotation')}：${value.lastRotation}`)
            : null,
          describeError === null ? null : h('span', { style: { color: DANGER } }, `credentials.describe 失败：${describeError}`),
        ),
      )
    }

    // -------------------------------------------------------------------------
    // Quota panel: one footer seat plus one detail card, fed by one Host route.
    // -------------------------------------------------------------------------

    /** Short window name: the one-word tag the compact row and the card rows share. */
    function shortName(t, id) {
      if (id === 'rolling') return tr(t, 'qShortRolling')
      if (id === 'weekly') return tr(t, 'qShortWeekly')
      if (id === 'monthly') return tr(t, 'qShortMonthly')
      return String(id)
    }

    function createStore(initial) {
      let value = initial
      const listeners = new Set()
      return {
        get: () => value,
        set(next) {
          value = next
          for (const listener of Array.from(listeners)) {
            try {
              listener()
            } catch {
              /* a broken subscriber must not stop the others */
            }
          }
        },
        subscribe: (listener) => {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
      }
    }

    function useStore(store) {
      return React.useSyncExternalStore(store.subscribe, store.get, store.get)
    }

    function toneOf(remaining) {
      if (typeof remaining !== 'number') return IDLE
      if (remaining < 20) return DANGER
      if (remaining < 50) return WARN
      return OK
    }

    /** The window that runs out first: the one number worth showing on one line. */
    function tightest(entry) {
      if (!Array.isArray(entry?.windows) || entry.windows.length === 0) return null
      let best = null
      for (const window of entry.windows) {
        if (typeof window.remainingPercent !== 'number') continue
        if (best === null || window.remainingPercent < best.remainingPercent) best = window
      }
      return best
    }

    function pad2(value) {
      return String(value).padStart(2, '0')
    }

    function clockOf(ms) {
      if (typeof ms !== 'number' || ms <= 0) return ''
      const date = new Date(ms)
      return `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`
    }

    /** "3 小时后重置" style countdown; empty when the gateway sent no reset. */
    function resetsIn(t, resetsAt, now) {
      if (typeof resetsAt !== 'string' || resetsAt.length === 0) return ''
      const at = Date.parse(resetsAt)
      if (!Number.isFinite(at)) return ''
      const delta = at - now
      if (delta <= 0) return tr(t, 'qResetSoon')
      const minutes = Math.max(1, Math.ceil(delta / 60000))
      const minute = `${minutes} ${tr(t, 'qUnitMinute')}`
      if (minutes < 60) return tr(t, 'qResetsIn', { value: minute })
      const hours = Math.floor(minutes / 60)
      if (hours < 48) {
        const rest = minutes % 60
        const hour = `${hours} ${tr(t, 'qUnitHour')}`
        return tr(t, 'qResetsIn', { value: rest === 0 ? hour : `${hour} ${rest} ${tr(t, 'qUnitMinute')}` })
      }
      return tr(t, 'qResetsIn', { value: `${Math.round(hours / 24)} ${tr(t, 'qUnitDay')}` })
    }

    /** A ring that reads as a gauge: the arc is what is left. */
    function Ring(props) {
      const size = props.size ?? 14
      const remaining = typeof props.remaining === 'number' ? Math.min(100, Math.max(0, props.remaining)) : null
      const color = props.color ?? toneOf(remaining)
      const stroke = 2
      const radius = (size - stroke) / 2
      const circumference = 2 * Math.PI * radius
      const filled = remaining === null ? 0 : (circumference * remaining) / 100
      return h('svg', {
        width: size,
        height: size,
        viewBox: `0 0 ${size} ${size}`,
        'aria-hidden': true,
        style: { flex: 'none', display: 'block' },
      },
        h('circle', {
          cx: size / 2,
          cy: size / 2,
          r: radius,
          fill: 'none',
          stroke: 'currentColor',
          strokeOpacity: 0.22,
          strokeWidth: stroke,
        }),
        h('circle', {
          cx: size / 2,
          cy: size / 2,
          r: radius,
          fill: 'none',
          stroke: color,
          strokeWidth: stroke,
          strokeLinecap: 'round',
          strokeDasharray: `${filled} ${circumference}`,
          transform: `rotate(-90 ${size / 2} ${size / 2})`,
          style: { transition: 'stroke-dasharray 240ms ease' },
        }),
      )
    }

    /** One thin bar; width is the remaining share. */
    function Bar(props) {
      const remaining = typeof props.remaining === 'number' ? Math.min(100, Math.max(0, props.remaining)) : 0
      return h('div', {
        style: {
          position: 'relative',
          flex: 1,
          minWidth: 40,
          height: 5,
          borderRadius: 999,
          overflow: 'hidden',
        },
        role: 'presentation',
      },
        h('div', {
          style: { position: 'absolute', inset: 0, background: MUTED, opacity: 0.22 },
          'aria-hidden': true,
        }),
        h('div', {
          style: {
            position: 'absolute',
            inset: 0,
            width: `${remaining}%`,
            borderRadius: 999,
            background: props.color ?? toneOf(remaining),
            transition: 'width 240ms ease',
          },
        }),
      )
    }

    function StatusDot(props) {
      return h('span', {
        title: props.title,
        style: {
          width: 6,
          height: 6,
          flex: 'none',
          borderRadius: 999,
          background: props.color,
          opacity: props.dim === true ? 0.45 : 1,
          boxShadow: props.active === true ? `0 0 0 2px ${props.color}33` : 'none',
        },
      })
    }

    /** The sidebar-foot seat. */
    function QuotaFooter(props) {
      const state = useStore(props.store)
      const layout = useStore(props.layout)
      const footerState = useStore(props.footerMode)
      const footerMode = footerState?.mode === 'compact' || footerState?.mode === 'full'
        ? footerState.mode
        : 'auto'
      const wide = props.wide === true
      const compact = wide === false
        || footerMode === 'compact'
        || (footerMode !== 'full' && layout?.other === true)
      const t = props.t
      const [hover, setHover] = React.useState(false)
      const data = state.data
      const entries = Array.isArray(data?.entries) ? data.entries : []
      // Never fall back to the first slot: showing a standby key's allowance as
      // the current one is worse than admitting the slot is unknown.
      const focused = entries.find((entry) => entry.active === true) ?? null
      const window = tightest(focused)
      const remaining = typeof window?.remainingPercent === 'number' ? window.remainingPercent : null
      const color = toneOf(remaining)
      const waiting = data === null && state.error === null
      const shortLabel = typeof focused?.label === 'string'
        ? focused.label.replace(/^Key\s+/i, '')
        : (focused === null ? null : String(focused.label))
      const headline = remaining === null
        ? (waiting ? '…' : '—')
        : `${shortName(t, window.id)} ${tr(t, 'qRemaining', { value: remaining })}`

      const lines = [tr(t, 'qTitle')]
      if (waiting) lines.push(tr(t, 'qReading'))
      if (focused === null && entries.length > 0) lines.push(tr(t, 'qNoActive'))
      for (const entry of entries) {
        const worst = tightest(entry)
        const share = typeof worst?.remainingPercent === 'number'
          ? tr(t, 'qRemaining', { value: worst.remainingPercent })
          : (entry.configured === false ? tr(t, 'qNotConfigured') : '—')
        lines.push(`${entry.label}${entry.active === true ? ` · ${tr(t, 'inUse')}` : ''} · ${share}`)
      }
      if (entries.length === 0 && state.error !== null) lines.push(tr(t, 'qLoadFailed', { value: state.error }))
      const tip = lines.join('\n')

      const ring = h(Ring, { size: compact ? 18 : 14, remaining, color })
      const content = compact
        ? ring
        : [
            ring,
            h('span', {
              style: {
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                minWidth: 0,
                color: state.error !== null && data === null ? MUTED : LABEL,
              },
            }, tr(t, 'qFooterLabel')),
            h('span', { style: { flex: 1 } }),
            entries.length > 1
              ? h('span', { style: { display: 'flex', alignItems: 'center', gap: 3 } },
                  ...entries.map((entry) => {
                    const worst = tightest(entry)
                    return h(StatusDot, {
                      key: entry.ref,
                      color: entry.configured === false ? IDLE : toneOf(worst?.remainingPercent),
                      active: entry.active === true,
                      dim: entry.active !== true,
                      title: entry.label,
                    })
                  }),
                )
              : null,
            shortLabel !== null && remaining !== null
              ? h('span', {
                  style: {
                    color: MUTED,
                    fontVariantNumeric: 'tabular-nums',
                    whiteSpace: 'nowrap',
                    flex: 'none',
                  },
                }, shortLabel)
              : null,
            h('span', {
              style: {
                fontVariantNumeric: 'tabular-nums',
                color: remaining === null ? MUTED : color,
                whiteSpace: 'nowrap',
                flex: 'none',
              },
            }, headline),
          ]

      const compactStyle = {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flex: '0 0 auto',
        alignSelf: 'center',
        width: 32,
        height: 32,
        boxSizing: 'border-box',
        padding: 0,
        margin: '0 2px 0 4px',
        borderRadius: 8,
        border: `1px solid ${hover || state.open === true ? BORDER_STRONG : 'transparent'}`,
        background: hover || state.open === true ? HOVER : 'transparent',
        cursor: 'pointer',
        transition: 'background 120ms ease, border-color 120ms ease',
      }
      const fullStyle = {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: 6,
        flex: '1 1 auto',
        width: 'auto',
        minWidth: 0,
        height: 30,
        padding: '0 8px',
        borderRadius: 8,
        border: `1px solid ${hover || state.open === true ? BORDER_STRONG : 'transparent'}`,
        background: hover || state.open === true ? HOVER : 'transparent',
        color: LABEL,
        font: 'inherit',
        fontSize: 12,
        cursor: 'pointer',
        textAlign: 'left',
        transition: 'background 120ms ease, border-color 120ms ease',
      }

      return h('button', {
        type: 'button',
        title: tip,
        'aria-haspopup': 'dialog',
        'aria-expanded': state.open === true,
        'aria-label': tr(t, 'qFooterLabel'),
        onClick: () => props.actions.toggle(),
        onMouseEnter: () => setHover(true),
        onMouseLeave: () => setHover(false),
        style: compact ? compactStyle : fullStyle,
      },
        content,
      )
    }

    function QuotaEntry(props) {
      const { entry, t, now, duplicate, polling } = props
      const worst = tightest(entry)
      const headlineRemaining = typeof worst?.remainingPercent === 'number' ? worst.remainingPercent : null
      const color = toneOf(headlineRemaining)
      const windows = Array.isArray(entry.windows) ? entry.windows : []
      // `configured` is three-state: null means "not read yet", false means "no key stored".
      const unknown = entry.configured !== true
      const empty = entry.configured === false
      return h('div', {
        style: {
          display: 'grid',
          gap: 4,
          padding: '6px 8px',
          borderRadius: 8,
          border: `1px solid ${entry.active === true ? BRAND : BORDER}`,
          background: entry.active === true ? HOVER : 'transparent',
        },
      },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 } },
          h(StatusDot, { color: unknown ? IDLE : color, active: entry.active === true }),
          h('span', { style: { fontWeight: entry.active === true ? 600 : 400, fontSize: 12 } }, entry.label),
          entry.active === true
            ? h('span', { style: { fontSize: 10, color: BRAND } },
                duplicate === true ? `${tr(t, 'inUse')} · ${tr(t, 'qSameKey')}` : tr(t, 'inUse'))
            : null,
          entry.stale === true && typeof entry.fetchedAt === 'number' && entry.fetchedAt > 0
            ? h('span', { style: { fontSize: 10, color: WARN } },
                tr(t, 'qStale', { value: clockOf(entry.fetchedAt) }))
            : null,
          h('span', { style: { flex: 1 } }),
          h('span', {
            style: {
              fontSize: 11,
              fontVariantNumeric: 'tabular-nums',
              color: headlineRemaining === null ? MUTED : color,
            },
          }, headlineRemaining === null ? '—' : tr(t, 'qRemaining', { value: headlineRemaining })),
        ),
        empty
          ? h('span', { style: { fontSize: 11, color: MUTED } }, tr(t, 'qNotConfigured'))
          : null,
        unknown && !empty
          ? h('span', { style: { fontSize: 11, color: MUTED } },
              polling === false ? tr(t, 'qDisabled') : tr(t, 'qReading'))
          : null,
        !empty && entry.error !== null && entry.error !== undefined
          ? h('span', {
              style: { fontSize: 11, color: DANGER, overflowWrap: 'anywhere' },
            }, windows.length > 0
              ? tr(t, 'qLoadFailed', { value: entry.error })
              : entry.error)
          : null,
        windows.length === 0 && !empty && !unknown && entry.error == null
          ? h('span', { style: { fontSize: 11, color: MUTED } }, '—')
          : null,
        ...windows.map((window) => {
          const left = typeof window.remainingPercent === 'number' ? window.remainingPercent : 0
          const resetText = resetsIn(t, window.resetsAt, now)
          const abnormal = typeof window.status === 'string' && window.status !== 'ok'
          return h('div', {
            key: window.id,
            style: { display: 'grid', gap: 3 },
          },
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 } },
              h('span', { style: { width: 32, flex: 'none', color: MUTED } }, shortName(t, window.id)),
              h('span', {
                style: {
                  color: toneOf(left),
                  fontVariantNumeric: 'tabular-nums',
                  flex: 'none',
                  minWidth: 48,
                  whiteSpace: 'nowrap',
                },
              }, left === 0 ? tr(t, 'qUsedUp') : tr(t, 'qRemaining', { value: left })),
              h(Bar, { remaining: left, color: toneOf(left) }),
            ),
            resetText.length > 0 || abnormal
              ? h('div', { style: { display: 'flex', gap: 6, paddingLeft: 38, fontSize: 10, color: MUTED } },
                  abnormal
                    ? h('span', { style: { color: window.status === 'rate-limited' ? DANGER : WARN } },
                        window.status === 'rate-limited' ? tr(t, 'qThrottled') : String(window.status))
                    : null,
                  resetText.length > 0 ? h('span', null, resetText) : null,
                )
              : null,
          )
        }),
      )
    }

    /** The detail card; renders nothing while closed. */
    function QuotaDetails(props) {
      const state = useStore(props.store)
      const t = props.t
      const open = state.open === true
      const [tick, setTick] = React.useState(0)
      const now = Date.now()

      React.useEffect(() => {
        if (!open) return undefined
        const onKey = (event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            props.actions.close()
          }
        }
        document.addEventListener('keydown', onKey)
        // The reset countdown is the one live value here; re-render it without a fetch.
        const beat = setInterval(() => setTick((value) => value + 1), 30_000)
        return () => {
          document.removeEventListener('keydown', onKey)
          clearInterval(beat)
        }
      }, [open, props.actions])

      if (!open) return null

      const data = state.data
      const entries = Array.isArray(data?.entries) ? data.entries : []
      const updatedAt = typeof data?.generatedAt === 'number' ? data.generatedAt : 0
      const refreshLabel = state.loading === true ? tr(t, 'qRefreshing') : tr(t, 'qRefresh')
      const intervalSeconds = typeof data?.intervalMs === 'number' ? Math.round(data.intervalMs / 1000) : 60
      const waiting = data === null && state.error === null
      const activeCount = entries.filter((entry) => entry.active === true).length
      let activeSeen = 0
      const focused = entries.find((entry) => entry.active === true) ?? null
      const focusedWindow = tightest(focused)
      const focusedRemaining = typeof focusedWindow?.remainingPercent === 'number'
        ? focusedWindow.remainingPercent
        : null

      return h('div', {
        style: {
          position: 'fixed',
          inset: 0,
          zIndex: 40,
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'flex-start',
          padding: 10,
          background: 'var(--dsw-alias-bg-mask-1, rgba(0,0,0,.16))',
        },
        onMouseDown: (event) => {
          if (event.target === event.currentTarget) props.actions.close()
        },
      },
        h('div', {
          role: 'dialog',
          'aria-modal': true,
          'aria-label': tr(t, 'qTitle'),
          'data-tick': tick,
          style: {
            width: 296,
            maxWidth: 'calc(100vw - 20px)',
            // Keep clear of the frame's own title row: the card grows upward from
            // the bottom, so a tall card would otherwise land on the app controls.
            maxHeight: 'calc(100vh - 132px)',
            overflow: 'auto',
            display: 'grid',
            gap: 7,
            padding: 10,
            borderRadius: 10,
            border: `1px solid ${BORDER}`,
            background: SURFACE,
            color: LABEL,
            boxShadow: '0 14px 34px rgba(0,0,0,.24)',
          },
        },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
            h(Ring, { size: 14, remaining: focusedRemaining }),
            h('strong', { style: { fontSize: 12, whiteSpace: 'nowrap' } }, tr(t, 'qTitle')),
            h('span', { style: { flex: 1 } }),
            h('button', {
              type: 'button',
              onClick: () => void props.actions.load(true),
              disabled: state.loading === true,
              style: {
                // Keep the hit area at a comfortable size; the card got smaller, the
                // two controls did not.
                padding: '4px 9px',
                borderRadius: 6,
                border: `1px solid ${BORDER}`,
                background: 'transparent',
                color: LABEL,
                font: 'inherit',
                fontSize: 11,
                lineHeight: '14px',
                cursor: state.loading === true ? 'progress' : 'pointer',
                opacity: state.loading === true ? 0.6 : 1,
              },
            }, refreshLabel),
            h('button', {
              type: 'button',
              onClick: () => props.actions.close(),
              'aria-label': tr(t, 'qClose'),
              style: {
                width: 24,
                height: 24,
                display: 'grid',
                placeItems: 'center',
                borderRadius: 6,
                border: `1px solid transparent`,
                background: 'transparent',
                color: MUTED,
                font: 'inherit',
                fontSize: 12,
                cursor: 'pointer',
              },
            }, '✕'),
          ),
          entries.length === 0
            ? h('p', { style: { margin: 0, fontSize: 11, color: MUTED } },
                waiting
                  ? tr(t, 'qReading')
                  : (state.error !== null ? tr(t, 'qLoadFailed', { value: state.error }) : tr(t, 'qUnavailable')))
            : h('div', { style: { display: 'grid', gap: 6 } },
                ...entries.map((entry) => {
                  const duplicate = entry.active === true && activeCount > 1 && activeSeen > 0
                  if (entry.active === true) activeSeen += 1
                  return h(QuotaEntry, {
                    key: entry.ref,
                    entry,
                    t,
                    now,
                    duplicate,
                    polling: data?.enabled !== false,
                  })
                }),
              ),
          h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: 10, color: MUTED } },
            updatedAt > 0 ? h('span', null, tr(t, 'qUpdated', { value: clockOf(updatedAt) })) : null,
            data?.enabled === false
              ? h('span', null, tr(t, 'qDisabled'))
              : h('span', null, tr(t, 'qAutoEvery', { value: intervalSeconds })),
            state.error !== null && data !== null
              ? h('span', { style: { color: DANGER } }, tr(t, 'qLoadFailed', { value: state.error }))
              : null,
          ),
        ),
      )
    }

    return {
      inject: ['slots', 'locale', 'configForms', 'remote', 'remote.credentials'],
      apply(ctx) {
        const disposers = []
        const cleanup = () => {
          for (const dispose of disposers.splice(0)) {
            try {
              if (typeof dispose === 'function') dispose()
            } catch {
              /* best effort */
            }
          }
        }
        if (typeof ctx.slots?.inject !== 'function' || typeof ctx.slots?.register !== 'function') {
          try { ctx.logger?.warn?.('opencode-go: slots unavailable; the seats are skipped') } catch {}
          return cleanup
        }

        const bound = typeof ctx.locale?.bind === 'function' ? ctx.locale.bind(NS) : null
        if (typeof ctx.locale?.register === 'function') {
          disposers.push(ctx.effect(() => ctx.locale.register(NS, STRINGS), 'opencode-go: dictionaries'))
        }

        // The footer layout is a browser preference, not profile configuration.
        // Keeping it in localStorage avoids a Host config write for a UI choice.
        const readFooterMode = () => {
          try {
            const stored = window.localStorage?.getItem(FOOTER_MODE_KEY)
            return stored === 'compact' || stored === 'full' ? stored : 'auto'
          } catch {
            return 'auto'
          }
        }
        const footerMode = createStore({ mode: readFooterMode() })
        const setFooterMode = (mode) => {
          const next = mode === 'compact' || mode === 'full' ? mode : 'auto'
          footerMode.set({ mode: next })
          try {
            window.localStorage?.setItem(FOOTER_MODE_KEY, next)
          } catch {
            /* private mode or storage quota: the in-memory choice still applies */
          }
        }
        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
          const onStorage = (event) => {
            if (event?.key !== FOOTER_MODE_KEY) return
            footerMode.set({ mode: readFooterMode() })
          }
          window.addEventListener('storage', onStorage)
          disposers.push(() => window.removeEventListener('storage', onStorage))
        }

        // Settings section. Without a served config namespace the seat is skipped,
        // but the quota panel below still works.
        let scope
        if (typeof ctx.configForms?.get === 'function') {
          try {
            scope = ctx.configForms.get(ENTRY)
          } catch (thrown) {
            try {
              ctx.logger?.warn?.(`opencode-go: settings namespace "${ENTRY}" is not served (${String((thrown && thrown.message) || thrown)}); Settings section skipped`)
            } catch {}
          }
          if (scope !== undefined) {
            disposers.push(ctx.effect(() => ctx.slots.inject('settings.section', () => ctx.slots.register({
              name: 'settings.section',
              id: SECTION_ID,
              order: 57,
              label: () => tr(bound, 'title'),
              locale: NS,
              inject: () => ({ scope, remote: ctx.remote, footerMode, setFooterMode }),
            }, KeySection)), 'opencode-go: settings section'))
          }
        }

        // Quota panel: one store, two seats, one poll.
        const store = createStore({ data: null, error: null, loading: false, open: false, at: 0 })
        let inFlight = null

        const load = (force) => {
          if (inFlight !== null) return inFlight
          store.set({ ...store.get(), loading: true })
          inFlight = (async () => {
            try {
              const response = await fetch(`${SNAPSHOT}${force === true ? '?refresh=1' : ''}`, {
                credentials: 'same-origin',
                headers: { accept: 'application/json' },
              })
              if (!response.ok) throw new Error(`HTTP ${response.status}`)
              const data = await response.json()
              if (data?.ok !== true) throw new Error(String(data?.error ?? 'snapshot rejected'))
              store.set({ ...store.get(), data, error: null, loading: false, at: Date.now() })
            } catch (thrown) {
              store.set({ ...store.get(), error: String((thrown && thrown.message) || thrown), loading: false })
            }
          })()
          inFlight = inFlight.then(() => { inFlight = null })
          return inFlight
        }

        const actions = {
          load,
          toggle: () => {
            const next = store.get().open !== true
            store.set({ ...store.get(), open: next })
            // Opening the card is the moment the standby keys are worth asking
            // about; the timer only follows the key in force.
            if (next) void load(true)
          },
          close: () => store.set({ ...store.get(), open: false }),
        }

        const footerLayout = createStore({ other: false })
        const syncFooterLayout = () => {
          let entries = []
          try {
            if (typeof ctx.slots.entriesOfSlot === 'function') {
              entries = ctx.slots.entriesOfSlot('sidebar.footer.action') ?? []
            }
          } catch {
            /* best effort: fall back to the non-compact layout */
          }
          const other = entries.some((entry) => entry?.options?.id !== FOOTER_ID)
          if (footerLayout.get().other !== other) footerLayout.set({ other })
        }
        if (typeof ctx.slots.subscribe === 'function') {
          disposers.push(ctx.effect(() => ctx.slots.subscribe('sidebar.footer.action', syncFooterLayout), 'opencode-go: footer layout'))
        }

        disposers.push(ctx.effect(() => {
          void load(false)
          const timer = setInterval(() => { void load(false) }, 60_000)
          const onVisible = () => { if (document.visibilityState === 'visible') void load(false) }
          document.addEventListener('visibilitychange', onVisible)
          return () => {
            clearInterval(timer)
            document.removeEventListener('visibilitychange', onVisible)
          }
        }, 'opencode-go: quota polling'))

        disposers.push(ctx.effect(() => ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
        name: 'sidebar.footer.action',
        id: FOOTER_ID,
        order: 5,
          label: () => tr(bound, 'qFooterLabel'),
          locale: NS,
          inject: () => ({ store, actions, layout: footerLayout, footerMode }),
        }, QuotaFooter)), 'opencode-go: sidebar foot'))
        syncFooterLayout()

        disposers.push(ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: OVERLAY_ID,
          locale: NS,
          inject: () => ({ store, actions }),
        }, QuotaDetails)), 'opencode-go: details card'))

        return cleanup
      },
    }
  },
})
