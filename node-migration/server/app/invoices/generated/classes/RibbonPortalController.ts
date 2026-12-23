// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { RibbonPortal_Paper } from './RibbonPortal_Paper.js'
import { Access } from './Access.js'
import { R, F } from '../../render/runtime.js'

export class RibbonPortalController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Store\\RibbonPortalController'

  async business($request: any): Promise<any> {
    return R.int(await R.call(R.prop($request, 'attributes'), 'get', ['portal_business']))
  }

  async customer($request: any): Promise<any> {
    return await R.prop(await R.prop(await this.session($request), 'link'), 'customer')
  }

  async mine($request: any, $kind: any, $id: any): Promise<any> {
    let $customer: any, $document: any
    $kind = R.s($kind)
    $id = R.int($id)
    $customer = await this.customer($request)
    F.abort_if($customer == null, 403)
    $document = await RibbonPortal_Paper.find($customer, $kind, $id)
    F.abort_if($document == null, 404)
    return $document
  }

  async pdf($request: any, $kind: any, $id: any): Promise<any> {
    $kind = R.s($kind)
    $id = R.int($id)
    return await RibbonPortal_Paper.pdf(
      await this.mine($request, $kind, $id),
      R.call($request, 'boolean', ['download'])
    )
  }

  async session($request: any): Promise<any> {
    return await Access.session(await this.business($request), $request)
  }

  async sheet($request: any, $kind: any, $id: any): Promise<any> {
    $kind = R.s($kind)
    $id = R.int($id)
    return F.response(
      await RibbonPortal_Paper.html(await this.mine($request, $kind, $id)),
      200,
      R.m(
        ['Content-Type', 'text/html; charset=utf-8'],
        [
          'Content-Security-Policy',
          "sandbox allow-same-origin allow-modals; default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline' 'self'; font-src 'self' data:; frame-ancestors 'self'",
        ]
      )
    )
  }
}
R.register(RibbonPortalController)
