import type { Ctx } from '../ctx.js'

export const ICONS: Record<string, string> = { 'created': 'plus-circle', 'updated': 'pencil', 'deleted': 'trash-2', 'login': 'log-in', 'logout': 'log-out', 'checkout': 'shopping-cart', 'status': 'refresh-cw', 'settings': 'settings', 'hold': 'pause-circle', 'shift': 'clock', 'report': 'file-text', 'backup': 'database-backup', 'restore': 'database', 'return': 'undo-2', 'support': 'shield-alert' }
export const COLORS: Record<string, string> = { 'created': 'success', 'updated': 'info', 'deleted': 'danger', 'login': 'primary', 'logout': 'gray', 'checkout': 'success', 'status': 'warning', 'settings': 'primary', 'hold': 'warning', 'shift': 'info', 'report': 'info', 'backup': 'primary', 'restore': 'warning', 'return': 'danger', 'support': 'warning' }
type Opts = { business_id?: number | null; by?: string; subject_type?: string; subject_id?: number | null; icon?: string; color?: string }

/** Activity::log من أمرٍ مجدول: لا مستخدمَ داخلًا ولا جلسةَ دعم — فالفاعل «زائر» ما لم يُسمَّ (`by`)، والعنوان 127.0.0.1 */
export async function activity(x: Ctx, action: string, description: string, opts: Opts = {}) {
  await x.insert('activity_logs', {
    business_id: opts.business_id ?? null, user_id: null, user_name: opts.by ?? 'زائر', impersonator_id: null, impersonator_name: null,
    action, subject_type: opts.subject_type ?? null, subject_id: opts.subject_id ?? null, description: [...description].slice(0, 255).join(''),
    icon: opts.icon ?? ICONS[action] ?? 'activity', color: opts.color ?? COLORS[action] ?? 'primary', ip: '127.0.0.1',
  })
}
