// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, ZipArchive } from '../../runtime/index.js'

export class TermsBookDocx {
  static fqcn = 'App\\Support\\Agreements\\TermsBookDocx'
  static get NS(): any {
    return R.once(
      this,
      'NS',
      () => 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
    )
  }

  static build($rows: any, $date: any): any {
    let $body: any,
      $list: any,
      $t: any,
      $i: any,
      _t1: any,
      $approved: any,
      $k: any,
      $c: any,
      _t2: any,
      $en: any,
      $document: any,
      $tmp: any,
      $zip: any,
      $bytes: any
    $date = R.s($date)
    $body = ''
    $body =
      R.s($body) +
      R.s(TermsBookDocx.p(F.__('شروط وأحكام منصّة أبعاد — نسخة للمراجعة القانونية'), 'Title', true))
    $body =
      R.s($body) + R.s(TermsBookDocx.p('Abaad Platform Terms — legal review copy', 'Title', false))
    $body = R.s($body) + R.s(TermsBookDocx.p(R.s(F.__('التاريخ')) + ': ' + R.s($date), null, true))
    $body = R.s($body) + R.s(TermsBookDocx.p('Date: ' + R.s($date), null, false))
    $body =
      R.s($body) +
      R.s(
        TermsBookDocx.p(
          F.__(
            'تنبيه: هذه النصوص مسوّداتٌ لم تُعتمد قانونيًّا بعد، إلّا المجموعة المعلَّمة «معتمدة» صراحةً. لا تُعدّ ملزمةً ولا نهائية.'
          ),
          null,
          true,
          true
        )
      )
    $body =
      R.s($body) +
      R.s(
        TermsBookDocx.p(
          'Notice: these texts are DRAFTS and have not yet been legally approved, except any group explicitly marked "Approved". They are neither binding nor final.',
          null,
          false,
          true
        )
      )
    $body =
      R.s($body) + R.s(TermsBookDocx.p(R.s(F.__('المحتويات')) + ' / Contents', 'Heading2', true))
    $list = R.l()
    L1: for (const [, v1] of R.each($rows)) {
      $t = v1
      $list = R.put($list, [R.NEXT], R.cp($t))
    }
    L2: for (const [k2, v2] of R.each($list)) {
      $i = k2
      $t = v2
      $body =
        R.s($body) +
        R.s(TermsBookDocx.p(R.s(R.add($i, 1)) + '. ' + R.s(R.prop($t, 'title')), null, true))
      $body =
        R.s($body) +
        R.s(
          TermsBookDocx.p(
            R.s(R.add($i, 1)) +
              '. ' +
              R.s(R.t((_t1 = R.prop($t, 'title_en'))) ? _t1 : '—') +
              ' (' +
              R.s(R.prop($t, 'service_code')) +
              ')',
            null,
            false
          )
        )
    }
    L3: for (const [k3, v3] of R.each($list)) {
      $i = k3
      $t = v3
      $approved = R.call($t, 'legallyApproved', [])
      $body =
        R.s($body) +
        R.s(
          TermsBookDocx.p(
            R.s(R.add($i, 1)) + '. ' + R.s(R.prop($t, 'title')),
            'Heading1',
            true,
            false,
            true
          )
        )
      $body =
        R.s($body) +
        R.s(
          TermsBookDocx.p(
            R.s(F.__('الرمز')) +
              ': ' +
              R.s(R.prop($t, 'service_code')) +
              ' · ' +
              R.s(F.__('الإصدار')) +
              ': v' +
              R.s(R.prop($t, 'version')) +
              ' · ' +
              R.s(F.__('الحالة القانونية')) +
              ': ' +
              R.s(R.t($approved) ? F.__('معتمدة') : F.__('مسوّدة')) +
              ' / ' +
              R.s(R.t($approved) ? 'Approved' : 'Draft'),
            null,
            true
          )
        )
      L4: for (const [k4, v4] of R.each(TermsBookDocx.clauses(R.prop($t, 'terms')))) {
        $k = k4
        $c = v4
        $body =
          R.s($body) +
          R.s(
            TermsBookDocx.p(
              R.s(R.add($k, 1)) +
                '. ' +
                R.s(R.at($c, 'h') !== '' ? R.s(R.at($c, 'h')) + ' — ' : '') +
                R.s(R.at($c, 'b')),
              null,
              true
            )
          )
      }
      $body =
        R.s($body) +
        R.s(
          TermsBookDocx.p(
            R.s(R.t((_t2 = R.prop($t, 'title_en'))) ? _t2 : R.prop($t, 'title')) +
              ' (English · ' +
              R.s(R.t($approved) ? 'Approved' : 'Draft') +
              ' · v' +
              R.s(R.prop($t, 'version')) +
              ')',
            'Heading2',
            false
          )
        )
      $en = TermsBookDocx.clauses(R.prop($t, 'terms_en'))
      if (R.same($en, R.l())) {
        $body =
          R.s($body) +
          R.s(
            TermsBookDocx.p(R.s(F.__('لا نصّ إنجليزيًّا بعد')) + ' / No English text yet', null, false)
          )
      }
      L5: for (const [k5, v5] of R.each($en)) {
        $k = k5
        $c = v5
        $body =
          R.s($body) +
          R.s(
            TermsBookDocx.p(
              R.s(R.add($k, 1)) +
                '. ' +
                R.s(R.at($c, 'h') !== '' ? R.s(R.at($c, 'h')) + ' — ' : '') +
                R.s(R.at($c, 'b')),
              null,
              false
            )
          )
      }
    }
    $document =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ' +
      R.s(TermsBookDocx.NS) +
      '><w:body>' +
      R.s($body) +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>'
    $tmp = F.tempnam(F.sys_get_temp_dir(), 'tbd')
    $zip = new ZipArchive()
    R.call($zip, 'open', [$tmp, ZipArchive.OVERWRITE])
    R.call($zip, 'addFromString', [
      '[Content_Types].xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/></Types>',
    ])
    R.call($zip, 'addFromString', [
      '_rels/.rels',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    ])
    R.call($zip, 'addFromString', [
      'word/_rels/document.xml.rels',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/></Relationships>',
    ])
    R.call($zip, 'addFromString', ['word/document.xml', $document])
    R.call($zip, 'addFromString', ['word/styles.xml', TermsBookDocx.styles()])
    R.call($zip, 'addFromString', [
      'word/settings.xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings ' +
        R.s(TermsBookDocx.NS) +
        '><w:defaultTabStop w:val="720"/><w:compat/></w:settings>',
    ])
    R.call($zip, 'close', [])
    $bytes = R.s(F.file_get_contents($tmp))
    F.unlink($tmp)
    return $bytes
  }

