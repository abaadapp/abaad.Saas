// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { PrintJob } from './PrintJob.js'
import { Activity } from './Activity.js'
import { PosDevice } from './PosDevice.js'
import { PosPeripheral } from './PosPeripheral.js'
import { CustomerInvoicePreparation } from './CustomerInvoicePreparation.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { R, F } from '../../render/runtime.js'

export class PrintJobs {
  static fqcn = 'App\\Support\\PrintJobs'
  static get CLAIM_SECONDS(): any {
    return R.once(this, 'CLAIM_SECONDS', () => 180)
  }
  static get FOLLOWS(): any {
    return R.once(this, 'FOLLOWS', () => R.l(PrintJob.PENDING, PrintJob.FAILED, PrintJob.CANCELLED))
  }
  static get CONFIRMABLE(): any {
    return R.once(this, 'CONFIRMABLE', () =>
      R.l(PrintJob.PENDING, PrintJob.REQUESTED, PrintJob.FAILED, PrintJob.CANCELLED)
    )
  }
  static get REQUEUEABLE(): any {
    return R.once(this, 'REQUEUEABLE', () =>
      R.l(PrintJob.FAILED, PrintJob.REQUESTED, PrintJob.CANCELLED)
    )
  }
  static get PENDING_HOURS(): any {
    return R.once(this, 'PENDING_HOURS', () => 24)
  }

  static async audit($job: any, $what: any): Promise<any> {
    let $number: any
    $what = R.s($what)
    $number = await PrintJobs.numberOf($job)
    await Activity.log(
      'status',
      'ورقة الصندوق' + R.s(R.t($number) ? ' للفاتورة ' + R.s($number) : '') + ': ' + R.s($what),
      R.m(
        ['subject_id', R.int(R.prop($job, 'subject_id'))],
        ['subject_type', R.s(R.prop($job, 'subject_type'))],
        ['business_id', R.int(R.prop($job, 'business_id'))]
      )
    )
  }

  static card($job: any): any {
    if (!R.t($job)) {
      return null
    }
    return R.m(
      ['status', R.prop($job, 'status')],
      ['label', PrintJobs.label($job)],
      [
        'error',
        F.in_array(
          R.prop($job, 'status'),
          R.l(PrintJob.PENDING, PrintJob.FAILED, PrintJob.CANCELLED),
          true
        )
          ? R.prop($job, 'last_error')
          : null,
      ],
      ['confirmable', F.in_array(R.prop($job, 'status'), PrintJobs.CONFIRMABLE, true)],
      ['requeueable', F.in_array(R.prop($job, 'status'), PrintJobs.REQUEUEABLE, true)]
    )
  }

  static async designatedDevices($businessId: any, $branchId: any): Promise<any> {
    $businessId = R.int($businessId)
    $branchId = R.int($branchId)
    return await R.call(
      R.call(
        R.call(
          R.call(
            R.call(PosDevice.query().where('pos_devices.business_id', $businessId), 'where', [
              'pos_devices.status',
              PosDevice.ACTIVE,
            ]),
            'where',
            ['pos_devices.branch_id', $branchId]
          ),
          'whereHas',
          ['peripherals', ($p: any): any => PrintJobs.designatedPrinter($p)]
        ),
        'orderBy',
        ['pos_devices.id']
      ),
      'get',
      []
    )
  }

  static designatedPrinter($q: any): any {
    return R.call(
      R.call(R.call($q, 'where', ['active', true]), 'where', ['type', PosPeripheral.PRINTER]),
      'where',
      ['auto_print_customer_invoices', true]
    )
  }

  static async expireClaims($businessId: any): Promise<any> {
    let $expired: any, $n: any, $job: any, $done: any
    $businessId = R.int($businessId)
    $expired = await R.call(
      R.call(
        R.call(
          R.call(PrintJob.query().where('business_id', $businessId), 'where', [
            'status',
            PrintJob.CLAIMED,
          ]),
          'where',
          ['claim_expires_at', '<', F.now()]
        ),
        'orderBy',
        ['id']
      ),
      'get',
      []
    )
    $n = await PrintJobs.expirePending($businessId)
    L1: for (const [, v1] of R.each($expired)) {
      $job = v1
      $done = await R.call(
        R.call(
          R.call(PrintJob.query().whereKey(R.prop($job, 'id')), 'where', [
            'status',
            PrintJob.CLAIMED,
          ]),
          'where',
          ['claim_expires_at', '<', F.now()]
        ),
        'update',
        [
          R.m(
            ['status', PrintJob.FAILED],
            ['failed_at', F.now()],
            [
              'last_error',
              F.__('لم يؤكّد الصندوق خروج الورقة في مهلتها — تحقّق من الطابعة ثم أعد الإرسال.'),
            ],
            ['claim_expires_at', null],
            ['updated_at', F.now()]
          ),
        ]
      )
      if ($done === 1) {
        ;($n = R.num($n) + 1) - 1
        await PrintJobs.audit($job, 'لم يؤكّد الصندوق خروجها في مهلتها — لا تُعاد وحدها')
      }
    }
    return $n
  }

