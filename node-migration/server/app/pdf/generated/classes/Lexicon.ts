// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { NameTransliterator } from './NameTransliterator.js'
import { R, F } from '../../runtime/index.js'

export class Lexicon {
  static fqcn = 'App\\Support\\Lexicon'
  static get DROPPED(): any {
    return R.once(this, 'DROPPED', () => R.l('من', 'في', 'ال'))
  }
  static get JOINERS(): any {
    return R.once(this, 'JOINERS', () => R.m(['و', 'and'], ['مع', 'with'], ['أو', 'or']))
  }
  static get ADJECTIVES(): any {
    return R.once(this, 'ADJECTIVES', () =>
      R.m(
        ['صغير', 'Small'],
        ['صغيرة', 'Small'],
        ['وسط', 'Medium'],
        ['متوسط', 'Medium'],
        ['متوسطة', 'Medium'],
        ['كبير', 'Large'],
        ['كبيرة', 'Large'],
        ['ضخم', 'Extra large'],
        ['فاخر', 'Premium'],
        ['فاخرة', 'Premium'],
        ['مميز', 'Special'],
        ['مميّز', 'Special'],
        ['عادي', 'Standard'],
        ['عادية', 'Standard'],
        ['خاص', 'Special'],
        ['خاصة', 'Special'],
        ['خاصّة', 'Special'],
        ['مفرد', 'Single'],
        ['مفردة', 'Single'],
        ['مزدوج', 'Double'],
        ['طويل', 'Tall'],
        ['قصير', 'Short'],
        ['جديد', 'New'],
        ['جديدة', 'New'],
        ['وطني', 'National'],
        ['متنوعة', 'Assorted'],
        ['مشكّل', 'Assorted'],
        ['مشكل', 'Assorted'],
        ['أحمر', 'Red'],
        ['حمراء', 'Red'],
        ['أبيض', 'White'],
        ['بيضاء', 'White'],
        ['أصفر', 'Yellow'],
        ['صفراء', 'Yellow'],
        ['وردي', 'Pink'],
        ['ورديّة', 'Pink'],
        ['أزرق', 'Blue'],
        ['زرقاء', 'Blue'],
        ['أسود', 'Black'],
        ['سوداء', 'Black'],
        ['أخضر', 'Green'],
        ['خضراء', 'Green'],
        ['بنفسجي', 'Purple'],
        ['ذهبي', 'Gold'],
        ['ذهبية', 'Gold'],
        ['فضي', 'Silver'],
        ['فضية', 'Silver'],
        ['برتقالي', 'Orange'],
        ['ملون', 'Multicoloured'],
        ['ملوّن', 'Multicoloured'],
        ['ملونة', 'Multicoloured'],
        ['مشكّلة', 'Assorted'],
        ['مشكلة', 'Assorted'],
        ['متنوّع', 'Assorted'],
        ['متنوع', 'Assorted'],
        ['فخم', 'Luxury'],
        ['فخمة', 'Luxury'],
        ['طبيعي', 'Natural'],
        ['طبيعية', 'Natural'],
        ['صناعي', 'Artificial'],
        ['صناعية', 'Artificial'],
        ['يدوي', 'Handmade'],
        ['يدوية', 'Handmade'],
        ['زراعية', 'Potting'],
        ['زراعي', 'Potting'],
        ['زينة', 'Ornamental'],
        ['معطّرة', 'Scented'],
        ['معطرة', 'Scented'],
        ['معطّر', 'Scented'],
        ['معطر', 'Scented'],
        ['ملكي', 'Royal'],
        ['ملكية', 'Royal']
      )
    )
  }
  static get NOUNS(): any {
    return R.once(this, 'NOUNS', () =>
      R.m(
        ['ورد', R.l('Roses', 'Rose')],
        ['وردة', 'Rose'],
        ['ورود', R.l('Roses', 'Rose')],
        ['زهرة', 'Flower'],
        ['زهور', R.l('Flowers', 'Flower')],
        ['أزهار', R.l('Flowers', 'Flower')],
        ['باقة', 'Bouquet'],
        ['باقات', 'Bouquets'],
        ['بوكيه', 'Bouquet'],
        ['بوكيهات', 'Bouquets'],
        ['شتلة', 'Seedling'],
        ['شتلات', 'Seedlings'],
        ['نبتة', 'Plant'],
        ['نباتات', R.l('Plants', 'Plant')],
        ['زرع', R.l('Plants', 'Plant')],
        ['ساق', 'Stem'],
        ['جوري', 'Damask rose'],
        ['توليب', 'Tulip'],
        ['أوركيد', 'Orchid'],
        ['أوركيدا', 'Orchid'],
        ['قرنفل', 'Carnation'],
        ['ليلي', 'Lily'],
        ['ياسمين', 'Jasmine'],
        ['نرجس', 'Narcissus'],
        ['لافندر', 'Lavender'],
        ['صبار', 'Cactus'],
        ['أوراق', 'Foliage'],
        ['ورق', 'Paper'],
        ['أغصان', 'Branches'],
        ['زجاج', 'Glass'],
        ['تغليف', 'Wrapping'],
        ['غلاف', 'Wrapper'],
        ['شريط', 'Ribbon'],
        ['أشرطة', 'Ribbons'],
        ['بطاقة', 'Card'],
        ['بطاقات', 'Cards'],
        ['مزهرية', 'Vase'],
        ['مزهريات', 'Vases'],
        ['سلة', 'Basket'],
        ['سلال', 'Baskets'],
        ['صندوق', 'Box'],
        ['صناديق', 'Boxes'],
        ['علبة', 'Box'],
        ['علب', 'Boxes'],
        ['كيس', 'Bag'],
        ['أكياس', 'Bags'],
        ['دبّ', R.l('Teddy bear', 'Teddy')],
        ['دب', R.l('Teddy bear', 'Teddy')],
        ['دباديب', 'Teddy bears'],
        ['بالون', 'Balloon'],
        ['بالونات', 'Balloons'],
        ['شمعة', 'Candle'],
        ['شموع', 'Candles'],
        ['شوكولاتة', 'Chocolate'],
        ['شوكولا', 'Chocolate'],
        ['حلوى', 'Sweets'],
        ['تمر', 'Dates'],
        ['عطر', 'Perfume'],
        ['عطور', R.l('Perfumes', 'Perfume')],
        ['بخور', 'Incense'],
        ['عود', 'Oud'],
        ['هدية', 'Gift'],
        ['هدايا', R.l('Gifts', 'Gift')],
        ['إهداء', 'Gift'],
        ['توصيل', 'Delivery'],
        ['سماد', 'Fertiliser'],
        ['تربة', 'Soil'],
        ['أصيص', 'Pot'],
        ['أصص', 'Pots'],
        ['ماء', 'Water'],
        ['رذاذ', 'Spray'],
        ['مقص', 'Shears'],
        ['أدوات', 'Tools'],
        ['مرشّة', 'Mister'],
        ['مرشة', 'Mister'],
        ['إكليل', 'Wreath'],
        ['أكاليل', 'Wreaths'],
        ['فواكه', R.l('Fruit', 'Fruit')],
        ['فاكهة', 'Fruit'],
        ['ميلاد', 'Birthday'],
        ['زواج', 'Wedding'],
        ['خطوبة', 'Engagement'],
        ['تخرّج', 'Graduation'],
        ['تخرج', 'Graduation'],
        ['مولود', 'Newborn'],
        ['تهنئة', 'Congratulations'],
        ['شكر', 'Thanks'],
        ['اعتذار', 'Apology'],
        ['عزاء', 'Condolence'],
        ['ذكرى', 'Anniversary'],
        ['عيد', 'Eid'],
        ['رمضان', 'Ramadan'],
        ['حب', 'Love'],
        ['حبّ', 'Love'],
        ['معايدة', 'Greeting'],
        ['ترحيب', 'Welcome'],
        ['شفاء', 'Get well'],
        ['نجاح', 'Success'],
        ['افتتاح', 'Opening'],
        ['وداع', 'Farewell'],
        ['منتج', 'Product'],
        ['منتجات', R.l('Products', 'Product')],
        ['صنف', 'Item'],
        ['أصناف', R.l('Items', 'Item')],
        ['قسم', 'Category'],
        ['أقسام', 'Categories'],
        ['عرض', 'Offer'],
        ['عروض', 'Offers'],
        ['خصم', 'Discount'],
        ['مجموعة', 'Set'],
        ['طقم', 'Set'],
        ['قطعة', 'Piece'],
        ['حبة', 'Piece'],
        ['خدمة', 'Service'],
        ['خدمات', R.l('Services', 'Service')],
        ['إضافة', 'Add-on'],
        ['إضافات', R.l('Add-ons', 'Add-on')],
        ['مستلزمات', 'Supplies']
      )
    )
  }
  static get _folded(): any {
    return R.sget(this, 'folded', () => null)
  }
  static set _folded(v: any) {
    R.sset(this, 'folded', v)
  }