  static clauses($list: any): any {
    let $out: any, $i: any
    $out = R.l()
    L6: for (const [, v6] of R.each($list ?? R.l())) {
      $i = v6
      if (F.is_array($i) && F.trim(R.s(R.at($i, 'h') ?? '') + R.s(R.at($i, 'b') ?? '')) !== '') {
        $out = R.put(
          $out,
          [R.NEXT],
          R.m(['h', R.s(R.at($i, 'h') ?? '')], ['b', R.s(R.at($i, 'b') ?? '')])
        )
      }
    }
    return $out
  }

  static p($text: any, $style: any, $rtl: any, $bold: any = false, $pageBreak: any = false): any {
    let $ppr: any, $rpr: any
    $text = R.s($text)
    if ($style != null) $style = R.s($style)
    $rtl = R.t($rtl)
    $bold = R.t($bold)
    $pageBreak = R.t($pageBreak)
    $ppr =
      R.s(R.t($style) ? '<w:pStyle w:val="' + R.s($style) + '"/>' : '') +
      R.s(R.t($pageBreak) ? '<w:pageBreakBefore/>' : '') +
      R.s(R.t($rtl) ? '<w:bidi/>' : '')
    $rpr = R.s(R.t($rtl) ? '<w:rtl/>' : '') + R.s(R.t($bold) ? '<w:b/><w:bCs/>' : '')
    return (
      '<w:p><w:pPr>' +
      R.s($ppr) +
      '</w:pPr><w:r>' +
      R.s($rpr !== '' ? '<w:rPr>' + R.s($rpr) + '</w:rPr>' : '') +
      '<w:t xml:space="preserve">' +
      R.s(F.htmlspecialchars($text, R.int(16) | R.int(3), 'UTF-8')) +
      '</w:t></w:r></w:p>'
    )
  }

  static styles(): any {
    let $fonts: any, $s: any
    $fonts = '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Arial"/>'
    $s = ($id: any, $name: any, $sz: any, $b: any, $ppr: any = ''): any => {
      $id = R.s($id)
      $name = R.s($name)
      $sz = R.int($sz)
      $b = R.t($b)
      $ppr = R.s($ppr)
      return (
        '<w:style w:type="paragraph" w:styleId="' +
        R.s($id) +
        '"><w:name w:val="' +
        R.s($name) +
        '"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr>' +
        R.s($ppr) +
        '</w:pPr><w:rPr>' +
        R.s(R.t($b) ? '<w:b/><w:bCs/>' : '') +
        '<w:sz w:val="' +
        R.s($sz) +
        '"/><w:szCs w:val="' +
        R.s($sz) +
        '"/></w:rPr></w:style>'
      )
    }
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ' +
      R.s(TermsBookDocx.NS) +
      '><w:docDefaults><w:rPrDefault><w:rPr>' +
      R.s($fonts) +
      '<w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="288" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
      R.s($s('Title', 'Title', 44, true, '<w:spacing w:after="160"/>')) +
      R.s(
        $s(
          'Heading1',
          'heading 1',
          32,
          true,
          '<w:keepNext/><w:spacing w:before="240" w:after="120"/><w:outlineLvl w:val="0"/>'
        )
      ) +
      R.s(
        $s(
          'Heading2',
          'heading 2',
          26,
          true,
          '<w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="1"/>'
        )
      ) +
      '</w:styles>'
    )
  }
}
R.register(TermsBookDocx)
