-- قاعدة ودور app2 — يشغّله المالك بـ`sudo -u postgres psql -f` بعد الموافقة. لا يمسّ قاعدة الإنتاج ولا أدوارها.
-- كلمة المرور لا تُكتب هنا: تُدخَل تفاعليًّا (\password) وتوضع في /etc/abaad-app2/*.env (0600).
CREATE ROLE abaad_app2 LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION CONNECTION LIMIT 6;
\password abaad_app2
CREATE DATABASE abaad_app2 OWNER abaad_app2 ENCODING 'UTF8';
REVOKE CONNECT ON DATABASE abaad_app2 FROM PUBLIC;
-- حدودٌ على الدور: لا استعلام يطول ولا جلسة تعلق فتزاحم الإنتاج
ALTER ROLE abaad_app2 SET statement_timeout = '15s';
ALTER ROLE abaad_app2 SET idle_in_transaction_session_timeout = '30s';
ALTER ROLE abaad_app2 SET work_mem = '4MB';

-- حصر الدور في قاعدته — سطران في pg_hba.conf **قبل** القواعد العامّة (تعديل إعداد يحتاج موافقة، ثمّ reload لا restart):
--   local   abaad_app2   abaad_app2                 scram-sha-256
--   host    abaad_app2   abaad_app2   127.0.0.1/32  scram-sha-256
--   local   all          abaad_app2                 reject
--   host    all          abaad_app2   all           reject
-- التحقّق بعدها:  psql -U abaad_app2 -d abaad -c 'select 1'   ⇒ يجب أن يُرفض.