  static classify($bare: any): any {
    let $entry: any, $head: any, $attr: any
    $bare = R.s($bare)
    if (!(R.at(Lexicon.ADJECTIVES, $bare) != null) && !(R.at(Lexicon.NOUNS, $bare) != null)) {
      $bare = R.at(Lexicon.folded(), Lexicon.fold($bare)) ?? $bare
    }
    if (R.at(Lexicon.ADJECTIVES, $bare) != null) {
      return R.m(
        ['kind', 'adj'],
        ['head', R.at(Lexicon.ADJECTIVES, $bare)],
        ['attr', R.at(Lexicon.ADJECTIVES, $bare)]
      )
    }
    if (R.at(Lexicon.NOUNS, $bare) != null) {
      $entry = R.at(Lexicon.NOUNS, $bare)
      $head = F.is_array($entry) ? R.at($entry, 0) : $entry
      $attr = F.is_array($entry) ? R.at($entry, 1) : $entry
      return R.m(['kind', 'noun'], ['head', $head], ['attr', $attr])
    }
    return null
  }

  static fold($word: any): any {
    $word = R.s($word)
    return F.str_replace(R.l('أ', 'إ', 'آ'), 'ا', $word)
  }

  static folded(): any {
    let $key: any, _t1: any
    if (Lexicon._folded == null) {
      Lexicon._folded = R.l()
      L1: for (const [, v1] of R.each(
        R.m(R.spread(F.array_keys(Lexicon.ADJECTIVES)), R.spread(F.array_keys(Lexicon.NOUNS)))
      )) {
        $key = v1
        R.at(Lexicon._folded, Lexicon.fold(R.s($key))) ??
          ((_t1 = R.s($key)),
          (Lexicon._folded = R.put(Lexicon._folded, [Lexicon.fold(R.s($key))], _t1)),
          _t1)
      }
    }
    return Lexicon._folded
  }

