/*
 * رقمُ مالك المنصّة على خطّ أبعاد المشترك: رسائلُه إلى لوحته الخاصّة، لا إلى أبعاد.
 *
 * لا تُحفظ هنا ولا تظهر في صندوقٍ ولا دعمٍ ولا مبيعات. وما يُرسل إلى اللوحة نصُّ الرسالة ومعرّفُها
 * وحدهما، موقَّعَين بسرٍّ بين الخادمين؛ واللوحةُ لا ترى رمزَ ميتا ولا رسالةَ أحدٍ غيره.
 *
 * ثلاثُ قيمٍ في ‎.env‎ مع إعدادات واتساب (لا في config/node.env: يُكتب من جديدٍ مع كلّ تركيب)، وغيابُ واحدةٍ
 * يعني أنّ شيئًا لا يتغيّر:
 *   OWNER_BOARD_PHONE   رقمُه بمفتاح الدولة، أرقامًا
 *   OWNER_BOARD_URL     عنوانُ لوحته (https)
 *   OWNER_BOARD_SECRET  سرُّ التوقيع، ٣٢ حرفًا فأكثر
 */
import { createHmac } from 'node:crypto'
import { MetaWhatsAppClient } from './gen/generated/classes/MetaWhatsAppClient.js'
import { WhatsAppMode } from './gen/generated/classes/WhatsAppMode.js'
import { F, Log, R } from './gen/runtime/index.js'

const DOWN = 'لوحتك لا تردّ الآن ولم يُسجَّل شيء. أعد إرسال الرسالة بعد قليل.'

function settings() {
  const phone = String(F.env('OWNER_BOARD_PHONE', '') ?? '').replace(/\D/g, '')
  const url = String(F.env('OWNER_BOARD_URL', '') ?? '')
  const secret = String(F.env('OWNER_BOARD_SECRET', '') ?? '')
  return phone.length >= 10 && url.startsWith('https://') && secret.length >= 32 ? { phone, url, secret } : null
}

const text = (v: any) => (v === null || v === undefined ? '' : R.s(v))

/** أهي رسالةُ المالك على خطّ أبعاد؟ رقمُ متجرٍ يبقى لمتجره ولو كتب إليه المالك. */
export function takes($connection: any, $message: any): boolean {
  const to = settings()
  if (to === null || R.same(R.prop($connection, 'owner_type'), WhatsAppMode.OWNER_BUSINESS)) return false
  return text(R.at($message, 'from')) === to.phone
}

/** لا تُنتظر: ميتا تُجاب فورًا، والردُّ يخرج وحده. ولا يُكتب نصُّ الرسالة في سجلّ. */
export function pass($connection: any, $message: any): void {
  void deliver($connection, $message).catch((e) => Log.warning('owner_board.failed', R.m(['error', String(e?.name ?? 'Error')])))
}

async function deliver($connection: any, $message: any): Promise<void> {
  const to = settings()
  if (to === null) return
  const type = text(R.at($message, 'type'))
  const said =
    type === 'text'
      ? text(R.at(R.at($message, 'text'), 'body'))
      : type === 'interactive'
        ? text(R.at(R.at(R.at($message, 'interactive'), 'button_reply'), 'id'))
        : null
  const body = JSON.stringify({ id: text(R.at($message, 'id')), at: Math.floor(Date.now() / 1000), text: said })

  let reply = DOWN
  let undo = false
  try {
    const r = await fetch(to.url, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
      headers: { 'Content-Type': 'application/json', 'X-Board-Signature': 'sha256=' + createHmac('sha256', to.secret).update(body).digest('hex') },
      body,
    })
    if (r.status === 200) {
      const j: any = await r.json()
      // رسالةٌ أعادتها ميتا وقد عولجت: لا ردَّ ثانيًا
      if (j.reply === null) return
      if (typeof j.reply === 'string' && j.reply !== '') [reply, undo] = [j.reply.slice(0, 4000), j.undo === true]
    } else Log.warning('owner_board.refused', R.m(['status', r.status]))
  } catch (e: any) {
    Log.warning('owner_board.unreachable', R.m(['error', String(e?.name ?? 'Error')]))
  }

  const sent = undo
    ? await MetaWhatsAppClient.sendInteractive($connection, to.phone, R.m(
        ['type', 'button'],
        ['body', R.m(['text', reply.slice(0, 1000)])],
        ['action', R.m(['buttons', R.l(R.m(['type', 'reply'], ['reply', R.m(['id', 'تراجع'], ['title', 'تراجع'])]))])],
      ))
    : await MetaWhatsAppClient.sendText($connection, to.phone, reply)
  if (!R.t(R.at(sent, 'ok'))) Log.warning('owner_board.reply_failed', R.m(['code', text(R.at(sent, 'code'))]))
}
