-- الرجوعُ عن up.sql: تُنسى الأجهزةُ ويُعاد تفعيلُها بضغطةٍ لو عاد الجدول. لا تُمسّ محادثةٌ ولا رسالة.
begin;
set local lock_timeout = '3s';
drop table push_subscriptions;
commit;
