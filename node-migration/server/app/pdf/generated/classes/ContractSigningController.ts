// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { PlatformDocuments } from './PlatformDocuments.js'
import { UnifiedAgreement } from './UnifiedAgreement.js'
import { PlatformDocument } from './PlatformDocument.js'
import { R, F } from '../../runtime/index.js'

export class ContractSigningController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\ContractSigningController'

  async find($token: any): Promise<any> {
    let $doc: any
    $token = R.s($token)
    $doc = await PlatformDocuments.findByToken($token)
    F.abort_if($doc == null, 404)
    if (R.prop($doc, 'kind') != null) {
      await UnifiedAgreement.cancelIfSuperseded($doc)
    }
    return $doc
  }

  async pdf($request: any, $token: any): Promise<any> {
    let $doc: any, $paper: any
    $token = R.s($token)
    $doc = await this.find($token)
    F.abort_unless(
      R.call($doc, 'holdsCopy', [R.call($request, 'cookie', [PlatformDocument.COPY_COOKIE])]),
      404
    )
    $paper = await PlatformDocuments.paper($doc)
    R.call(R.prop($paper, 'headers'), 'set', ['Cache-Control', 'no-store, private'])
    return $paper
  }
}
R.register(ContractSigningController)
