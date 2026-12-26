// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Order } from './Order.js'
import { User } from './User.js'
import { Business } from './Business.js'
import { Search } from './Search.js'
import { Sort } from './Sort.js'
import { Demo } from './Demo.js'
import { R } from '../../runtime/index.js'

export class BusinessesList {
  static fqcn = 'App\\Support\\Lists\\BusinessesList'
  static get SORTS(): any {
    return R.once(this, 'SORTS', () =>
      R.m(
        ['name', 'name'],
        ['type', 'type'],
        ['owner', 'owner_name'],
        ['status', 'status'],
        ['registered', 'starts_at'],
        ['expires', 'ends_at'],
        ['branches', 'branches_count']
      )
    )
  }

  static async query($request: any, $sectorId: any = null): Promise<any> {
    let $q: any, $s: any, $op: any, $t: any, $p: any, $st: any, $sec: any
    if ($sectorId != null) $sectorId = R.int($sectorId)
    $q = R.call(R.call(R.call(Business.query(), 'real', []), 'with', ['plan']), 'addSelect', [
      R.m(
        [
          'last_sale',
          R.call(
            R.call(Order.query().selectRaw('MAX(ordered_at)'), 'whereColumn', [
              'orders.business_id',
              'businesses.id',
            ]),
            'sold',
            []
          ),
        ],
        [
          'owner_email',
          R.call(
            R.call(
              R.call(
                R.call(User.query().select('email'), 'whereColumn', [
                  'users.business_id',
                  'businesses.id',
                ]),
                'where',
                ['role', 'admin']
              ),
              'orderBy',
              ['id']
            ),
            'limit',
            [1]
          ),
        ]
      ),
    ])
    if (R.t(($s = Search.term($request)))) {
      $op = Search.like()
      R.call($q, 'where', [
        ($w: any): any =>
          R.call(
            R.call(
              R.call(R.call($w, 'where', ['name', $op, '' + '%' + R.s($s) + '%']), 'orWhere', [
                'owner_name',
                $op,
                '' + '%' + R.s($s) + '%',
              ]),
              'orWhere',
              ['email', $op, '' + '%' + R.s($s) + '%']
            ),
            'orWhereHas',
            [
              'users',
              ($u: any): any =>
                R.call(R.call($u, 'where', ['role', 'admin']), 'where', [
                  'email',
                  $op,
                  '' + '%' + R.s($s) + '%',
                ]),
            ]
          ),
      ])
    }
    if (R.t(($t = R.call($request, 'query', ['type'])))) {
      R.call($q, 'where', ['type', $t])
    }
    if (R.t(($p = R.call($request, 'query', ['plan'])))) {
      R.call($q, 'whereHas', ['plan', ($w: any): any => R.call($w, 'where', ['name', $p])])
    }
    if (R.t(($st = R.call($request, 'query', ['status'])))) {
      R.call($q, 'where', ['status', $st])
    }
    if (R.t(($sec = $sectorId ?? R.int(R.call($request, 'query', ['sector']))))) {
      R.call($q, 'where', ['sector_id', $sec])
    }
    await Sort.apply($q, $request, BusinessesList.SORTS, ($w: any): any =>
      R.call($w, 'orderByDesc', ['id'])
    )
    R.call($q, 'orderByDesc', ['id'])
    return $q
  }

  static async rows($request: any): Promise<any> {
    return R.call(
      await R.call(await R.call(await BusinessesList.query($request), 'get', []), 'map', [
        async ($b: any) => await Demo.businessRow($b),
      ]),
      'all',
      []
    )
  }
}
R.register(BusinessesList)
