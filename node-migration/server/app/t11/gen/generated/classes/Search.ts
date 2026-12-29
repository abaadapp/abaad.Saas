// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, DB } from '../../runtime/index.js'

export class Search {
  static fqcn = "App\\Support\\Search"
  static get ESCAPE(): any { return R.once(this, 'ESCAPE', () => "!") }
  static get MAX_WORDS(): any { return R.once(this, 'MAX_WORDS', () => 8) }
  static get FOLD_DROP(): any { return R.once(this, 'FOLD_DROP', () => "/[\\x{064B}-\\x{065F}\\x{0670}\\x{0640}]/u") }
  static get FOLD_FROM(): any { return R.once(this, 'FOLD_FROM', () => "أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹") }
  static get FOLD_TO(): any { return R.once(this, 'FOLD_TO', () => "اااايهوي01234567890123456789") }
  static get SQLITE_FOLD(): any { return R.once(this, 'SQLITE_FOLD', () => "abaad_fold") }

  static any($query: any, $columns: any, $word: any): any {
let _t1: any, $grammar: any, $driver: any, $pattern: any, $column: any; $word = R.s($word); 
(_t1 = Search.engine($query), $grammar = R.at(_t1, 0), $driver = R.at(_t1, 1), _t1);
$pattern = (("%" + R.s(Search.escape($word))) + "%");
L1: for (const [, v1] of R.each($columns)) {
$column = v1;
R.call($query, "orWhereRaw", [(((((R.s(Search.folded(R.call($grammar, "wrap", [$column]), $driver)) + " ") + R.s(Search.operatorFor($driver))) + " ? escape '") + R.s(Search.ESCAPE)) + "'"), R.l($pattern)]);
}
return $query;
  }

  static dropped(): any {
let $chars: any, $code: any; 
$chars = R.l();
L2: for (const [, v2] of R.each(R.m(R.spread(F.range(1611, 1631)), [R.NEXT, 1648], [R.NEXT, 1600]))) {
$code = v2;
$chars = R.put($chars, [R.NEXT], R.cp(F.mb_chr($code, "UTF-8")));
}
return $chars;
  }

  static engine($query: any): any {
let $base: any; 
$base = (R.isA($query, "Illuminate\\Database\\Eloquent\\Builder") ? R.call($query, "getQuery", []) : $query);
Search.teach(R.call($base, "getConnection", []));
return R.l(R.call($base, "getGrammar", []), R.call(R.call($base, "getConnection", []), "getDriverName", []));
  }

  static escape($text: any): any {
$text = R.s($text); 
return F.str_replace(R.l(Search.ESCAPE, "%", "_"), R.l((R.s(Search.ESCAPE) + R.s(Search.ESCAPE)), (R.s(Search.ESCAPE) + "%"), (R.s(Search.ESCAPE) + "_")), $text);
  }

  static fold($text: any): any {
if ($text != null) $text = R.s($text); 
$text = F.mb_strtolower(R.s($text), "UTF-8");
$text = F.strtr($text, Search.pairs());
$text = R.s(F.preg_replace(Search.FOLD_DROP, "", $text));
return F.trim(R.s(F.preg_replace("/\\s+/u", " ", $text)));
  }

  static folded($wrapped: any, $driver: any): any {
$wrapped = R.s($wrapped); $driver = R.s($driver); 
if (($driver === "pgsql")) {
return (((((("" + "translate(" + R.s($wrapped) + ", '") + R.s(Search.FOLD_FROM)) + F.implode("", Search.dropped())) + "', '") + R.s(Search.FOLD_TO)) + "')");
}
if (($driver === "sqlite")) {
return (R.s(Search.SQLITE_FOLD) + ("" + "(" + R.s($wrapped) + ")"));
}
return ("" + "lower(" + R.s($wrapped) + ")");
  }

  static like($connection: any = null): any {
if ($connection != null) $connection = R.s($connection); 
return Search.operatorFor(R.call(DB.connection($connection), "getDriverName", []));
  }

  static match($query: any, $columns: any, $term: any, $also: any = null): any {
if ($term != null) $term = R.s($term); 
for (const [, $word] of R.each(Search.words($term))) { $query.where(($w: any) => { Search.any($w, $columns, $word); if ($also != null && R.fn($also)($w, $word) instanceof Promise) throw new R.Unsupported("C16: Search::match ($also) غير متزامنة") }) }; return $query
  }

  static operatorFor($driver: any): any {
$driver = R.s($driver); 
return (($driver === "pgsql") ? "ilike" : "like");
  }

  static pairs(): any {

return F.array_combine(F.mb_str_split(Search.FOLD_FROM), F.mb_str_split(Search.FOLD_TO));
  }

  static teach($connection: any): any {

void $connection; return null
  }

  static term($request: any, $key: any = "q"): any {
$key = R.s($key); 
return F.trim(F.str_replace("%", "", R.s(R.call($request, "query", [$key]))));
  }

  static words($text: any): any {
let $folded: any; if ($text != null) $text = R.s($text); 
$folded = Search.fold($text);
return (($folded === "") ? R.l() : F.array_slice(F.explode(" ", $folded), 0, Search.MAX_WORDS));
  }
}
R.register(Search)
