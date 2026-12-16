<?php

namespace App\Support\Agreements;

use App\Models\PlatformDocumentTemplate;
use ZipArchive;

/**
 * كتابُ شروط الخدمات بصيغة DOCX حقيقيّة (Office Open XML) تُبنى يدويًّا بـZipArchive — بلا مكتبةٍ خارجيّة.
 * المحتوى والترتيب كما في PDF: العنوان، التاريخ، تنبيه المسوّدات، المحتويات، ثم كلّ مجموعةٍ بلغتيها.
 */
class TermsBookDocx
{
    private const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';

    /** @param iterable<PlatformDocumentTemplate> $rows */
    public static function build(iterable $rows, string $date): string
    {
        $body = '';
        $body .= self::p(__('شروط وأحكام منصّة أبعاد — نسخة للمراجعة القانونية'), 'Title', true);
        $body .= self::p('Abaad Platform Terms — legal review copy', 'Title', false);
        $body .= self::p(__('التاريخ').': '.$date, null, true);
        $body .= self::p('Date: '.$date, null, false);
        $body .= self::p(__('تنبيه: هذه النصوص مسوّداتٌ لم تُعتمد قانونيًّا بعد، إلّا المجموعة المعلَّمة «معتمدة» صراحةً. لا تُعدّ ملزمةً ولا نهائية.'), null, true, true);
        $body .= self::p('Notice: these texts are DRAFTS and have not yet been legally approved, except any group explicitly marked "Approved". They are neither binding nor final.', null, false, true);
        $body .= self::p(__('المحتويات').' / Contents', 'Heading2', true);

        $list = [];
        foreach ($rows as $t) {
            $list[] = $t;
        }
        foreach ($list as $i => $t) {
            $body .= self::p(($i + 1).'. '.$t->title, null, true);
            $body .= self::p(($i + 1).'. '.($t->title_en ?: '—').' ('.$t->service_code.')', null, false);
        }

        foreach ($list as $i => $t) {
            $approved = $t->legallyApproved();
            $body .= self::p(($i + 1).'. '.$t->title, 'Heading1', true, false, true);
            $body .= self::p(
                __('الرمز').': '.$t->service_code.' · '.__('الإصدار').': v'.$t->version.' · '.__('الحالة القانونية').': '
                .($approved ? __('معتمدة') : __('مسوّدة')).' / '.($approved ? 'Approved' : 'Draft'),
                null, true
            );
            foreach (self::clauses($t->terms) as $k => $c) {
                $body .= self::p(($k + 1).'. '.($c['h'] !== '' ? $c['h'].' — ' : '').$c['b'], null, true);
            }
            $body .= self::p(($t->title_en ?: $t->title).' (English · '.($approved ? 'Approved' : 'Draft').' · v'.$t->version.')', 'Heading2', false);
            $en = self::clauses($t->terms_en);
            if ($en === []) {
                $body .= self::p(__('لا نصّ إنجليزيًّا بعد').' / No English text yet', null, false);
            }
            foreach ($en as $k => $c) {
                $body .= self::p(($k + 1).'. '.($c['h'] !== '' ? $c['h'].' — ' : '').$c['b'], null, false);
            }
        }

        $document = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document '.self::NS.'><w:body>'.$body
            .'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>';

        $tmp = tempnam(sys_get_temp_dir(), 'tbd');
        $zip = new ZipArchive;
        $zip->open($tmp, ZipArchive::OVERWRITE);
        $zip->addFromString('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/></Types>');
        $zip->addFromString('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
        $zip->addFromString('word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/></Relationships>');
        $zip->addFromString('word/document.xml', $document);
        $zip->addFromString('word/styles.xml', self::styles());
        $zip->addFromString('word/settings.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings '.self::NS.'><w:defaultTabStop w:val="720"/><w:compat/></w:settings>');
        $zip->close();
        $bytes = (string) file_get_contents($tmp);
        @unlink($tmp);

        return $bytes;
    }

    /** @return list<array{h:string,b:string}> */
    private static function clauses($list): array
    {
        $out = [];
        foreach ($list ?? [] as $i) {
            if (is_array($i) && trim((string) ($i['h'] ?? '').(string) ($i['b'] ?? '')) !== '') {
                $out[] = ['h' => (string) ($i['h'] ?? ''), 'b' => (string) ($i['b'] ?? '')];
            }
        }

        return $out;
    }

    private static function p(string $text, ?string $style, bool $rtl, bool $bold = false, bool $pageBreak = false): string
    {
        $ppr = ($style ? '<w:pStyle w:val="'.$style.'"/>' : '').($pageBreak ? '<w:pageBreakBefore/>' : '')
            .($rtl ? '<w:bidi/>' : '');
        $rpr = ($rtl ? '<w:rtl/>' : '').($bold ? '<w:b/><w:bCs/>' : '');

        return '<w:p><w:pPr>'.$ppr.'</w:pPr><w:r>'.($rpr !== '' ? '<w:rPr>'.$rpr.'</w:rPr>' : '')
            .'<w:t xml:space="preserve">'.htmlspecialchars($text, ENT_XML1 | ENT_QUOTES, 'UTF-8').'</w:t></w:r></w:p>';
    }

    private static function styles(): string
    {
        $fonts = '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Arial"/>';
        $s = static fn (string $id, string $name, int $sz, bool $b, string $ppr = '') => '<w:style w:type="paragraph" w:styleId="'.$id.'"><w:name w:val="'.$name.'"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr>'.$ppr.'</w:pPr><w:rPr>'
            .($b ? '<w:b/><w:bCs/>' : '').'<w:sz w:val="'.$sz.'"/><w:szCs w:val="'.$sz.'"/></w:rPr></w:style>';

        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles '.self::NS.'><w:docDefaults><w:rPrDefault><w:rPr>'.$fonts
            .'<w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="288" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>'
            .'<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>'
            .$s('Title', 'Title', 44, true, '<w:spacing w:after="160"/>')
            .$s('Heading1', 'heading 1', 32, true, '<w:keepNext/><w:spacing w:before="240" w:after="120"/><w:outlineLvl w:val="0"/>')
            .$s('Heading2', 'heading 2', 26, true, '<w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="1"/>')
            .'</w:styles>';
    }
}
