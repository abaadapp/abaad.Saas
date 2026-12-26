// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { CrmLead } from './CrmLead.js'
import { SignupRequest } from './SignupRequest.js'
import { SignupRequestDocument } from './SignupRequestDocument.js'
import { SignupRequestController } from './SignupRequestController.js'
import { R, F } from '../../render/runtime.js'

export class CrmSignupDocumentController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\SuperAdmin\\CrmSignupDocumentController'

  async doc($request: any, $lead: any, $doc: any): Promise<any> {
    $lead = R.int($lead)
    $doc = R.int($doc)
    F.abort_unless(R.call(R.call($request, 'user', []), 'usesCrm', [], true), 404)
    $lead = await CrmLead.query().findOrFail($lead)
    return await R.call(
      R.call(SignupRequestDocument.query().whereKey($doc), 'whereIn', [
        'signup_request_id',
        R.call(SignupRequest.query().where('crm_lead_id', R.prop($lead, 'id')), 'select', ['id']),
      ]),
      'firstOrFail',
      []
    )
  }

  async pdf($request: any, $id: any, $doc: any): Promise<any> {
    $id = R.int($id)
    $doc = R.int($doc)
    return await SignupRequestController.servePdf(
      await this.doc($request, $id, $doc),
      R.call($request, 'boolean', ['download'])
    )
  }
}
R.register(CrmSignupDocumentController)
