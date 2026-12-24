// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime.js'

export class Texts {
  static fqcn = 'App\\Support\\RibbonPortal\\Texts'
  static get LANGS(): any {
    return R.once(this, 'LANGS', () => R.l('ar', 'en'))
  }
  static get EN(): any {
    return R.once(this, 'EN', () =>
      R.m(
        ['title', 'Customer portal'],
        ['langBtn', 'العربية'],
        ['refresh', 'Refresh'],
        ['logout', 'Sign out'],
        ['logoutAsk', 'Signing out forgets this device. Enter again with your phone number.'],
        ['logoutNo', 'Stay'],
        ['updated', 'Last updated'],
        ['poweredBy', 'Powered by ABAAD'],
        ['welcomeGuest', 'Your purchases, invoices and points in one place'],
        ['phoneLabel', 'Your phone number registered with us'],
        ['phoneHint', 'The number you gave the shop when you bought.'],
        ['phoneShort', 'Enter your full phone number.'],
        ['enter', 'Enter'],
        ['entering', 'One moment…'],
        [
          'notFound',
          'We found no purchases for this number. Check it, or ask :shop which number is registered for you.',
        ],
        ['tooMany', 'Too many attempts. Try again in :n minutes.'],
        ['slowDown', 'Too many attempts. Wait a minute and try again.'],
        ['networkError', 'No connection. Check your network and try again.'],
        ['needJs', 'This page needs JavaScript enabled in your browser.'],
        ['hello', 'Welcome, :name'],
        ['helloSub', 'All your purchases, invoices and points with us.'],
        ['points', 'Loyalty points'],
        ['pointsUnit', 'points'],
        ['totalSpent', 'Total purchases'],
        ['purchasesCount', 'Number of purchases'],
        ['lastPurchase', 'Last purchase'],
        ['none', '—'],
        ['purchases', 'Your purchases'],
        ['searchNumber', 'Search by invoice number'],
        ['from', 'From'],
        ['to', 'To'],
        ['apply', 'Show'],
        ['clear', 'Clear'],
        ['more', 'Show more'],
        ['empty', 'No purchases recorded under your name yet.'],
        ['emptyFiltered', 'No purchases match this search.'],
        ['view', 'View invoice'],
        ['pdf', 'Download PDF'],
        ['open', 'Open PDF'],
        ['print', 'Print'],
        ['back', 'Back'],
        ['total', 'Total'],
        ['credited', 'Credit note'],
        ['cover', 'Invoice'],
        ['state.paid', 'Paid'],
        ['state.partial', 'Partly paid'],
        ['state.unpaid', 'Unpaid'],
        ['state.void', 'Cancelled'],
        ['kind.pos', 'Bought in store'],
        ['kind.website', 'Online store order'],
        ['kind.order', 'Order'],
        ['kind.invoice', 'Invoice'],
        ['pointsTitle', 'Loyalty points'],
        ['pointsBalance', 'Available balance'],
        ['pointsEarned', 'Earned'],
        ['pointsUsed', 'Used'],
        ['pointsHow', 'How to use your points'],
        ['pointsHistory', 'Points history'],
        ['pointsNone', 'No points activity yet.'],
        ['balanceAfter', 'Balance after'],
        ['move.earned', 'Points earned'],
        ['move.used', 'Points used'],
        ['move.returned', 'Points returned to you'],
        ['move.reversed', 'Points cancelled with a cancelled sale'],
        ['move.corrected', 'Corrected with an invoice edit'],
        ['move.adjusted', 'Balance correction'],
        ['rule.off', 'The points programme is not active at the moment.'],
        ['rule.earn', 'You earn :n points for every :amount you spend.'],
        ['rule.noRedeem', 'Redeeming points is not available at the moment.'],
        ['rule.fixed', 'Every :n points give :amount off.'],
        [
          'rule.percent',
          'Every :n points give :p% off the eligible invoice, so their value follows your invoice.',
        ],
        ['rule.minPoints', 'Redeeming starts at :n points.'],
        ['rule.minInvoice', 'On invoices of :amount or more.'],
        ['rule.maxPct', 'The discount is at most :p% of the invoice.'],
        ['rule.maxAmount', 'And at most :amount per invoice.'],
        ['rule.where', 'Tell our staff at checkout that you want to use your points.']
      )
    )
  }
  static get AR(): any {
    return R.once(this, 'AR', () =>
      R.m(
        ['title', 'بوابة العملاء'],
        ['langBtn', 'English'],
        ['refresh', 'تحديث'],
        ['logout', 'تسجيل الخروج'],
        ['logoutAsk', 'تسجيل الخروج ينسى هذا الجهاز، وتدخل منه مرة أخرى برقم هاتفك.'],
        ['logoutNo', 'البقاء'],
        ['updated', 'آخر تحديث'],
        ['poweredBy', 'Powered by ABAAD'],
        ['welcomeGuest', 'مشترياتك وفواتيرك ونقاطك في مكان واحد'],
        ['phoneLabel', 'رقم هاتفك المسجّل لدينا'],
        ['phoneHint', 'الرقم الذي أعطيته للمحل عند الشراء.'],
        ['phoneShort', 'اكتب رقم هاتفك كاملًا.'],
        ['enter', 'دخول'],
        ['entering', 'لحظة…'],
        ['notFound', 'لم نجد مشتريات بهذا الرقم. تأكد منه، أو اسأل :shop عن الرقم المسجّل باسمك.'],
        ['tooMany', 'محاولات كثيرة. حاول بعد :n دقيقة.'],
        ['slowDown', 'محاولات كثيرة. انتظر دقيقة وحاول من جديد.'],
        ['networkError', 'تعذّر الاتصال. تحقّق من الشبكة وحاول من جديد.'],
        ['needJs', 'هذه الصفحة تحتاج إلى تفعيل JavaScript في متصفحك.'],
        ['hello', 'أهلًا :name'],
        ['helloSub', 'هنا كل مشترياتك وفواتيرك ورصيد نقاطك لدينا.'],
        ['points', 'نقاط الولاء'],
        ['pointsUnit', 'نقطة'],
        ['totalSpent', 'إجمالي مشترياتك'],
        ['purchasesCount', 'عدد المشتريات'],
        ['lastPurchase', 'آخر شراء'],
        ['none', '—'],
        ['purchases', 'مشترياتك'],
        ['searchNumber', 'ابحث برقم الفاتورة'],
        ['from', 'من'],
        ['to', 'إلى'],
        ['apply', 'عرض'],
        ['clear', 'مسح'],
        ['more', 'عرض المزيد'],
        ['empty', 'لا توجد مشتريات مسجّلة باسمك بعد.'],
        ['emptyFiltered', 'لا توجد مشتريات بهذا البحث.'],
        ['view', 'عرض الفاتورة'],
        ['pdf', 'تنزيل PDF'],
        ['open', 'فتح PDF'],
        ['print', 'طباعة'],
        ['back', 'رجوع'],
        ['total', 'الإجمالي'],
        ['credited', 'إشعار دائن'],
        ['cover', 'فاتورة'],
        ['state.paid', 'مدفوعة'],
        ['state.partial', 'مدفوعة جزئيًا'],
        ['state.unpaid', 'غير مدفوعة'],
        ['state.void', 'ملغاة'],
        ['kind.pos', 'شراء من المحل'],
        ['kind.website', 'طلب من المتجر الإلكتروني'],
        ['kind.order', 'طلب'],
        ['kind.invoice', 'فاتورة'],
        ['pointsTitle', 'نقاط الولاء'],
        ['pointsBalance', 'رصيدك المتاح'],
        ['pointsEarned', 'المكتسبة'],
        ['pointsUsed', 'المستخدمة'],
        ['pointsHow', 'كيف تستفيد من نقاطك'],
        ['pointsHistory', 'سجل النقاط'],
        ['pointsNone', 'لا توجد حركات نقاط بعد.'],
        ['balanceAfter', 'الرصيد بعدها'],
        ['move.earned', 'نقاط مكتسبة'],
        ['move.used', 'نقاط مستخدمة'],
        ['move.returned', 'نقاط أُعيدت إليك'],
        ['move.reversed', 'نقاط أُلغيت مع عملية ملغاة'],
        ['move.corrected', 'تصحيح مع تعديل فاتورة'],
        ['move.adjusted', 'تصحيح رصيد'],
        ['rule.off', 'برنامج النقاط غير مفعّل حاليًا.'],
        ['rule.earn', 'تكسب :n نقطة عن كل :amount تشتري بها.'],
        ['rule.noRedeem', 'استبدال النقاط غير متاح حاليًا.'],
        ['rule.fixed', 'كل :n نقطة تساوي خصم :amount.'],
        [
          'rule.percent',
          'كل :n نقطة تساوي خصم :p% من قيمة الفاتورة المؤهلة، فتتبع قيمتها فاتورتك.',
        ],
        ['rule.minPoints', 'يبدأ الاستبدال من :n نقطة.'],
        ['rule.minInvoice', 'للفواتير من :amount فأكثر.'],
        ['rule.maxPct', 'لا يتجاوز الخصم :p% من الفاتورة.'],
        ['rule.maxAmount', 'ولا يتجاوز :amount في الفاتورة الواحدة.'],
        ['rule.where', 'أخبر الموظف عند الدفع برغبتك في استخدام نقاطك.']
      )
    )
  }

  static all($lang: any): any {
    $lang = R.s($lang)
    return $lang === 'en' ? Texts.EN : Texts.AR
  }

  static say($lang: any, $key: any, $with: any = R.l()): any {
    let $text: any, $name: any, $value: any
    $lang = R.s($lang)
    $key = R.s($key)
    $text = R.at(Texts.all($lang), $key) ?? $key
    L1: for (const [k1, v1] of R.each($with)) {
      $name = k1
      $value = v1
      $text = F.str_replace(':' + R.s($name), R.s($value), $text)
    }
    return $text
  }
}
R.register(Texts)