  static normalize($text: any): any {
    $text = R.s($text)
    $text =
      F.preg_replace('/[\\x{0610}-\\x{061A}\\x{064B}-\\x{0652}\\x{0640}]/u', '', $text) ?? $text
    return F.trim(F.preg_replace('/\\s+/u', ' ', $text) ?? $text)
  }

  static order($pieces: any): any {
    let $adjectives: any,
      $nouns: any,
      $tail: any,
      $piece: any,
      _t1: any,
      _t2: any,
      _t3: any,
      _t4: any,
      $words: any,
      $i: any,
      $noun: any
    $adjectives = R.l()
    $nouns = R.l()
    $tail = R.l()
    L2: for (const [, v2] of R.each($pieces)) {
      $piece = v2
      ;((_t1 = R.at($piece, 'kind')),
        _t1 === 'adj'
          ? ((_t2 = R.cp(R.at($piece, 'head'))),
            ($adjectives = R.put($adjectives, [R.NEXT], _t2)),
            _t2)
          : _t1 === 'tail'
            ? ((_t3 = R.cp(R.at($piece, 'head'))), ($tail = R.put($tail, [R.NEXT], _t3)), _t3)
            : ((_t4 = R.cp($piece)), ($nouns = R.put($nouns, [R.NEXT], _t4)), _t4))
    }
    $adjectives = R.cp(F.array_reverse(R.cp($adjectives)))
    $nouns = R.cp(F.array_reverse(R.cp($nouns)))
    $words = R.cp($adjectives)
    L3: for (const [k3, v3] of R.each($nouns)) {
      $i = k3
      $noun = v3
      $words = R.put(
        $words,
        [R.NEXT],
        R.cp(R.same($i, F.count(R.cp($nouns)) - 1) ? R.at($noun, 'head') : R.at($noun, 'attr'))
      )
    }
    return F.implode(' ', F.array_merge(R.cp($words), R.cp($tail)))
  }

