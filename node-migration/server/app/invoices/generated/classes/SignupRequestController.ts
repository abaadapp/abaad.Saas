// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { SignupRequestDocument } from './SignupRequestDocument.js'
import { SignupDocuments } from './SignupDocuments.js'
import { R, F } from '../../render/runtime.js'

export class SignupRequestController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\SuperAdmin\\SignupRequestController'
  p$sectorNames: any = null
  p$addonNames: any = null

  async pdf($request: any, $id: any, $docId: any): Promise<any> {
    let $doc: any
    $id = R.int($id)
    $docId = R.int($docId)
    $doc = await R.call(
      SignupRequestDocument.query().where('signup_request_id', $id),
      'findOrFail',
      [$docId]
    )
    return await SignupRequestController.servePdf($doc, R.call($request, 'boolean', ['download']))
  }

  static async servePdf($doc: any, $download: any = false): Promise<any> {
    let $bytes: any, $origin: any
    $download = R.t($download)
    $bytes = await SignupDocuments.archived($doc)
    $origin = 'archived'
    if ($bytes == null) {
      $doc = await SignupDocuments.archive($doc)
      $bytes = await SignupDocuments.archived($doc)
    }
    if ($bytes == null) {
      $bytes = R.s(R.call(await SignupDocuments.render($doc), 'getContent', []))
      $origin = 'regenerated'
    }
    return F.response(
      $bytes,
      200,
      R.m(
        ['Content-Type', 'application/pdf'],
        [
          'Content-Disposition',
          R.s(R.t($download) ? 'attachment' : 'inline') +
            '; filename="' +
            R.s(R.prop($doc, 'number')) +
            '.pdf"',
        ],
        ['X-Document-Origin', $origin],
        ['Cache-Control', 'private, no-store']
      )
    )
  }
}
R.register(SignupRequestController)
