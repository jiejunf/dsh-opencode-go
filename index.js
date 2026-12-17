/**
 * OpenCode Go — Host half: the channel key switch **and** the quota reader.
 *
 * One channel (`opencode-go`), one model, N keys. Every slot is its own credential
 * *reference* in the DSH credential store; switching copies the selected slot's
 * value into the channel reference the model profile resolves (`apiKeyEnv`). The
 * slot references are separate, so rotating never destroys a key: the channel
 * reference is the only thing overwritten.
 *
 * Exhausted-quota failures (`QUOTA` / `ACCOUNT_QUOTA`, or a message that names a
 * quota/balance) trigger one automatic switch to the next configured slot and let
 * the step retry with that key.
 *
 * The same slot list also feeds the quota panel: each slot's key is asked for the
 * subscription usage (5-hour / weekly / monthly windows) and the result is served to
 * the browser over a same-origin route. The key never leaves the Host.
 *
 * @module dsh-opencode-go
 */
import { createHash } from 'node:crypto'
import z from '@deepseek-ai/schemastery'

/** Cordis plugin name used by Loader diagnostics. */
export const name = 'opencode-go-keys'

/** The credential seam is the whole point; without it the plugin stays inactive. */
export const inject = ['credentials']

/** Failure codes that mean "this key is out of quota" rather than "retry me". */
const ROTATE_CODES = new Set(['QUOTA', 'ACCOUNT_QUOTA'])

/** Wording providers and gateways use when a key is exhausted. */
const QUOTA_HINT = /(quota|insufficient[_ ]?(quota|balance|credit)|out of credit|balance|额度|余额|欠费)/i

/** Route prefix owned by the quota surface. */
const ROUTE_PREFIX = '/api/opencode-go'

/** Exact path the browser half polls. */
const SNAPSHOT_PATH = `${ROUTE_PREFIX}/snapshot`

/** Current usage endpoint. */
const DEFAULT_ENDPOINT = 'https://opencode.ai/inference/go/v1/usage'

/** Older spelling, kept because the gateway still answers it. */
const LEGACY_ENDPOINT = 'https://opencode.ai/zen/go/v1/usage'

/** Window ids in the order the plan states them; anything else sorts after. */
const WINDOW_ORDER = ['rolling', 'weekly', 'monthly']

/** Locale-independent fallback labels for the known windows. */
const WINDOW_LABELS = { rolling: 'rolling', weekly: 'weekly', monthly: 'monthly' }

/** A successful reading stays usable this long. */
const FRESH_MS = 60_000

/** A failed reading is retried after this long. */
const RETRY_MS = 15_000

/** An explicit refresh from the page waits this long between queries per key. */
const FLOOR_MS = 10_000

/** An opportunistic refresh after a turn is gentler: the gateway caches a minute anyway. */
const TURN_FLOOR_MS = 30_000

/** How long past the stated reset an exhausted window is re-checked. */
const RESET_MARGIN_MS = 60_000

/** Floor for the wait above, so a bogus or already-past reset cannot spin the loop. */
const MIN_THROTTLE_WAIT_MS = 60_000

/** A standby slot is only re-read when its numbers are asked for and are older than this. */
const STANDBY_LOOKUP_MS = 5 * 60_000

/**
 * Row configuration. The switch fields are `.volatile()`: the Host settings service
 * serves volatile fields to the browser half, and an in-place write is what lets a
 * click take effect without a profile restart.
 */
