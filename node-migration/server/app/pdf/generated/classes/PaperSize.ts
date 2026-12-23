// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class PaperSize {
  static fqcn = 'App\\Support\\Document\\PaperSize'
  static get T80(): any {
    return R.once(this, 'T80', () => '80mm')
  }
  static get A4(): any {
    return R.once(this, 'A4', () => 'A4')
  }
  static get T58(): any {
    return R.once(this, 'T58', () => '58mm')
  }
  static get DEFAULT(): any {
    return R.once(this, 'DEFAULT', () => PaperSize.A4)
  }
  static get PRESETS(): any {
    return R.once(this, 'PRESETS', () =>
      R.m(
        [
          PaperSize.A4,
          R.m(
            ['kind', 'sheet'],
            ['width', 210],
            ['height', 297],
            ['top', 14],
            ['side', 13],
            ['bottom', 20],
            ['footer', 6]
          ),
        ],
        [
          PaperSize.A5,
          R.m(
            ['kind', 'sheet'],
            ['width', 148],
            ['height', 210],
            ['top', 10],
            ['side', 10],
            ['bottom', 15],
            ['footer', 5]
          ),
        ],
        [
          PaperSize.T80,
          R.m(
            ['kind', 'strip'],
            ['width', 80],
            ['height', null],
            ['top', 3],
            ['side', 3],
            ['bottom', 2],
            ['footer', 0]
          ),
        ],
        [
          PaperSize.T58,
          R.m(
            ['kind', 'strip'],
            ['width', 58],
            ['height', null],
            ['top', 3],
            ['side', 2],
            ['bottom', 2],
            ['footer', 0]
          ),
        ]
      )
    )
  }
  static get A5(): any {
    return R.once(this, 'A5', () => 'A5')
  }

  static css($p: any): any {
    let $n: any, $pad: any, $lines: any
    $n = ($v: any): any => {
      $v = R.num($v)
      return F.rtrim(F.rtrim(F.number_format($v, 2, '.', ''), '0'), '.') + 'mm'
    }
    $pad =
      R.s($n(R.at($p, 'top'))) + ' ' + R.s($n(R.at($p, 'side'))) + ' ' + R.s($n(R.at($p, 'bottom')))
    $lines = R.l()
    $lines = R.put($lines, [R.NEXT], '    /*')
    $lines = R.put($lines, [R.NEXT], '        مقاسُ الصفحة للمتصفّح عند الطبع — وmpdf يتجاهله.')
    $lines = R.put($lines, [R.NEXT], '')
    $lines = R.put($lines, [R.NEXT], '        وهو داخل `@media print` عمدًا: مقاسُ mpdf يصله من')
    $lines = R.put($lines, [R.NEXT], '        `format` وهوامشُه من `margin_*`، و`@page` عنده يُبطل')
    $lines = R.put(
      $lines,
      [R.NEXT],
      '        تذييلَ الصفحة فيختفي ترقيمُها. انظر `MpdfDriver::base`.'
    )
    $lines = R.put($lines, [R.NEXT], '    */')
    $lines = R.put($lines, [R.NEXT], '    @media print {')
    $lines = R.put($lines, [R.NEXT], '        @page {')
    if (R.at($p, 'height') != null) {
      $lines = R.put(
        $lines,
        [R.NEXT],
        '            size: ' + R.s($n(R.at($p, 'width'))) + ' ' + R.s($n(R.at($p, 'height'))) + ';'
      )
    }
    $lines = R.put($lines, [R.NEXT], '            margin: ' + R.s($pad) + ';')
    $lines = R.put($lines, [R.NEXT], '        }')
    $lines = R.put($lines, [R.NEXT], '')
    $lines = R.put($lines, [R.NEXT], '        html, body { margin: 0; padding: 0; }')
    $lines = R.put($lines, [R.NEXT], '')
    $lines = R.put(
      $lines,
      [R.NEXT],
      '        /* والحشوُ في `@page` لا في الصندوق: لئلّا يُحسب مرّتين */'
    )
    $lines = R.put($lines, [R.NEXT], '        .paper { width: auto; padding: 0; }')
    if (R.at($p, 'height') != null) {
      $lines = R.put($lines, [R.NEXT], '')
      $lines = R.put($lines, [R.NEXT], '        .paper {')
      $lines = R.put($lines, [R.NEXT], '            display: flex;')
      $lines = R.put($lines, [R.NEXT], '            flex-direction: column;')
      $lines = R.put(
        $lines,
        [R.NEXT],
        '            min-height: ' +
          R.s($n(R.num(R.at($p, 'height')) - R.num(R.at($p, 'top')) - R.num(R.at($p, 'bottom')))) +
          ';'
      )
      $lines = R.put($lines, [R.NEXT], '        }')
    }
    $lines = R.put($lines, [R.NEXT], '    }')
    $lines = R.put($lines, [R.NEXT], '')
    $lines = R.put($lines, [R.NEXT], '    /*')
    $lines = R.put(
      $lines,
      [R.NEXT],
      '        وصندوقُ الورقة للشاشة وحدها — mpdf يقرأ `print` ويتجاهل هذه الكتلة.'
    )
    $lines = R.put($lines, [R.NEXT], '')
    $lines = R.put(
      $lines,
      [R.NEXT],
      '        وبها تُرى الورقةُ في المعاينة وفي الرابط بمقاسها وهوامشِها كما'
    )
    $lines = R.put(
      $lines,
      [R.NEXT],
      '        ستُطبع تمامًا. ولو وُضعت خارج `@media screen` لتضاعف الحشو في'
    )
    $lines = R.put($lines, [R.NEXT], '        الـPDF: هامشُ المحرّك، ثمّ حشوُ الصندوق فوقه.')
    $lines = R.put($lines, [R.NEXT], '    */')
    $lines = R.put($lines, [R.NEXT], '    @media screen {')
    $lines = R.put($lines, [R.NEXT], '        html, body { margin: 0; padding: 0; width: auto; }')
    $lines = R.put($lines, [R.NEXT], '')
    $lines = R.put($lines, [R.NEXT], '        .paper {')
    $lines = R.put($lines, [R.NEXT], '            width: ' + R.s($n(R.at($p, 'width'))) + ';')
    if (R.at($p, 'height') != null) {
      $lines = R.put(
        $lines,
        [R.NEXT],
        '            min-height: ' + R.s($n(R.at($p, 'height'))) + ';'
      )
    }
    $lines = R.put($lines, [R.NEXT], '            padding: ' + R.s($pad) + ';')
    $lines = R.put($lines, [R.NEXT], '            margin: 0 auto;')
    $lines = R.put($lines, [R.NEXT], '            background: #fff;')
    $lines = R.put($lines, [R.NEXT], '        }')
    $lines = R.put($lines, [R.NEXT], '    }')
    return F.implode('\n', R.cp($lines))
  }

  static isStrip($key: any): any {
    if ($key != null) $key = R.s($key)
    return R.at(PaperSize.of($key), 'kind') === 'strip'
  }

  static of($key: any): any {
    if ($key != null) $key = R.s($key)
    return R.at(PaperSize.PRESETS, $key ?? '') ?? R.at(PaperSize.PRESETS, PaperSize.DEFAULT)
  }

  static sheets(): any {
    return F.array_values(
      F.array_keys(
        F.array_filter(PaperSize.PRESETS, ($p: any): any => R.at($p, 'kind') === 'sheet')
      )
    )
  }

  static strips(): any {
    return F.array_values(
      F.array_keys(
        F.array_filter(PaperSize.PRESETS, ($p: any): any => R.at($p, 'kind') === 'strip')
      )
    )
  }
}
R.register(PaperSize)
