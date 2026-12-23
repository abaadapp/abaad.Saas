// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Demo } from './Demo.js'
import { DeliveryPaper } from './DeliveryPaper.js'
import { CustomerInvoicePreparations } from './CustomerInvoicePreparations.js'
import { PrepSheet } from './PrepSheet.js'
import { PreparationScope } from './PreparationScope.js'
import { PrepChecklist } from './PrepChecklist.js'
import { R, F } from '../../render/runtime.js'

export class PreparationController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Admin\\PreparationController'
  p$invoicesOn: any = null

  async base($scope: any = null): Promise<any> {
    return R.call(R.call($scope ?? (await this.scope()), 'orders', []), 'awaitingPreparation', [])
  }

  async bid(): Promise<any> {
    return R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid())
  }

  async deliveryNote($number: any): Promise<any> {
    let $order: any
    $number = R.s($number)
    $order = await R.call(
      R.call(R.call(await this.base(), 'where', ['number', $number]), 'with', ['items']),
      'firstOrFail',
      []
    )
    return await DeliveryPaper.pdf(await this.bid(), $order)
  }

  async deliveryNoteThermal($number: any): Promise<any> {
    let $order: any
    $number = R.s($number)
    $order = await R.call(
      R.call(R.call(await this.base(), 'where', ['number', $number]), 'with', ['items']),
      'firstOrFail',
      []
    )
    return await DeliveryPaper.stripPdf(await this.bid(), $order)
  }

  async invoiceBase($scope: any = null): Promise<any> {
    return CustomerInvoicePreparations.board(await this.bid(), $scope ?? (await this.scope()))
  }

  async invoiceDeliveryNote($id: any): Promise<any> {
    let $prep: any
    $id = R.int($id)
    $prep = await this.invoiceTask($id)
    return await CustomerInvoicePreparations.deliveryPdf($prep, await R.prop($prep, 'invoice'))
  }

  async invoiceInternal($id: any): Promise<any> {
    let $prep: any
    $id = R.int($id)
    $prep = await this.invoiceTask($id)
    return await CustomerInvoicePreparations.internalPdf($prep, await R.prop($prep, 'invoice'))
  }

  async invoiceSheet($id: any): Promise<any> {
    let $prep: any
    $id = R.int($id)
    $prep = await this.invoiceTask($id)
    return await PrepSheet.pdf(
      await this.bid(),
      await PrepSheet.forInvoiceTask(
        await R.call($prep, 'loadMissing', ['branch']),
        await R.prop($prep, 'invoice')
      ),
      'prep-' + R.s(R.prop(await R.prop($prep, 'invoice'), 'number')),
      R.int(R.prop($prep, 'id')),
      'customer_invoice_preparation'
    )
  }

  async invoiceTask($id: any): Promise<any> {
    $id = R.int($id)
    F.abort_unless(await this.invoicesOn(), 404)
    return await R.call(
      R.call(R.call(await this.invoiceBase(), 'whereKey', [$id]), 'with', ['invoice.items']),
      'firstOrFail',
      []
    )
  }

  async invoicesOn(): Promise<any> {
    let _t1: any
    return (
      this.p$invoicesOn ??
      ((_t1 = await CustomerInvoicePreparations.on(await this.bid())),
      R.setProp(this, 'invoicesOn', _t1),
      _t1)
    )
  }

  async receipt($number: any): Promise<any> {
    $number = R.s($number)
    await R.call(R.call(await this.base(), 'where', ['number', $number]), 'firstOrFail', [])
    return await R.call(F.app('App\\Http\\Controllers\\PdfController'), 'orderThermal', [$number])
  }

  async scope(): Promise<any> {
    return await PreparationScope.of(R.call(F.auth(), 'user', []), await this.bid())
  }

  async sheet($number: any): Promise<any> {
    let $order: any
    $number = R.s($number)
    $order = await R.call(
      R.call(R.call(await this.base(), 'where', ['number', $number]), 'with', [
        R.l('items.addons', 'items.components', 'items.product', 'customer'),
      ]),
      'firstOrFail',
      []
    )
    return await PrepSheet.pdf(
      await this.bid(),
      await PrepSheet.forOrder($order, await PrepChecklist.of($order)),
      'prep-' + R.s(R.prop($order, 'number')),
      R.int(R.prop($order, 'id')),
      'order'
    )
  }
}
R.register(PreparationController)
