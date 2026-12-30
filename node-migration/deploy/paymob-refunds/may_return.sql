-- ما كُتب بعد up2.sql ولا يعرفه الإصدارُ السابق ولا Laravel: تسويةٌ فيها استرجاع، أو صافيها ليس موجبًا. فراغٌ: الرجوعُ آمن
select string_agg(n || ' ' || what, ', ') from (
  select count(*) n, 'payouts with a refund in them' what from paymob_settlement_items where paymob_refund_id is not null
  union all select count(*), 'payouts of zero or below' from paymob_settlements where net <= 0 and status <> 'cancelled'
  union all select count(*), 'bank lines matched with a payout' from bank_statement_lines where paymob_settlement_id is not null
) x where n > 0;