export const Config = z.object({
  targetRef: z
    .string()
    .default('OPENCODE_GO_API_KEY')
    .description('Credential reference the channel profile resolves (its apiKeyEnv); every switch writes this one.')
    .volatile(),
  provider: z
    .string()
    .default('opencode-go')
    .description('Provider route whose quota failures may rotate the key; failures from other providers are left alone.')
    .volatile(),
  refs: z
    .array(z.string())
    .default(['OPENCODE_GO_KEY_A', 'OPENCODE_GO_KEY_B', 'OPENCODE_GO_KEY_C'])
    .description('Credential reference holding each slot own key, in slot order. These are never overwritten by a switch, and the quota panel reads the same list.')
    .volatile(),
  labels: z
    .array(z.string())
    .default(['Key A', 'Key B', 'Key C'])
    .description('Labels shown by the Settings section and the quota panel, in slot order.')
    .volatile(),
  active: z
    .number()
    .step(1)
    .min(1)
    .default(1)
    .description('Selected slot (1-based).')
    .volatile(),
  nonce: z
    .string()
    .default('')
    .description('Client-issued token so a repeated click re-applies the selection.')
    .volatile(),
  autoRotate: z
    .boolean()
    .default(true)
    .description('Switch to the next configured slot when the provider reports exhausted quota, then retry the step once per slot.')
    .volatile(),
  lastRotation: z
    .string()
    .default('')
    .description('Outcome of the last automatic quota rotation, shown by the Settings section.')
    .volatile(),
  quotaPolling: z
    .boolean()
    .default(true)
    .description('Read the subscription quota on a timer. Turn off to keep the route serving whatever is already cached.'),
  intervalMs: z
    .number()
    .step(1000)
    .min(15000)
    .max(3600000)
    .default(60000)
    .description('How often to re-read the quota of the key in force, in milliseconds. 60000 matches the gateway cache.'),
  timeoutMs: z
    .number()
    .step(1000)
    .min(2000)
    .max(60000)
    .default(15000)
    .description('Per-query network timeout, in milliseconds.'),
  endpoint: z
    .string()
    .default(DEFAULT_ENDPOINT)
    .description('Usage endpoint. A 404 or 405 falls back to the older /zen/go/v1/usage spelling of the same API.'),
})

/**
 * Read one configuration field whether it arrives as a live volatile reference or
 * as a plain value.
 * @param {unknown} config - the row configuration.
 * @param {string} field - field name.
 * @param {any} fallback - value when the field is absent.
 * @returns {any} the current value.
 */
function fieldValue(config, field, fallback) {
  const value = config?.[field]
  if (value !== null && typeof value === 'object' && typeof value.get === 'function') {
    try {
      return value.get()
    } catch {
      return fallback
    }
  }
  return value === undefined || value === null ? fallback : value
}

/** Letter suffix for a slot index (A, B, … Z, A2, B2 …). */
function slotLetter(index) {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  if (index < 26) return letters[index]
  return letters[index % 26] + String(Math.floor(index / 26) + 1)
}

/** Read the whole slot selection from the row configuration. */
function readSlots(config) {
  const targetRef = String(fieldValue(config, 'targetRef', 'OPENCODE_GO_API_KEY'))
  const refs = (fieldValue(config, 'refs', []) ?? []).map((ref) => String(ref))
  const labels = (fieldValue(config, 'labels', []) ?? []).map((label) => String(label))
  const rawActive = Number(fieldValue(config, 'active', 1))
  const active = Number.isSafeInteger(rawActive) ? rawActive : 1
  return { targetRef, refs, labels, active }
}

/** Read the quota half of the row configuration. */
function readQuota(config) {
  const rawInterval = Number(fieldValue(config, 'intervalMs', 60000))
  const rawTimeout = Number(fieldValue(config, 'timeoutMs', 15000))
  const endpoint = String(fieldValue(config, 'endpoint', DEFAULT_ENDPOINT) ?? DEFAULT_ENDPOINT).trim()
  return {
    polling: fieldValue(config, 'quotaPolling', true) !== false,
    intervalMs: Number.isFinite(rawInterval) ? Math.min(3_600_000, Math.max(15_000, rawInterval)) : 60_000,
    timeoutMs: Number.isFinite(rawTimeout) ? Math.min(60_000, Math.max(2_000, rawTimeout)) : 15_000,
    endpoint: endpoint.length > 0 ? endpoint : DEFAULT_ENDPOINT,
  }
}

/** Clamp one percentage into 0..100 and round it. */
function percent(value) {
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return null
  return Math.min(100, Math.max(0, Math.round(numeric)))
}

/**
 * Project the gateway payload into the windows the browser draws.
 * @param {unknown} payload - parsed JSON body.
 * @returns {Array<object> | null} windows, or `null` when the body is not the usage document.
 */
