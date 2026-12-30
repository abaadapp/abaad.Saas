-- الرجوع: لا قيدَ ولا طلبَ يعتمد على السجلّ. ويُعاد بناؤه بـ paymob:refunds-sync، إلّا أصلَ الردّ لرابطٍ دُفع مرّتين: يعود «غير مؤكّد»
begin;
set local lock_timeout = '3s';
drop table paymob_refunds;
commit;
