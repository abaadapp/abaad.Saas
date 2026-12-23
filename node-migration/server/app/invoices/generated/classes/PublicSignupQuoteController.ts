// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { SignupDocuments } from './SignupDocuments.js'
import { R, F } from '../../render/runtime.js'

export class PublicSignupQuoteController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\PublicSignupQuoteController'

  async pdf($token: any): Promise<any> {
    let $doc: any
    $token = R.s($token)
    $doc = await SignupDocuments.find($token)
    F.abort_if($doc == null, 404)
    return await SignupDocuments.render($doc)
  }

  async show($token: any): Promise<any> {
    let $doc: any
    $token = R.s($token)
    $doc = await SignupDocuments.find($token)
    F.abort_if($doc == null, 404)
    return F.response(
      await SignupDocuments.html($doc, R.m(['pdfLink', F.route('signup-quote.pdf', $token)]))
    )
  }
}
R.register(PublicSignupQuoteController)