function readWindows(payload) {
  const usage = payload?.usage
  if (usage === null || typeof usage !== 'object' || Array.isArray(usage)) return null
  const windows = []
  for (const [id, raw] of Object.entries(usage)) {
    if (raw === null || typeof raw !== 'object') continue
    const used = percent(raw.percent)
    if (used === null) continue
    windows.push({
      id,
      status: typeof raw.status === 'string' ? raw.status : 'unknown',
      usedPercent: used,
      remainingPercent: 100 - used,
      resetsAt: typeof raw.resetsAt === 'string' ? raw.resetsAt : null,
    })
  }
  if (windows.length === 0) return null
  windows.sort((left, right) => {
    const a = WINDOW_ORDER.indexOf(left.id)
    const b = WINDOW_ORDER.indexOf(right.id)
    if (a === -1 && b === -1) return left.id.localeCompare(right.id)
    if (a === -1) return 1
    if (b === -1) return -1
    return a - b
  })
  return windows
}

/** Stable label for a window id; the browser translates the known three. */
function windowLabel(id) {
  return WINDOW_LABELS[id] ?? id
}

/** Hash a credential value so the snapshot can compare values without carrying them. */
function fingerprint(value) {
  return createHash('sha256').update(value).digest('hex')
}

/**
 * When a key can next say anything new. A window the gateway marks as anything
 * other than `ok`, or one that is already at 0% left, is exhausted: re-asking
 * before its reset can only repeat that answer, so the next query is scheduled for
 * the earliest reset among those windows. `0` means "no exhausted window, keep the
 * ordinary cadence".
 * @param {Array<object>} windows - the windows just read.
 * @param {number} now - reading time.
 * @returns {number} epoch milliseconds, or 0.
 */
function nextQueryAtFrom(windows, now) {
  let earliest = Number.POSITIVE_INFINITY
  for (const window of windows) {
    const throttled = typeof window.status === 'string' && window.status !== 'ok'
    const drained = window.remainingPercent === 0
    if (!throttled && !drained) continue
    const at = typeof window.resetsAt === 'string' ? Date.parse(window.resetsAt) : Number.NaN
    if (Number.isFinite(at)) earliest = Math.min(earliest, at)
  }
  if (!Number.isFinite(earliest)) return 0
  return now + Math.max(earliest - now + RESET_MARGIN_MS, MIN_THROTTLE_WAIT_MS)
}

/**
 * Read one endpoint once.
 * @param {string} url - absolute usage endpoint.
 * @param {string} key - bearer credential.
 * @param {number} timeoutMs - network timeout.
 * @returns {Promise<{ status: number, body: string }>} the raw answer.
 */
async function requestUsage(url, key, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  if (typeof timer?.unref === 'function') timer.unref()
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { authorization: `Bearer ${key}`, accept: 'application/json' },
      signal: controller.signal,
    })
    const body = await response.text()
    return { status: response.status, body }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Turn one raw answer into either windows or a human-readable failure.
 * @param {{ status: number, body: string }} answer - the raw answer.
 * @returns {{ windows: Array<object> } | { error: string, code: string }} reading or failure.
 */
function interpret(answer) {
  const { status, body } = answer
  if (status === 200) {
    let payload
    try {
      payload = JSON.parse(body)
    } catch {
      return { error: '返回内容不是 JSON', code: 'MALFORMED' }
    }
    const windows = readWindows(payload)
    if (windows === null) return { error: '返回里没有可用的额度窗口', code: 'MALFORMED' }
    return { windows }
  }
  if (status === 401 || status === 403) return { error: '这把 key 被拒绝了', code: 'UNAUTHORIZED' }
  if (status === 429) return { error: '查询过于频繁，稍后重试', code: 'THROTTLED' }
  if (status === 404 || status === 405) return { error: '额度接口不存在', code: 'NOT_FOUND' }
  const hint = body.slice(0, 160).replace(/\s+/g, ' ').trim()
  return { error: `HTTP ${status}${hint ? `：${hint}` : ''}`, code: 'HTTP' }
}

/**
 * Mount the switch and the quota reader.
 * @param {any} ctx - the Cordis context.
 * @param {any} config - the validated row configuration.
 */
