// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { Controller } from '../../../invoices/generated/classes/Controller.js'
import { OrderItem } from './OrderItem.js'
import { OrderItemAddon } from './OrderItemAddon.js'
import { OrderCorrection } from './OrderCorrection.js'
import { Refusal } from '../../../invoices/generated/classes/Refusal.js'
import { Demo } from './Demo.js'
import { NotesAndEdits } from './NotesAndEdits.js'
import { Order } from './Order.js'
import { R, F, Rule } from '../../render/runtime.js'

export class OrderEditController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Pos\\OrderEditController'

  async addon($request: any, $number: any, $itemId: any, $addonId: any): Promise<any> {
    let $data: any, $order: any, $item: any, $row: any, $e: any
    $number = R.s($number)
    $itemId = R.int($itemId)
    $addonId = R.int($addonId)
    $data = await R.call($request, 'validate', [
      R.add(
        R.m(
          ['quantity', R.l('required', 'integer', 'min:0', 'max:9999')],
          ['reason', R.l('required', 'string', 'min:3', 'max:255')]
        ),
        this.settleRules()
      ),
      R.m(
        ['reason.required', F.__('اكتب سبب التعديل — بدونه لا يُعرف لماذا تغيّرت الفاتورة.')],
        ['reason.min', F.__('السبب قصير جدًّا — اكتب ما يفهمه من يقرأ الفاتورة لاحقًا.')]
      ),
    ])
    $order = await this.find($number)
    $item = await R.call(OrderItem.query().where('order_id', R.prop($order, 'id')), 'findOrFail', [
      $itemId,
    ])
    $row = await R.call(
      OrderItemAddon.query().where('order_item_id', R.prop($item, 'id')),
      'findOrFail',
      [$addonId]
    )
    if (!R.t(await this.mayEdit())) {
      return this.refuse()
    }
    try {
      await OrderCorrection.setAddonQuantity(
        $order,
        $row,
        R.int(R.at($data, 'quantity')),
        F.trim(R.at($data, 'reason')),
        R.at($data, 'settle') ?? null,
        R.at($data, 'payment_method') ?? null
      )
    } catch (err: any) {
      if (R.isA(err, 'RuntimeException')) {
        $e = err
        return R.call(F.back(), 'withErrors', [R.m(['quantity', Refusal.message($e)])])
      } else throw err
    }
    return R.call(F.back(), 'with', [
      'toast',
      R.m(
        [
          'msg',
          R.int(R.at($data, 'quantity')) === 0
            ? F.__('حُذفت الإضافة وصُحّحت الفاتورة')
            : F.__('صُحّحت الفاتورة'),
        ],
        ['type', 'success']
      ),
    ])
  }

  async bid(): Promise<any> {
    return R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid())
  }

  async collect($request: any, $number: any): Promise<any> {
    let $data: any, $order: any, $e: any
    $number = R.s($number)
    await this.feature()
    $data = await R.call($request, 'validate', [
      R.m(
        ['payment_method', R.l('required', 'string', 'max:50')],
        ['reason', R.l('required', 'string', 'min:3', 'max:255')]
      ),
      this.reasonMessages(),
    ])
    $order = await this.find($number)
    if (!R.t(await this.mayEdit())) {
      return this.refuse()
    }
    try {
      await OrderCorrection.collectBalance(
        $order,
        R.at($data, 'payment_method'),
        F.trim(R.at($data, 'reason'))
      )
    } catch (err: any) {
      if (R.isA(err, 'RuntimeException')) {
        $e = err
        return await this.failed($e)
      } else throw err
    }
    return R.call(F.back(), 'with', [
      'toast',
      R.m(['msg', F.__('حُصِّل المتبقّي')], ['type', 'success']),
    ])
  }

  async failed($e: any): Promise<any> {
    let $message: any
    $message = R.isA($e, 'Illuminate\\Validation\\ValidationException')
      ? R.s(await R.call(R.call(F.collect(R.call($e, 'errors', [])), 'flatten', []), 'first', []))
      : Refusal.message($e)
    return R.call(F.back(), 'withErrors', [R.m(['line', $message])])
  }

  async feature(): Promise<any> {
    F.abort_unless(await NotesAndEdits.on(await this.bid()), 404)
  }

  async find($number: any): Promise<any> {
    $number = R.s($number)
    return await R.call(
      R.call(
        await R.call(
          R.call(Order.query().where('business_id', await this.bid()), 'where', ['is_held', false]),
          'when',
          [
            await Demo.currentBranchId(),
            async ($w: any) => R.call($w, 'where', ['branch_id', await Demo.currentBranchId()]),
          ]
        ),
        'where',
        ['number', $number]
      ),
      'firstOrFail',
      []
    )
  }

  lineRules(): any {
    return R.add(
      R.m(
        ['product_id', R.l('required', 'integer')],
        ['variant_id', R.l('nullable', 'integer')],
        ['qty', R.l('required', 'integer', 'min:1', 'max:9999')],
        ['addons', R.l('nullable', 'array', 'max:20')],
        ['addons.*.addon_id', R.l('required', 'integer')],
        ['addons.*.qty', R.l('required', 'integer', 'min:0', 'max:99')],
        ['note', R.l('nullable', 'string', 'max:' + R.s(NotesAndEdits.PRODUCT_NOTE_MAX))],
        ['reason', R.l('required', 'string', 'min:3', 'max:255')]
      ),
      this.settleRules()
    )
  }

  async mayEdit(): Promise<any> {
    return R.t(await R.call(R.call(F.auth(), 'user', []), 'may', ['order.edit'], true))
  }

  async note($request: any, $number: any, $itemId: any): Promise<any> {
    let $data: any, $order: any, $item: any, $e: any
    $number = R.s($number)
    $itemId = R.int($itemId)
    await this.feature()
    $data = await R.call($request, 'validate', [
      R.m(
        ['note', R.l('nullable', 'string', 'max:' + R.s(NotesAndEdits.PRODUCT_NOTE_MAX))],
        ['reason', R.l('required', 'string', 'min:3', 'max:255')]
      ),
      this.reasonMessages(),
    ])
    $order = await this.find($number)
    $item = await R.call(OrderItem.query().where('order_id', R.prop($order, 'id')), 'findOrFail', [
      $itemId,
    ])
    if (!R.t(await this.mayEdit())) {
      return this.refuse()
    }
    try {
      await OrderCorrection.setNote(
        $order,
        $item,
        R.at($data, 'note') ?? null,
        F.trim(R.at($data, 'reason'))
      )
    } catch (err: any) {
      if (R.isA(err, 'RuntimeException')) {
        $e = err
        return await this.failed($e)
      } else throw err
    }
    return R.call(F.back(), 'with', [
      'toast',
      R.m(['msg', F.__('عُدّلت ملاحظة المنتج')], ['type', 'success']),
    ])
  }

  async payment($request: any, $number: any): Promise<any> {
    let $data: any, $order: any, $e: any
    $number = R.s($number)
    $data = await R.call($request, 'validate', [
      R.m(
        ['payment_method', R.l('required', 'string', 'max:50')],
        ['reason', R.l('required', 'string', 'min:3', 'max:255')]
      ),
      R.m(
        ['reason.required', F.__('اكتب سبب التصحيح — بدونه لا يُعرف لماذا تغيّرت الفاتورة.')],
        ['reason.min', F.__('السبب قصير جدًّا — اكتب ما يفهمه من يقرأ الفاتورة لاحقًا.')]
      ),
    ])
    $order = await this.find($number)
    if (!R.t(await this.mayEdit())) {
      return this.refuse()
    }
    try {
      await OrderCorrection.setPaymentMethod(
        $order,
        R.at($data, 'payment_method'),
        F.trim(R.at($data, 'reason'))
      )
    } catch (err: any) {
      if (R.isA(err, 'RuntimeException')) {
        $e = err
        return R.call(F.back(), 'withErrors', [R.m(['payment_method', Refusal.message($e)])])
      } else throw err
    }
    return R.call(F.back(), 'with', [
      'toast',
      R.m(['msg', F.__('صُحّحت وسيلة الدفع')], ['type', 'success']),
    ])
  }

  static pieces($data: any): any {
    return R.at($data, 'pieces') != null
      ? F.array_map(
          'intval',
          F.array_filter(R.at($data, 'pieces'), ($n: any): any => $n != null)
        )
      : null
  }

  piecesRules(): any {
    return R.m(
      ['pieces', R.l('nullable', 'array:sellable,damaged,lost')],
      ['pieces.sellable', R.l('nullable', 'integer', 'min:0', 'max:9999')],
      ['pieces.damaged', R.l('nullable', 'integer', 'min:0', 'max:9999')],
      ['pieces.lost', R.l('nullable', 'integer', 'min:0', 'max:9999')]
    )
  }

  reasonMessages(): any {
    return R.m(
      ['reason.required', F.__('اكتب سبب التعديل — بدونه لا يُعرف لماذا تغيّرت الفاتورة.')],
      ['reason.min', F.__('السبب قصير جدًّا — اكتب ما يفهمه من يقرأ الفاتورة لاحقًا.')]
    )
  }

  refuse(): any {
    return R.call(F.back(), 'withErrors', [
      R.m([
        'permission',
        F.__('تصحيحُ فاتورةٍ صدرت يحتاج صلاحية — اطلبها من صاحب المتجر، أو اطلب منه التصحيح.'),
      ]),
    ])
  }

  async replace($request: any, $number: any, $itemId: any): Promise<any> {
    let $data: any, $order: any, $item: any, $e: any
    $number = R.s($number)
    $itemId = R.int($itemId)
    await this.feature()
    $data = await R.call($request, 'validate', [
      R.add(this.lineRules(), this.piecesRules()),
      this.reasonMessages(),
    ])
    $order = await this.find($number)
    $item = await R.call(OrderItem.query().where('order_id', R.prop($order, 'id')), 'findOrFail', [
      $itemId,
    ])
    if (!R.t(await this.mayEdit())) {
      return this.refuse()
    }
    try {
      await OrderCorrection.replaceLine(
        $order,
        $item,
        $data,
        F.trim(R.at($data, 'reason')),
        R.at($data, 'settle') ?? null,
        R.at($data, 'payment_method') ?? null,
        OrderEditController.pieces($data)
      )
    } catch (err: any) {
      if (
        R.isA(err, 'RuntimeException') ||
        R.isA(err, 'Illuminate\\Validation\\ValidationException')
      ) {
        $e = err
        return await this.failed($e)
      } else throw err
    }
    return R.call(F.back(), 'with', [
      'toast',
      R.m(['msg', F.__('استُبدل الصنف وصُحّحت الفاتورة')], ['type', 'success']),
    ])
  }

  settleRules(): any {
    return R.m(
      ['settle', R.l('nullable', Rule.in(OrderCorrection.SETTLES))],
      [
        'payment_method',
        R.l(
          'nullable',
          'string',
          'max:50',
          'required_if:settle,' +
            R.s(OrderCorrection.SETTLE_COLLECTED) +
            ',' +
            R.s(OrderCorrection.SETTLE_REFUNDED)
        ),
      ]
    )
  }

  async store($request: any, $number: any): Promise<any> {
    let $data: any, $order: any, $e: any
    $number = R.s($number)
    await this.feature()
    $data = await R.call($request, 'validate', [this.lineRules(), this.reasonMessages()])
    $order = await this.find($number)
    if (!R.t(await this.mayEdit())) {
      return this.refuse()
    }
    try {
      await OrderCorrection.addLine(
        $order,
        $data,
        F.trim(R.at($data, 'reason')),
        R.at($data, 'settle') ?? null,
        R.at($data, 'payment_method') ?? null
      )
    } catch (err: any) {
      if (
        R.isA(err, 'RuntimeException') ||
        R.isA(err, 'Illuminate\\Validation\\ValidationException')
      ) {
        $e = err
        return await this.failed($e)
      } else throw err
    }
    return R.call(F.back(), 'with', [
      'toast',
      R.m(['msg', F.__('أُضيف الصنف وصُحّحت الفاتورة')], ['type', 'success']),
    ])
  }

  async update($request: any, $number: any, $itemId: any): Promise<any> {
    let $data: any, $order: any, $item: any, $e: any
    $number = R.s($number)
    $itemId = R.int($itemId)
    $data = await R.call($request, 'validate', [
      R.add(
        R.add(
          R.m(
            ['quantity', R.l('required', 'integer', 'min:0', 'max:9999')],
            ['reason', R.l('required', 'string', 'min:3', 'max:255')]
          ),
          this.piecesRules()
        ),
        this.settleRules()
      ),
      R.m(
        ['reason.required', F.__('اكتب سبب التعديل — بدونه لا يُعرف لماذا تغيّرت الفاتورة.')],
        ['reason.min', F.__('السبب قصير جدًّا — اكتب ما يفهمه من يقرأ الفاتورة لاحقًا.')]
      ),
    ])
    $order = await this.find($number)
    $item = await R.call(OrderItem.query().where('order_id', R.prop($order, 'id')), 'findOrFail', [
      $itemId,
    ])
    if (!R.t(await this.mayEdit())) {
      return this.refuse()
    }
    try {
      await OrderCorrection.setQuantity(
        $order,
        $item,
        R.int(R.at($data, 'quantity')),
        F.trim(R.at($data, 'reason')),
        R.at($data, 'settle') ?? null,
        R.at($data, 'payment_method') ?? null,
        OrderEditController.pieces($data)
      )
    } catch (err: any) {
      if (R.isA(err, 'RuntimeException')) {
        $e = err
        return R.call(F.back(), 'withErrors', [R.m(['quantity', Refusal.message($e)])])
      } else if (R.isA(err, 'Illuminate\\Validation\\ValidationException')) {
        $e = err
        return R.call(F.back(), 'withErrors', [
          R.m([
            'pieces',
            await R.call(R.call(F.collect(R.call($e, 'errors', [])), 'flatten', []), 'first', []),
          ]),
        ])
      } else throw err
    }
    return R.call(F.back(), 'with', [
      'toast',
      R.m(
        [
          'msg',
          R.int(R.at($data, 'quantity')) === 0
            ? F.__('حُذف البند وصُحّحت الفاتورة')
            : F.__('صُحّحت الفاتورة'),
        ],
        ['type', 'success']
      ),
    ])
  }
}
R.register(OrderEditController)