  static async expirePending($businessId: any): Promise<any> {
    let $stale: any, $n: any, $job: any, $done: any
    $businessId = R.int($businessId)
    $stale = await R.call(
      R.call(
        R.call(
          R.call(PrintJob.query().where('business_id', $businessId), 'where', [
            'status',
            PrintJob.PENDING,
          ]),
          'where',
          ['updated_at', '<', R.call(F.now(), 'subHours', [PrintJobs.PENDING_HOURS])]
        ),
        'orderBy',
        ['id']
      ),
      'get',
      []
    )
    $n = 0
    L2: for (const [, v2] of R.each($stale)) {
      $job = v2
      $done = await R.call(
        R.call(
          R.call(PrintJob.query().whereKey(R.prop($job, 'id')), 'where', [
            'status',
            PrintJob.PENDING,
          ]),
          'where',
          ['updated_at', '<', R.call(F.now(), 'subHours', [PrintJobs.PENDING_HOURS])]
        ),
        'update',
        [
          R.m(
            ['status', PrintJob.FAILED],
            ['failed_at', F.now()],
            [
              'last_error',
              F.__(
                'لم يستلمها صندوق خلال :hours ساعة — لم يُطبع منها شيء. تحقّق من صندوق الفرع وطابعته ثم أعد الإرسال.',
                R.m(['hours', PrintJobs.PENDING_HOURS])
              ),
            ],
            ['updated_at', F.now()]
          ),
        ]
      )
      if ($done === 1) {
        ;($n = R.num($n) + 1) - 1
        await PrintJobs.audit($job, 'لم يستلمها صندوق في مهلتها — لم يُطبع منها شيء')
      }
    }
    return $n
  }

  static async followBranch($job: any, $branchId: any): Promise<any> {
    let $device: any, $done: any
    $branchId = R.int($branchId)
    if (!F.in_array(R.prop($job, 'status'), PrintJobs.FOLLOWS, true)) {
      return false
    }
    $device = await R.call(
      await PrintJobs.designatedDevices(R.int(R.prop($job, 'business_id')), $branchId),
      'first',
      []
    )
    $done = await R.call(
      R.call(PrintJob.query().whereKey(R.prop($job, 'id')), 'where', [
        'status',
        R.prop($job, 'status'),
      ]),
      'update',
      [
        R.m(
          ['branch_id', $branchId],
          ['pos_device_id', R.prop($device, 'id')],
          ['updated_at', F.now()]
        ),
      ]
    )
    if ($done === 1) {
      await PrintJobs.audit(
        $job,
        R.t($device)
          ? 'نُقلت المهمّة إلى فرعٍ آخر — الورقة لطابور صندوق «' + R.s(R.prop($device, 'name')) + '»'
          : 'نُقلت المهمّة إلى فرعٍ آخر — الورقة تنتظر صندوقًا يُعيَّن فيه'
      )
    }
    return $done === 1
  }

  static async forPreparation($prep: any): Promise<any> {
    await PrintJobs.expireClaims(R.int(R.prop($prep, 'business_id')))
    return await R.call(
      R.call(
        R.call(
          R.call(PrintJob.query().where('business_id', R.prop($prep, 'business_id')), 'where', [
            'subject_type',
            'customer_invoice_preparation',
          ]),
          'where',
          ['subject_id', R.prop($prep, 'id')]
        ),
        'latest',
        ['id']
      ),
      'first',
      []
    )
  }

  static invoiceKey($prep: any): any {
    return 'customer-invoice-internal:' + R.s(R.prop($prep, 'id'))
  }