export function apply(ctx, config) {
  const logger = ctx.logger

  // Self-rendered Settings section: opt out of auto-generated schema pages.
  try {
    ctx.inject?.(['settings'], (child) => {
      child.effect?.(() => {
        child.settings?.configure?.({ auto: false }, ctx.fiber)
        return () => undefined
      }, 'opencode-go settings auto:false')
    })
  } catch (error) {
    logger?.warn(`opencode-go: settings.configure skipped (${String(error?.message ?? error)})`)
  }

  const resolveRef = async (ref) => {
    const hit = await ctx.credentials.resolve(ref)
    return hit === undefined || hit.value.length === 0 ? undefined : hit.value
  }

  // One-time repair of the v1.2 layout, where slot 1 WAS the channel reference:
  // every switch overwrote that slot's stored key. Move each slot onto its own
  // reference and copy the values across before anything is applied.
  const migrateLegacyLayout = () => {
    const { targetRef, refs, labels } = readSlots(config)
    if (refs.length === 0 || !refs.includes(targetRef)) return
    const nextRefs = refs.map((ref, index) => (
      ref === targetRef || /^OPENCODE_GO_API_KEY_\d+$/.test(ref)
        ? `OPENCODE_GO_KEY_${slotLetter(index)}`
        : ref
    ))
    const nextLabels = Array.from({ length: nextRefs.length }, (_, i) => labels[i] ?? `Key ${slotLetter(i)}`)
    logger?.info?.(`opencode-go: migrating legacy slots ${JSON.stringify(refs)} -> ${JSON.stringify(nextRefs)}`)
    void (async () => {
      for (let index = 0; index < refs.length; index += 1) {
        if (nextRefs[index] === refs[index]) continue
        const source = index === 0 ? targetRef : refs[index]
        try {
          const value = await resolveRef(source)
          if (value !== undefined) await ctx.credentials.set(nextRefs[index], value)
        } catch (error) {
          logger?.warn?.(`opencode-go: migrating ${source} -> ${nextRefs[index]} failed: ${String(error?.message ?? error)}`)
        }
      }
    })()
    // Persist after the install/HMR transaction closes: an edit started inside
    // the reload that applied this version is dropped as a nested transaction.
    setTimeout(() => {
      try {
        const editor = ctx.get?.('configEditor')
        const entry = ctx.fiber?.entry
          ?? (typeof editor?.entries === 'function'
            ? editor.entries().find((row) => row?.options?.id === 'opencode-go-keys' || row?.options?.id === 'opencode-go')
            : undefined)
        if (editor === undefined || entry === undefined) {
          logger?.warn?.('opencode-go: migrated slot values but could not address the row to persist the new refs')
          return
        }
        void Promise.resolve(editor.edit(entry, (current) => ({ ...current, refs: nextRefs, labels: nextLabels })))
          .catch((error) => logger?.warn?.(`opencode-go: persisting the migrated slots failed (${String(error?.message ?? error)})`))
      } catch (error) {
        logger?.warn?.(`opencode-go: persisting the migrated slots failed (${String(error?.message ?? error)})`)
      }
    }, 1500)
  }

  migrateLegacyLayout()

  let appliedSignature

  const applySelection = async () => {
    const { targetRef, refs, labels, active } = readSlots(config)
    const nonce = String(fieldValue(config, 'nonce', ''))

    // The selection only needs one write per distinct request. `nonce` makes a
    // repeated click on the active slot a new request, which re-reads the
    // reference after the user edited it.
    const signature = `${targetRef}\u0000${refs.join(',')}\u0000${active}\u0000${nonce}`
    if (appliedSignature === signature) return

    try {
      if (refs.length === 0) {
        logger?.warn('opencode-go: no credential references configured; nothing applied')
        return
      }
      if (active < 1 || active > refs.length) {
        logger?.warn(`opencode-go: selected slot ${active} is outside 1..${refs.length}; nothing applied`)
        return
      }
      const sourceRef = refs[active - 1]
      const label = labels[active - 1] || `slot ${active}`

      let value
      try {
        value = await resolveRef(sourceRef)
      } catch (error) {
        logger?.error?.(`opencode-go: resolving ${sourceRef} failed: ${String(error?.message ?? error)}`)
        return
      }
      if (value === undefined) {
        // First run after the slot layout changed: adopt the key already stored
        // in the channel reference instead of demanding a re-entry.
        if (sourceRef === refs[0]) {
          try {
            const current = await resolveRef(targetRef)
            if (current !== undefined) {
              await ctx.credentials.set(sourceRef, current)
              value = current
              logger?.info?.(`opencode-go: adopted the existing ${targetRef} value into slot 1 (${sourceRef})`)
            }
          } catch (error) {
            logger?.warn?.(`opencode-go: adopting ${targetRef} into ${sourceRef} failed: ${String(error?.message ?? error)}`)
          }
        }
        if (value === undefined) {
          // Keep the previous key in force rather than blanking the channel; the
          // Settings section already shows this slot as unconfigured.
          logger?.warn(`opencode-go: ${sourceRef} is not configured; nothing applied`)
          return
        }
      }

      await ctx.credentials.set(targetRef, value)
      appliedSignature = signature
      logger?.info?.(`opencode-go: ${targetRef} now resolves ${sourceRef} (${label}); the next model request picks it up`)
    } catch (error) {
      logger?.error?.(`opencode-go: switching the credential failed: ${String(error?.message ?? error)}`)
    }
  }

  /**
   * Persist the rotated slot (and why) so the next process start keeps the live
   * key and the settings page can show what happened. Deferred: a config write
   * from inside an apply would nest HMR transactions.
   */
  const persistRotation = (slot, note) => {
    setTimeout(() => {
      try {
        const editor = ctx.get?.('configEditor')
        const entry = ctx.fiber?.entry
        if (editor === undefined || entry === undefined) return
        void Promise.resolve(editor.edit(entry, (current) => ({
          ...current,
          active: slot,
          lastRotation: note,
        }))).catch((error) => {
          logger?.warn?.(`opencode-go: could not persist the rotated slot (${String(error?.message ?? error)})`)
        })
      } catch (error) {
        logger?.warn?.(`opencode-go: could not persist the rotated slot (${String(error?.message ?? error)})`)
      }
    }, 0)
  }

  /** Per-session memory of which slots a turn already tried, so rotation stops. */
  const rotations = new Map()

  ctx.on('agent/request-error', async (payload, next) => {
    const downstream = await next()
    if (String(payload?.provider ?? '') !== String(fieldValue(config, 'provider', 'opencode-go'))) {
      return downstream
    }
    if (downstream !== undefined && downstream.kind === 'retry') return downstream
    if (fieldValue(config, 'autoRotate', true) !== true) return downstream

    const failure = payload?.failure
    const code = String(failure?.code ?? '')
    const message = String(failure?.message ?? '')
    if (!ROTATE_CODES.has(code) && !QUOTA_HINT.test(message)) return downstream
    if (payload?.signal?.aborted === true) return downstream

    const { targetRef, refs, active } = readSlots(config)
    if (refs.length < 2) return downstream

    const sessionKey = String(payload?.agent?.id ?? 'unknown')
    const turn = Number(payload?.turn ?? 0)
    const previous = rotations.get(sessionKey)
    const state = previous === undefined || previous.turn !== turn
      ? { turn, tried: new Set([active]) }
      : previous
    rotations.set(sessionKey, state)

    for (let offset = 1; offset < refs.length; offset += 1) {
      const slot = ((active - 1 + offset) % refs.length) + 1
      if (state.tried.has(slot)) continue
      const ref = refs[slot - 1]
      let value
      try {
        value = await resolveRef(ref)
      } catch {
        state.tried.add(slot)
        continue
      }
      if (value === undefined) {
        state.tried.add(slot)
        continue
      }
      try {
        await ctx.credentials.set(targetRef, value)
      } catch (error) {
        logger?.error?.(`opencode-go: rotating ${targetRef} to ${ref} failed: ${String(error?.message ?? error)}`)
        return downstream
      }
      state.tried.add(slot)
      const label = (fieldValue(config, 'labels', []) ?? [])[slot - 1] || `slot ${slot}`
      const reason = code !== '' ? code : message.slice(0, 80)
      persistRotation(slot, `额度耗尽（${reason}）已自动切到 ${label}`)
      logger?.info?.(`opencode-go: ${payload?.provider ?? 'provider'} reported exhausted quota (${reason}); switched ${targetRef} to ${ref} (${label}) and retrying`)
      return { kind: 'retry' }
    }
    return downstream
  })

  ctx.on('turn/end', ({ agent }) => {
    try {
      rotations.delete(String(agent?.id ?? 'unknown'))
    } catch {
      /* best effort */
    }
  })

  void applySelection()
  ctx.on('loader/volatile-update', () => {
    // A selection change is a credential write; read the fresh values first.
    void applySelection()
  })

  // ---------------------------------------------------------------------------
  // Quota surface. Optional on `webServer`: a profile without an HTTP carrier
  // still gets the key switch, it just has nowhere to draw the panel.
  // ---------------------------------------------------------------------------

  /** ref -> { windows, error, code, fingerprint, configured, fetchedAt, attemptedAt, nextQueryAt } */
  const cache = new Map()

  /** Single-flight so a timer tick and a browser poll never double-query. */
  let inFlight

  /** Latest endpoint that answered, so a fallback sticks for the process. */
  let endpointInForce = ''

  let activeEndpoint = DEFAULT_ENDPOINT

  /** Ask the endpoint, falling back to the older path only when the current one is absent. */
  const queryWindows = async (key, settings) => {
    const primary = settings.endpoint
    const first = await requestUsage(primary, key, settings.timeoutMs)
    if (first.status !== 404 && first.status !== 405) {
      activeEndpoint = primary
      return interpret(first)
    }
    const fallback = primary === LEGACY_ENDPOINT ? DEFAULT_ENDPOINT : LEGACY_ENDPOINT
    const second = await requestUsage(fallback, key, settings.timeoutMs)
    if (second.status !== 404 && second.status !== 405) {
      if (endpointInForce !== fallback) {
        endpointInForce = fallback
        logger?.info?.(`opencode-go: ${primary} answered ${first.status}; using ${fallback} for the usage query`)
      }
      activeEndpoint = fallback
      return interpret(second)
    }
    activeEndpoint = primary
    return { error: '两个额度接口都不存在（404/405）', code: 'NOT_FOUND' }
  }

  /**
   * Refresh the slots that are due.
   *
   * Only the slot whose value is the channel's current key is polled — the others
   * are standby, and their remaining quota cannot change the next request. Standby
   * slots are read on demand instead: when a surface asks for the full picture and
   * their numbers are older than {@link STANDBY_LOOKUP_MS}.
   *
   * Slots are read in parallel: three sequential timeouts would make a cold first
   * paint wait the timeout three times. An exhausted window schedules the next read
   * for its reset instead of polling a key that can only repeat itself, and a
   * changed key value always overrides that schedule.
   * @param {{ floorMs?: number, includeStandby?: boolean }} [options] - `floorMs` is the
   * minimum age worth re-reading when the last reading is fresh; `includeStandby` adds
   * the slots that are not in force.
   * @returns {Promise<void>} completion.
   */
  const refreshAll = async (options) => {
    const quota = readQuota(config)
    if (!quota.polling) return
    const { targetRef, refs } = readSlots(config)
    const floorMs = options?.floorMs
    const includeStandby = options?.includeStandby === true
    const now = Date.now()

    const slots = await Promise.all(refs.map(async (ref) => {
      const value = await resolveRef(ref)
      return { ref, value, print: value === undefined ? undefined : fingerprint(value) }
    }))
    const channelValue = await resolveRef(targetRef)
    const channelPrint = channelValue === undefined ? undefined : fingerprint(channelValue)
    // With no channel value (or no slot holding it) there is no "current" slot to
    // prefer, so every slot keeps the ordinary cadence.
    const activeIndex = channelPrint === undefined
      ? -1
      : slots.findIndex((slot) => slot.print !== undefined && slot.print === channelPrint)

    await Promise.all(slots.map(async ({ ref, value, print }, index) => {
      const previous = cache.get(ref)
      const attemptedAt = Date.now()
      if (value === undefined || print === undefined) {
        // No `error`: an empty slot is a state, not a failure. The client draws it
        // from `configured === false` and keeps it apart from a broken query.
        cache.set(ref, {
          configured: false,
          windows: previous?.windows ?? [],
          error: undefined,
          code: 'UNCONFIGURED',
          fingerprint: undefined,
          fetchedAt: previous?.fetchedAt ?? 0,
          attemptedAt,
          nextQueryAt: 0,
        })
        return
      }
      const active = activeIndex === -1 || index === activeIndex
      const changed = previous !== undefined && previous.fingerprint !== print
      // An exhausted key is parked until its reset, whichever slot it sits in: a
      // retry before then can only repeat "rate limited".
      if (!changed && previous !== undefined && now < (previous.nextQueryAt ?? 0)) return
      if (!active) {
        if (!includeStandby) return
        if (previous !== undefined && now - previous.attemptedAt < STANDBY_LOOKUP_MS) return
      }
      if (active && !changed && previous !== undefined) {
        const base = previous.error === undefined ? FRESH_MS : RETRY_MS
        // A caller-supplied floor may re-read sooner than the fresh window, never
        // sooner than the absolute floor, and never sooner than the retry backoff.
        const due = floorMs === undefined ? base : Math.max(FLOOR_MS, Math.min(floorMs, base))
        if (now - previous.attemptedAt < due) return
      }
      try {
        const reading = await queryWindows(value, quota)
        if (reading.windows !== undefined) {
          const readAt = Date.now()
          cache.set(ref, {
            configured: true,
            windows: reading.windows,
            error: undefined,
            code: undefined,
            fingerprint: print,
            fetchedAt: readAt,
            attemptedAt,
            nextQueryAt: nextQueryAtFrom(reading.windows, readAt),
          })
        } else {
          cache.set(ref, {
            configured: true,
            windows: previous?.windows ?? [],
            error: reading.error,
            code: reading.code,
            fingerprint: print,
            fetchedAt: previous?.fetchedAt ?? 0,
            attemptedAt,
            nextQueryAt: 0,
          })
        }
      } catch (error) {
        const message = String(error?.message ?? error)
        logger?.warn?.(`opencode-go: querying the usage endpoint failed: ${message}`)
        cache.set(ref, {
          configured: true,
          windows: previous?.windows ?? [],
          error: message.trim().length > 0 ? message : '查询失败',
          code: 'FETCH',
          fingerprint: print,
          fetchedAt: previous?.fetchedAt ?? 0,
          attemptedAt,
          nextQueryAt: 0,
        })
      }
    }))
  }

  const refreshNow = (options) => {
    if (inFlight !== undefined) return inFlight
    inFlight = refreshAll(options).catch((error) => {
      logger?.warn?.(`opencode-go: refresh failed: ${String(error?.message ?? error)}`)
    })
    inFlight = inFlight.then(() => {
      inFlight = undefined
    })
    return inFlight
  }

  /** Build the browser snapshot: no credential value, only what the card draws. */
  const buildSnapshot = async () => {
    const quota = readQuota(config)
    const { targetRef, refs, labels } = readSlots(config)
    const channelValue = await resolveRef(targetRef)
    const channelPrint = channelValue === undefined ? undefined : fingerprint(channelValue)
    const generatedAt = Date.now()
    const entries = refs.map((ref, index) => {
      const hit = cache.get(ref)
      const label = labels[index]?.trim() || `Key ${index + 1}`
      const fetchedAt = hit?.fetchedAt ?? 0
      const windows = (hit?.windows ?? []).map((window) => ({
        id: window.id,
        label: windowLabel(window.id),
        status: window.status,
        usedPercent: window.usedPercent,
        remainingPercent: window.remainingPercent,
        resetsAt: window.resetsAt,
      }))
      const nextQueryAt = hit?.nextQueryAt ?? 0
      const attemptedAt = hit?.attemptedAt ?? 0
      // "Stale" means we owe a refresh and have not done it. A key waiting for a
      // quota reset is on schedule, and a standby slot is never polled at all, so
      // neither is stale however old its last reading is.
      const waitingForReset = nextQueryAt > generatedAt
      const overdue = attemptedAt !== 0 && generatedAt - attemptedAt > Math.max(quota.intervalMs * 2, 90_000)
      return {
        ref,
        label,
        // Three-state on purpose: `null` means "this slot has not been read yet",
        // which a surface must not draw as an empty slot.
        configured: hit === undefined ? null : hit.configured === true,
        active: channelPrint !== undefined && hit?.fingerprint !== undefined && hit.fingerprint === channelPrint,
        ok: hit !== undefined && hit.error === undefined && windows.length > 0,
        error: hit?.error ?? null,
        code: hit?.code ?? null,
        fetchedAt,
        ageMs: fetchedAt === 0 ? null : generatedAt - fetchedAt,
        nextQueryAt,
        waitingForReset,
        stale: !waitingForReset && overdue,
        windows,
      }
    })
    // Without a slot matching the channel key every slot keeps the ordinary
    // cadence, so staleness applies to all of them; otherwise only to the one in
    // force, because the standby slots are read on demand by design.
    const anyActive = entries.some((entry) => entry.active === true)
    if (anyActive) {
      for (const entry of entries) {
        if (entry.active !== true) entry.stale = false
      }
    }
    return {
      version: 1,
      ok: true,
      generatedAt,
      intervalMs: quota.intervalMs,
      endpoint: activeEndpoint,
      channelRef: targetRef,
      enabled: quota.polling,
      entries,
    }
  }

  /**
   * Only this machine's own page may read the panel. The data is not secret, but a
   * quota surface should not answer a random site that reaches the loopback port.
   */
  const sameOrigin = (req) => {
    try {
      const host = String(req.headers?.host ?? '').toLowerCase()
      if (host.length === 0) return false
      const origin = String(req.headers?.origin ?? req.headers?.referer ?? '')
      if (origin.length > 0) {
        try {
          return new URL(origin).host.toLowerCase() === host
        } catch {
          return false
        }
      }
      if (String(req.headers?.['sec-fetch-site'] ?? '').toLowerCase() === 'same-origin') return true
      return /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/i.test(host)
    } catch {
      return false
    }
  }

  const sendJson = (res, status, payload) => {
    try {
      res.statusCode = status
      res.setHeader('content-type', 'application/json; charset=utf-8')
      res.setHeader('cache-control', 'no-store')
      res.end(JSON.stringify(payload))
    } catch {
      /* the socket may already be gone */
    }
  }

  const handler = async (req, res) => {
    try {
      if (!sameOrigin(req)) {
        sendJson(res, 403, { ok: false, error: '只接受本机同源请求' })
        return
      }
      const method = String(req.method ?? 'GET').toUpperCase()
      if (method !== 'GET' && method !== 'HEAD') {
        sendJson(res, 405, { ok: false, error: `不允许 ${method}` })
        return
      }
      const url = new URL(String(req.url ?? '/'), 'http://127.0.0.1')
      const path = url.pathname.replace(/\/+$/, '')
      if (path !== SNAPSHOT_PATH) {
        sendJson(res, 404, { ok: false, error: `没有这个路径：${path}` })
        return
      }
      const force = url.searchParams.get('refresh') === '1'
      await refreshNow(force ? { floorMs: FLOOR_MS, includeStandby: true } : undefined)
      sendJson(res, 200, await buildSnapshot())
    } catch (error) {
      logger?.warn?.(`opencode-go: serving the snapshot failed: ${String(error?.message ?? error)}`)
      sendJson(res, 500, { ok: false, error: String(error?.message ?? error) })
    }
  }

  try {
    ctx.inject(['webServer'], (child) => {
      child.effect(() => child.webServer.register({
        kind: 'prefix',
        path: ROUTE_PREFIX,
        handler,
      }), 'opencode-go: snapshot route')

      // `intervalMs` can change through the patch layer, so re-arm instead of fixing it once.
      let timer
      let armedFor = 0
      const arm = () => {
        const quota = readQuota(config)
        if (quota.intervalMs === armedFor && timer !== undefined) return
        armedFor = quota.intervalMs
        if (timer !== undefined) clearInterval(timer)
        timer = setInterval(() => { void refreshNow() }, quota.intervalMs)
        if (typeof timer?.unref === 'function') timer.unref()
      }

      child.effect(() => {
        // One query right after mount fills the card, but never on the startup path.
        const kickoff = setTimeout(() => { void refreshNow({ includeStandby: true }) }, 1200)
        if (typeof kickoff?.unref === 'function') kickoff.unref()
        arm()
        return () => {
          clearTimeout(kickoff)
          if (timer !== undefined) clearInterval(timer)
        }
      }, 'opencode-go: polling')

      child.on('loader/volatile-update', () => { arm() })

      // A finished turn is exactly when the numbers moved; refresh opportunistically
      // so the sidebar follows the work instead of waiting for the next tick.
      child.on('turn/end', () => { void refreshNow({ floorMs: TURN_FLOOR_MS }) })

      const quota = readQuota(config)
      logger?.info?.(`opencode-go: quota panel watching the slot in force every ${Math.round(quota.intervalMs / 1000)}s via ${quota.endpoint}`)
    })
  } catch (error) {
    logger?.warn?.(`opencode-go: quota surface skipped (${String(error?.message ?? error)})`)
  }
}
