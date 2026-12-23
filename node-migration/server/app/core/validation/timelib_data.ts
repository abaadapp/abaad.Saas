/**
 * بيانات timelib 2022.17 (‏PHP 8.4) كما هي في مصدرها — لا تُحرَّر باليد.
 * GRAMMAR: تعريفات re2c من ext/date/lib/parse_date.re (© Derick Rethans، رخصة MIT) بلا تعليقاتها.
 * ABBR: أوّل صفّ لكلّ اختصار منطقةٍ في timezonemap.h (ما تختاره abbr_search بإزاحة -1): [صيفيّ؟، الإزاحة بالثواني].
 */
export const GRAMMAR = String.raw`any = [\000-\377];
nbsp = [\302][\240];
nnbsp = [\342][\200][\257];
space = [ \t]+ | nbsp+ | nnbsp+;
frac = "."[0-9]+;
ago = 'ago';
hour24 = [01]?[0-9] | "2"[0-4];
hour24lz = [01][0-9] | "2"[0-4];
hour12 = "0"?[1-9] | "1"[0-2];
minute = [0-5]?[0-9];
minutelz = [0-5][0-9];
second = minute | "60";
secondlz = minutelz | "60";
meridian = ([AaPp] "."? [Mm] "."?) [\000\t ];
tz = "("? [A-Za-z]{1,6} ")"? | [A-Z][a-z]+([_/-][A-Za-z]+)+;
tzcorrection = "GMT"? [+-] ((hour24 (":"? minute)?) | (hour24lz minutelz secondlz) | (hour24lz ":" minutelz ":" secondlz));
daysuf = "st" | "nd" | "rd" | "th";
month = "0"? [0-9] | "1"[0-2];
day   = (([0-2]?[0-9]) | ("3"[01])) daysuf?;
year  = [0-9]{1,4};
year2 = [0-9]{2};
year4 = [0-9]{4};
year4withsign = [+-]? [0-9]{4};
yearx = [+-] [0-9]{5,19};
dayofyear = "00"[1-9] | "0"[1-9][0-9] | [1-2][0-9][0-9] | "3"[0-5][0-9] | "36"[0-6];
weekofyear = "0"[1-9] | [1-4][0-9] | "5"[0-3];
monthlz = "0" [0-9] | "1" [0-2];
daylz   = "0" [0-9] | [1-2][0-9] | "3" [01];
dayfulls = 'sundays' | 'mondays' | 'tuesdays' | 'wednesdays' | 'thursdays' | 'fridays' | 'saturdays';
dayfull = 'sunday' | 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday';
dayabbr = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
dayspecial = 'weekday' | 'weekdays';
daytext = dayfulls | dayfull | dayabbr | dayspecial;
monthfull = 'january' | 'february' | 'march' | 'april' | 'may' | 'june' | 'july' | 'august' | 'september' | 'october' | 'november' | 'december';
monthabbr = 'jan' | 'feb' | 'mar' | 'apr' | 'may' | 'jun' | 'jul' | 'aug' | 'sep' | 'sept' | 'oct' | 'nov' | 'dec';
monthroman = "I" | "II" | "III" | "IV" | "V" | "VI" | "VII" | "VIII" | "IX" | "X" | "XI" | "XII";
monthtext = monthfull | monthabbr | monthroman;
timetiny12 = hour12 space? meridian;
timeshort12 = hour12[:.]minutelz space? meridian;
timelong12 = hour12[:.]minute[:.]secondlz space? meridian;
timetiny24 = 't' hour24;
timeshort24 = 't'? hour24[:.]minute;
timelong24 =  't'? hour24[:.]minute[:.]second;
iso8601long =  't'? hour24 [:.] minute [:.] second frac;
iso8601normtz =  't'? hour24 [:.] minute [:.] secondlz space? (tzcorrection | tz);
gnunocolon       = 't'? hour24lz minutelz;
iso8601nocolon   = 't'? hour24lz minutelz secondlz;
americanshort    = month "/" day;
american         = month "/" day "/" year;
iso8601dateslash = year4 "/" monthlz "/" daylz "/"?;
dateslash        = year4 "/" month "/" day;
iso8601date4     = year4withsign "-" monthlz "-" daylz;
iso8601date2     = year2 "-" monthlz "-" daylz;
iso8601datex     = yearx "-" monthlz "-" daylz;
gnudateshorter   = year4 "-" month;
gnudateshort     = year "-" month "-" day;
pointeddate4     = day [.\t-] month [.-] year4;
pointeddate2     = day [.\t] month "." year2;
datefull         = day ([ \t.-])* monthtext ([ \t.-])* year;
datenoday        = monthtext ([ .\t-])* year4;
datenodayrev     = year4 ([ .\t-])* monthtext;
datetextual      = monthtext ([ .\t-])* day [,.stndrh\t ]+ year;
datenoyear       = monthtext ([ .\t-])* day ([,.stndrh\t ]+|[\000]);
datenoyearrev    = day ([ .\t-])* monthtext;
datenocolon      = year4 monthlz daylz;
soap             = year4 "-" monthlz "-" daylz "T" hour24lz ":" minutelz ":" secondlz frac tzcorrection?;
xmlrpc           = year4 monthlz daylz "T" hour24 ":" minutelz ":" secondlz;
xmlrpcnocolon    = year4 monthlz daylz 't' hour24 minutelz secondlz;
wddx             = year4 "-" month "-" day "T" hour24 ":" minute ":" second;
pgydotd          = year4 [.-]? dayofyear;
pgtextshort      = monthabbr "-" daylz "-" year;
pgtextreverse    = year "-" monthabbr "-" daylz;
mssqltime        = hour12 ":" minutelz ":" secondlz [:.] [0-9]+ meridian;
isoweekday       = year4 "-"? "W" weekofyear "-"? [0-7];
isoweek          = year4 "-"? "W" weekofyear;
exif             = year4 ":" monthlz ":" daylz " " hour24lz ":" minutelz ":" secondlz;
firstdayof       = 'first day of';
lastdayof        = 'last day of';
backof           = 'back of ' hour24 (space? meridian)?;
frontof          = 'front of ' hour24 (space? meridian)?;
clf              = day "/" monthabbr "/" year4 ":" hour24lz ":" minutelz ":" secondlz space tzcorrection;
timestamp        = "@" "-"? [0-9]+;
timestampms      = "@" "-"? [0-9]+ "." [0-9]{0,6};
dateshortwithtimeshort12  = datenoyear timeshort12;
dateshortwithtimelong12   = datenoyear timelong12;
dateshortwithtimeshort  = datenoyear timeshort24;
dateshortwithtimelong   = datenoyear timelong24;
dateshortwithtimelongtz = datenoyear iso8601normtz;
reltextnumber = 'first'|'second'|'third'|'fourth'|'fifth'|'sixth'|'seventh'|'eight'|'eighth'|'ninth'|'tenth'|'eleventh'|'twelfth';
reltexttext = 'next'|'last'|'previous'|'this';
reltextunit = 'ms' | 'µs' | (('msec'|'millisecond'|'µsec'|'microsecond'|'usec'|'sec'|'second'|'min'|'minute'|'hour'|'day'|'fortnight'|'forthnight'|'month'|'year') 's'?) | 'weeks' | daytext;
relnumber = ([+-]*[ \t]*[0-9]{1,13});
relative = relnumber space? (reltextunit | 'week' );
relativetext = (reltextnumber|reltexttext) space reltextunit;
relativetextweek = reltexttext space 'week';
weekdayof        = (reltextnumber|reltexttext) space (dayfulls|dayfull|dayabbr) space 'of';`
export const ABBR: Record<string, [number, number]> = {
  acdt: [1, 37800],
  acst: [0, 34200],
  addt: [1, -7200],
  adt: [1, -10800],
  aedt: [1, 39600],
  aest: [0, 36000],
  ahdt: [1, -32400],
  ahst: [0, -36000],
  akdt: [1, -28800],
  akst: [0, -32400],
  amt: [0, -13840],
  apt: [1, -10800],
  ast: [0, -14400],
  awdt: [1, 32400],
  awst: [0, 28800],
  awt: [1, -10800],
  bdst: [1, 7200],
  bdt: [1, -36000],
  bmt: [0, -14309],
  bst: [1, 3600],
  cast: [0, 34200],
  cat: [0, 7200],
  cddt: [1, -14400],
  cdt: [1, -18000],
  cemt: [1, 10800],
  cest: [1, 7200],
  cet: [0, 3600],
  cmt: [0, -15408],
  cpt: [1, -18000],
  cst: [0, -21600],
  cwt: [1, -18000],
  chst: [0, 36000],
  dmt: [0, -1521],
  eat: [0, 10800],
  eddt: [1, -10800],
  edt: [1, -14400],
  eest: [1, 10800],
  eet: [0, 7200],
  emt: [0, -26248],
  ept: [1, -14400],
  est: [0, -18000],
  ewt: [1, -14400],
  ffmt: [0, -14660],
  fmt: [0, -4056],
  gdt: [1, 39600],
  gmt: [0, 0],
  gst: [0, 36000],
  hdt: [1, -34200],
  hkst: [1, 32400],
  hkt: [0, 28800],
  hmt: [0, -19776],
  hpt: [1, -34200],
  hst: [0, -36000],
  hwt: [1, -34200],
  iddt: [1, 14400],
  idt: [1, 10800],
  imt: [0, 25025],
  ist: [0, 7200],
  jdt: [1, 36000],
  jmt: [0, 8440],
  jst: [0, 32400],
  kdt: [1, 36000],
  kmt: [0, 5736],
  kst: [0, 30600],
  lst: [1, 9394],
  mddt: [1, -18000],
  mdst: [1, 16279],
  mdt: [1, -21600],
  mest: [1, 7200],
  met: [0, 3600],
  mmt: [0, 9017],
  mpt: [1, -21600],
  msd: [1, 14400],
  msk: [0, 10800],
  mst: [0, -25200],
  mwt: [1, -21600],
  nddt: [1, -5400],
  ndt: [1, -9052],
  npt: [1, -9000],
  nst: [0, -12600],
  nwt: [1, -9000],
  nzdt: [1, 46800],
  nzmt: [0, 41400],
  nzst: [0, 43200],
  pddt: [1, -21600],
  pdt: [1, -25200],
  pkst: [1, 21600],
  pkt: [0, 18000],
  plmt: [0, 25590],
  pmt: [0, -13236],
  ppmt: [0, -17340],
  ppt: [1, -25200],
  pst: [0, -28800],
  pwt: [1, -25200],
  qmt: [0, -18840],
  rmt: [0, 5794],
  sast: [0, 7200],
  sdmt: [0, -16800],
  sjmt: [0, -20173],
  smt: [0, -13884],
  sst: [0, -39600],
  tbmt: [0, 10751],
  tmt: [0, 12344],
  uct: [0, 0],
  utc: [0, 0],
  wast: [1, 7200],
  wat: [0, 3600],
  wemt: [1, 7200],
  west: [1, 3600],
  wet: [0, 0],
  wib: [0, 25200],
  wita: [0, 28800],
  wit: [0, 32400],
  wmt: [0, 5040],
  yddt: [1, -25200],
  ydt: [1, -28800],
  ypt: [1, -28800],
  yst: [0, -32400],
  ywt: [1, -28800],
  a: [0, 3600],
  b: [0, 7200],
  c: [0, 10800],
  d: [0, 14400],
  e: [0, 18000],
  f: [0, 21600],
  g: [0, 25200],
  h: [0, 28800],
  i: [0, 32400],
  k: [0, 36000],
  l: [0, 39600],
  m: [0, 43200],
  n: [0, -3600],
  o: [0, -7200],
  p: [0, -10800],
  q: [0, -14400],
  r: [0, -18000],
  s: [0, -21600],
  t: [0, -25200],
  u: [0, -28800],
  v: [0, -32400],
  w: [0, -36000],
  x: [0, -39600],
  y: [0, -43200],
  z: [0, 0],
}