  static label($job: any): any {
    let _t1: any
    if (!R.t($job)) {
      return null
    }
    return (
      (_t1 = R.prop($job, 'status')),
      R.same(_t1, PrintJob.PENDING)
        ? F.__('بانتظار الطباعة على الصندوق')
        : R.same(_t1, PrintJob.CLAIMED)
          ? F.__('يطبعها الصندوق الآن')
          : R.same(_t1, PrintJob.REQUESTED)
            ? F.__('فُتح حوار الطباعة على الصندوق — لم يُؤكَّد خروج الورقة')
            : R.same(_t1, PrintJob.PRINTED)
              ? R.prop($job, 'confirmed_at') != null
                ? F.__('أُكّد خروج الورقة')
                : F.__('طُبعت على طابعة الصندوق')
              : R.same(_t1, PrintJob.FAILED)
                ? F.__('لم تُطبع — أعد الإرسال إلى الصندوق أو اطبعها يدويًا')
                : R.same(_t1, PrintJob.CANCELLED)
                  ? F.__('أُلغيت حين أُغلق التجهيز بعد السداد — أعد الإرسال أو اطبعها يدويًا')
                  : null
    )
  }

  static async numberOf($job: any): Promise<any> {
    let $prep: any
    $prep = await R.call(
      CustomerInvoicePreparation.query().where('business_id', R.prop($job, 'business_id')),
      'find',
      [R.prop($job, 'subject_id')]
    )
    return R.t($prep)
      ? await R.call(
          R.call(
            CustomerInvoice.query().where('business_id', R.prop($job, 'business_id')),
            'whereKey',
            [R.prop($prep, 'customer_invoice_id')]
          ),
          'value',
          ['number']
        )
      : null
  }

  static async queueInvoiceInternal($prep: any): Promise<any> {
    let $key: any, $existing: any, $device: any, $job: any
    $key = PrintJobs.invoiceKey($prep)
    $existing = await R.call(PrintJob.query().where('dedupe_key', $key), 'first', [])
    if (R.t($existing)) {
      return $existing
    }
    $device = R.t(R.prop($prep, 'branch_id'))
      ? await R.call(
          await PrintJobs.designatedDevices(
            R.int(R.prop($prep, 'business_id')),
            R.int(R.prop($prep, 'branch_id'))
          ),
          'first',
          []
        )
      : null
    $job = await PrintJob.query().create(
      R.m(
        ['business_id', R.int(R.prop($prep, 'business_id'))],
        ['branch_id', R.prop($prep, 'branch_id')],
        ['pos_device_id', R.prop($device, 'id')],
        ['kind', PrintJob.KIND_INVOICE_INTERNAL],
        ['subject_type', 'customer_invoice_preparation'],
        ['subject_id', R.prop($prep, 'id')],
        ['dedupe_key', $key],
        ['status', PrintJob.PENDING]
      )
    )
    await Activity.log(
      'created',
      'كُتبت ورقة «فاتورة عميل — نسخة داخلية» لطابعة الصندوق',
      R.m(
        ['subject_id', R.prop($prep, 'id')],
        ['subject_type', 'customer_invoice_preparation'],
        ['business_id', R.int(R.prop($prep, 'business_id'))]
      )
    )
    return $job
  }

  static async reissueInvoiceInternal($prep: any): Promise<any> {
    let $edition: any, $device: any, $job: any
    $edition = R.add(
      await R.call(
        R.call(
          R.call(PrintJob.query().where('business_id', R.prop($prep, 'business_id')), 'where', [
            'subject_type',
            'customer_invoice_preparation',
          ]),
          'where',
          ['subject_id', R.prop($prep, 'id')]
        ),
        'count',
        []
      ),
      1
    )
    $device = R.t(R.prop($prep, 'branch_id'))
      ? await R.call(
          await PrintJobs.designatedDevices(
            R.int(R.prop($prep, 'business_id')),
            R.int(R.prop($prep, 'branch_id'))
          ),
          'first',
          []
        )
      : null
    $job = await PrintJob.query().create(
      R.m(
        ['business_id', R.int(R.prop($prep, 'business_id'))],
        ['branch_id', R.prop($prep, 'branch_id')],
        ['pos_device_id', R.prop($device, 'id')],
        ['kind', PrintJob.KIND_INVOICE_INTERNAL],
        ['subject_type', 'customer_invoice_preparation'],
        ['subject_id', R.prop($prep, 'id')],
        ['dedupe_key', R.s(PrintJobs.invoiceKey($prep)) + ':' + R.s($edition)],
        ['status', PrintJob.PENDING]
      )
    )
    await PrintJobs.audit($job, 'عُدّلت بيانات التسليم بعد طباعتها — كُتبت ورقةٌ جديدة لطابور الصندوق')
    return $job
  }
}
R.register(PrintJobs)
