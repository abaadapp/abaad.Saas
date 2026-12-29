// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { DocumentLink } from './DocumentLink.js'
import { R, F, Str } from '../../render/runtime.js'
import { Contention } from '../../render/contention.js'

export class PublicDocument {
  static fqcn = 'App\\Support\\PublicDocument'
  static get LENGTH(): any {
    return R.once(this, 'LENGTH', () => 22)
  }
  static get PUBLIC(): any {
    return R.once(this, 'PUBLIC', () => R.l('App\\Models\\Order', 'App\\Models\\CustomerInvoice'))
  }

  static allows($document: any): any {
    return $document != null && F.in_array(R.cls($document), PublicDocument.PUBLIC, true)
  }

  static async find($token: any): Promise<any> {
    $token = R.s($token)
    return await R.call(
      R.call(DocumentLink.query().with('linkable', 'business'), 'where', ['token', $token]),
      'first',
      []
    )
  }

  static async token($document: any): Promise<any> {
    let $businessId: any, $link: any
    if (
      $document == null ||
      !R.t(R.prop($document, 'exists')) ||
      !R.t(PublicDocument.allows($document))
    ) {
      return null
    }
    $businessId = R.int(R.prop($document, 'business_id') ?? 0)
    if ($businessId === 0) {
      return null
    }
    $link = await Contention.attempt(
      async () =>
        await DocumentLink.query().firstOrCreate(
          R.m(
            ['linkable_type', R.call($document, 'getMorphClass', [])],
            ['linkable_id', R.call($document, 'getKey', [])]
          ),
          R.m(['business_id', $businessId], ['token', Str.random(PublicDocument.LENGTH)])
        )
    )
    if ($link != null) {
      return R.prop($link, 'token')
    }
    return await R.call(
      R.call(
        DocumentLink.query().where('linkable_type', R.call($document, 'getMorphClass', [])),
        'where',
        ['linkable_id', R.call($document, 'getKey', [])]
      ),
      'value',
      ['token']
    )
  }

  static async url($document: any): Promise<any> {
    let $token: any
    $token = await PublicDocument.token($document)
    return $token == null ? null : F.route('paper.show', $token)
  }
}
R.register(PublicDocument)