  static strip($word: any): any {
    $word = R.s($word)
    $word = F.preg_replace('/^[\\p{P}\\p{Z}]+|[\\p{P}\\p{Z}]+$/u', '', $word) ?? $word
    return F.mb_strlen($word, 'UTF-8') > 3 && F.str_starts_with($word, 'ال')
      ? F.mb_substr($word, 2, null, 'UTF-8')
      : $word
  }

  static translate($text: any): any {
    let _t1: any,
      $words: any,
      $segments: any,
      $known: any,
      $word: any,
      $bare: any,
      $piece: any,
      $out: any,
      $segment: any,
      $phrase: any
    if ($text != null) $text = R.s($text)
    $text = F.trim(R.s($text))
    if ($text === '' || !R.t(NameTransliterator.isArabic($text))) {
      return null
    }
    $words = R.t((_t1 = F.preg_split('/\\s+/u', Lexicon.normalize($text), -1, 1))) ? _t1 : R.l()
    if (R.same($words, R.l())) {
      return null
    }
    $segments = R.l(R.l())
    $known = 0
    L4: for (const [, v4] of R.each($words)) {
      $word = v4
      $bare = Lexicon.strip($word)
      if (F.in_array($bare, Lexicon.DROPPED, true)) {
        continue L4
      }
      if (R.at(Lexicon.JOINERS, $bare) != null) {
        $segments = R.put($segments, [R.NEXT], R.l())
        continue L4
      }
      if (R.t(F.preg_match('/^[0-9٠-٩]+$/u', $bare))) {
        $segments = R.put(
          $segments,
          [F.count(R.cp($segments)) - 1, R.NEXT],
          R.m(['kind', 'tail'], ['head', $bare], ['attr', $bare])
        )
        continue L4
      }
      $piece = Lexicon.classify($bare)
      if ($piece == null && F.mb_strlen($bare, 'UTF-8') > 2 && F.str_starts_with($bare, 'و')) {
        $piece = Lexicon.classify(Lexicon.strip(F.mb_substr($bare, 1, null, 'UTF-8')))
        if ($piece != null) {
          $segments = R.put($segments, [R.NEXT], R.l())
        }
      }
      if ($piece == null) {
        return null
      }
      $segments = R.put($segments, [F.count(R.cp($segments)) - 1, R.NEXT], R.cp($piece))
      ;($known = R.num($known) + 1) - 1
    }
    if ($known === 0) {
      return null
    }
    $out = R.l()
    L5: for (const [, v5] of R.each($segments)) {
      $segment = v5
      $phrase = Lexicon.order($segment)
      if ($phrase !== '') {
        $out = R.put($out, [R.NEXT], R.cp($phrase))
      }
    }
    return F.ucfirst(F.mb_strtolower(F.implode(' and ', R.cp($out)), 'UTF-8'))
  }
}
R.register(Lexicon)
