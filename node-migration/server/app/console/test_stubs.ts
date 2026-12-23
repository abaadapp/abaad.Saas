/** C3 — بدائلُ الشبكة للاختبار، يشترك فيها test_entry.ts وc3/inproc.mjs */
/** C3_DNS: {"host":["target",…]} · غائبٌ = NXDOMAIN · null = SERVFAIL · "throw" = عطب */
export const dnsStub = (map: Record<string, any>) => async (host: string, type: 'A' | 'CNAME') => {
  const v = map[host]
  if (v === 'throw') throw new Error('boom')
  if (v === undefined || v === null) throw Object.assign(new Error('dns'), { code: v === null ? 'ESERVFAIL' : 'ENOTFOUND' })
  const mine = v.filter((t: string) => /^[\d.]+$/.test(t) === (type === 'A'))
  if (!mine.length) throw Object.assign(new Error('dns'), { code: 'ENODATA' })
  return mine
}

/** C3_HTTP: [{url:"جزءٌ من العنوان", status, json} | {url, down:true}, …] يُستهلك بالترتيب لكلّ جزء وآخرُه يتكرّر؛ وكلُّ نداءٍ يُسجَّل */
export const httpStub = (list: any[], log: (line: string) => void) => {
  const stubs = [...list]
  return async (method: string, url: string, o: { bearer?: string; form?: Record<string, string> }) => {
    log(JSON.stringify([method, url, o.bearer ? 'Bearer ' + o.bearer : '', o.form ? new URLSearchParams(o.form).toString() : '']) + '\n')
    const i = stubs.findIndex((s) => url.includes(s.url)); if (i < 0) throw new Error('no stub for ' + url)
    const s = stubs[i]; if (stubs.slice(i + 1).some((l) => l.url === s.url)) stubs.splice(i, 1)
    if (s.down) throw new Error('down')
    return { status: s.status ?? 200, body: typeof s.json === 'string' ? s.json : JSON.stringify(s.json) }
  }
}
