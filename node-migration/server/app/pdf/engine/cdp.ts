/**
 * C15 — وصلةُ CDP على أنبوبين (‎--remote-debugging-pipe‎): بلا منفذٍ مفتوح على الجهاز، وبلا حزمةٍ وسيطة.
 * ما نحتاجه من Chromium تسعةُ أوامر؛ وpuppeteer-core تضيف 60 MB تقريبًا على القرص ونبضًا وتحديثًا يتبع إصدارها.
 */
import { spawn, type ChildProcess } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Readable, Writable } from 'node:stream'

export class EngineGone extends Error {}
type Waiter = { ok: (v: any) => void; no: (e: Error) => void }

export class Cdp {
  private id = 0
  private wait = new Map<number, Waiter>()
  private on = new Map<string, Set<(p: any) => void>>()
  private rest: Buffer[] = []
  private dir: string
  private child: ChildProcess
  private out: Writable
  alive = true
  readonly gone: Promise<void>

  constructor(bin: string, args: string[]) {
    this.dir = mkdtempSync(join(tmpdir(), 'abaad-pdf-'))
    this.child = spawn(bin, [...args, '--remote-debugging-pipe', `--user-data-dir=${this.dir}`, 'about:blank'], {
      stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'],
      // لا شيء من بيئة الخادم (أسراره) يبلغ المتصفّح
      env: { HOME: this.dir, PATH: '/usr/bin:/bin', TZ: 'UTC', LANG: 'C.UTF-8' },
    })
    this.out = this.child.stdio[3] as Writable
    const input = this.child.stdio[4] as Readable
    this.gone = new Promise((done) => {
      const end = () => {
        if (!this.alive) return
        this.alive = false
        for (const w of this.wait.values()) w.no(new EngineGone('توقّف المتصفّح'))
        this.wait.clear()
        rmSync(this.dir, { recursive: true, force: true, maxRetries: 3 })
        done()
      }
      this.child.once('exit', end)
      this.child.once('error', end)
    })
    this.out.on('error', () => {})
    input.on('error', () => {})
    input.on('data', (b: Buffer) => this.read(b))
  }
  get pid() {
    return this.child.pid
  }
  /** رسائلُ يفصلها بايتٌ صفريّ؛ والرسالةُ الكبيرة تصل قطعًا */
  private read(b: Buffer) {
    let at = 0
    for (let z = b.indexOf(0); z >= 0; z = b.indexOf(0, at)) {
      const m = JSON.parse(Buffer.concat([...this.rest, b.subarray(at, z)]).toString('utf8'))
      this.rest = []
      at = z + 1
      if (m.id) {
        const w = this.wait.get(m.id)
        this.wait.delete(m.id)
        if (m.error) w?.no(new Error(`${m.error.message} ${m.error.data ?? ''}`))
        else w?.ok(m.result)
      } else for (const f of this.on.get(`${m.sessionId ?? ''}:${m.method}`) ?? []) f(m.params)
    }
    if (at < b.length) this.rest.push(b.subarray(at))
  }
  send(method: string, params: object = {}, sessionId?: string): Promise<any> {
    if (!this.alive) return Promise.reject(new EngineGone('توقّف المتصفّح'))
    const id = ++this.id
    return new Promise((ok, no) => {
      this.wait.set(id, { ok, no })
      this.out.write(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0')
    })
  }
  once(sessionId: string, method: string): Promise<any> {
    const k = `${sessionId}:${method}`
    return new Promise((ok) => {
      const set = this.on.get(k) ?? this.on.set(k, new Set()).get(k)!
      const f = (p: any) => {
        set.delete(f)
        ok(p)
      }
      set.add(f)
    })
  }
  forget(sessionId: string) {
    for (const k of this.on.keys()) if (k.startsWith(sessionId + ':')) this.on.delete(k)
  }
  kill() {
    this.child.kill('SIGKILL')
    return this.gone
  }
}
