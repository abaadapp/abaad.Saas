-- The shape of the database, from pg_dump --schema-only (migrations of Laravel v6.785). No data. A change of shape: change this file in the same commit.


CREATE FUNCTION public.boutique_policy_line_is_carried_by_code_that_reads_collection() RETURNS trigger
    LANGUAGE plpgsql
    AS $$ BEGIN IF NEW.boutique_settlement_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM boutique_settlements s WHERE s.id = NEW.boutique_settlement_id AND s.reads_collection) THEN RETURN NULL; END IF; RETURN NEW; END $$;

CREATE FUNCTION public.boutique_policy_sheet_is_paid_by_code_that_read_its_holds() RETURNS trigger
    LANGUAGE plpgsql
    AS $$ BEGIN IF EXISTS (SELECT 1 FROM boutique_settlements s JOIN order_items oi ON oi.boutique_settlement_id = s.id WHERE s.expense_id = NEW.id AND oi.boutique_policy IS NOT NULL) AND NOT EXISTS (SELECT 1 FROM boutique_sheet_payments p WHERE p.expense_id = NEW.id) THEN RAISE EXCEPTION 'boutique_policy_sheet_unread: ورقة بوتيك فيها بنود بيعت بالسياسة لا تُسدَّد بكود لا يقرأ ما عُلّق منها' USING ERRCODE = 'check_violation'; END IF; RETURN NEW; END $$;

CREATE FUNCTION public.boutique_sheet_is_paid_by_code_that_read_its_holds() RETURNS trigger
    LANGUAGE plpgsql
    AS $$ BEGIN IF EXISTS (SELECT 1 FROM boutique_settlements s JOIN boutique_invoice_lines l ON l.boutique_settlement_id = s.id WHERE s.expense_id = NEW.id) AND NOT EXISTS (SELECT 1 FROM boutique_sheet_payments p WHERE p.expense_id = NEW.id) THEN RAISE EXCEPTION 'boutique_sheet_holds_unread: ورقة بوتيك فيها فواتير عملاء لا تُسدَّد بكود لا يقرأ ما عُلّق منها' USING ERRCODE = 'check_violation'; END IF; RETURN NEW; END $$;

CREATE FUNCTION public.boutique_sheet_pieces_are_paid_by_code_that_read_their_holds() RETURNS trigger
    LANGUAGE plpgsql
    AS $$ BEGIN IF NEW.components_read_at IS NULL AND EXISTS (SELECT 1 FROM boutique_component_dues d WHERE d.boutique_settlement_id = NEW.id AND d.waits) THEN RAISE EXCEPTION 'boutique_pieces_unread: قطع ورقة بوتيك فيها ما ينتظر التحصيل لا تُسدَّد بكود لا يقرأ ما عُلّق منها' USING ERRCODE = 'check_violation'; END IF; RETURN NEW; END $$;

CREATE TABLE public.accounts (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    parent_id bigint,
    code character varying(20) NOT NULL,
    name character varying(255) NOT NULL,
    name_en character varying(255),
    type character varying(20) NOT NULL,
    normal_side character varying(6) DEFAULT 'debit'::character varying NOT NULL,
    active boolean DEFAULT true NOT NULL,
    system_key character varying(40),
    notes text,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.accounts_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.accounts_id_seq OWNED BY public.accounts.id;

CREATE TABLE public.activity_logs (
    id bigint NOT NULL,
    business_id bigint,
    user_id bigint,
    user_name character varying(255),
    action character varying(255) NOT NULL,
    subject_type character varying(255),
    subject_id bigint,
    description character varying(255) NOT NULL,
    icon character varying(255) DEFAULT 'activity'::character varying NOT NULL,
    color character varying(255) DEFAULT 'primary'::character varying NOT NULL,
    ip character varying(45),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    impersonator_id bigint,
    impersonator_name character varying(255)
);

CREATE SEQUENCE public.activity_logs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.activity_logs_id_seq OWNED BY public.activity_logs.id;

CREATE TABLE public.addon_orders (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    subscription_addon_id bigint NOT NULL,
    business_addon_id bigint,
    kind character varying(10) DEFAULT 'new'::character varying NOT NULL,
    cycle character varying(10) NOT NULL,
    pricing character varying(10) NOT NULL,
    quantity integer DEFAULT 1 NOT NULL,
    unit_price numeric(10,3),
    amount numeric(10,3),
    status character varying(12) NOT NULL,
    invoice_id bigint,
    open_key character varying(80),
    requested_by bigint,
    requested_by_name character varying(255),
    note character varying(500),
    decided_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.addon_orders_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.addon_orders_id_seq OWNED BY public.addon_orders.id;

CREATE TABLE public.addons (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    price numeric(10,3) DEFAULT '0'::numeric NOT NULL,
    icon character varying(255) DEFAULT 'plus'::character varying NOT NULL,
    active boolean DEFAULT true NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    name_en character varying(255),
    inventory_product_id bigint,
    product_id bigint,
    inventory_quantity numeric(12,3),
    scope character varying(20),
    pos_enabled boolean DEFAULT true NOT NULL,
    web_enabled boolean DEFAULT false NOT NULL
);

CREATE SEQUENCE public.addons_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.addons_id_seq OWNED BY public.addons.id;

CREATE TABLE public.bank_accounts (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    bank_name character varying(255),
    account_name character varying(255),
    iban character varying(255),
    opening_balance numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    opening_date date,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    account_id bigint,
    label character varying(255),
    active boolean DEFAULT true NOT NULL,
    is_primary boolean DEFAULT false NOT NULL
);

CREATE SEQUENCE public.bank_accounts_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.bank_accounts_id_seq OWNED BY public.bank_accounts.id;

CREATE TABLE public.bank_statement_lines (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    date date NOT NULL,
    description character varying(255),
    reference character varying(255),
    amount numeric(14,3) NOT NULL,
    transaction_id bigint,
    match_status character varying(255) DEFAULT 'غير مطابق'::character varying NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    bank_account_id bigint
);

CREATE SEQUENCE public.bank_statement_lines_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.bank_statement_lines_id_seq OWNED BY public.bank_statement_lines.id;

CREATE TABLE public.bio_handles (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    handle character varying(40) NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.bio_handles_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.bio_handles_id_seq OWNED BY public.bio_handles.id;

CREATE TABLE public.bio_pages (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    handle character varying(40) NOT NULL,
    draft json NOT NULL,
    draft_revision integer DEFAULT 0 NOT NULL,
    published_version_id bigint,
    published_revision integer,
    paused boolean DEFAULT false NOT NULL,
    published_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.bio_pages_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.bio_pages_id_seq OWNED BY public.bio_pages.id;

CREATE TABLE public.bio_versions (
    id bigint NOT NULL,
    bio_page_id bigint NOT NULL,
    business_id bigint NOT NULL,
    number integer NOT NULL,
    payload json NOT NULL,
    created_by bigint,
    published_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.bio_versions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.bio_versions_id_seq OWNED BY public.bio_versions.id;

CREATE TABLE public.bio_visits (
    business_id bigint NOT NULL,
    day date NOT NULL,
    kind character varying(16) NOT NULL,
    key character varying(64) DEFAULT ''::character varying NOT NULL,
    count bigint DEFAULT 0 NOT NULL
);

CREATE TABLE public.boutique_classifications (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    boutique_id bigint NOT NULL,
    accrual_class character varying(16) NOT NULL,
    answers json,
    contract_reference character varying(190),
    effective_from date NOT NULL,
    reason text,
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.boutique_classifications_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.boutique_classifications_id_seq OWNED BY public.boutique_classifications.id;

CREATE TABLE public.boutique_component_dues (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    order_id bigint NOT NULL,
    order_item_id bigint,
    order_item_addon_id bigint,
    boutique_id bigint NOT NULL,
    boutique_name character varying(255),
    source character varying(16) NOT NULL,
    recipe_item_id bigint,
    addon_id bigint,
    product_id bigint NOT NULL,
    product_name character varying(255) NOT NULL,
    unit_price numeric(12,3) NOT NULL,
    unit_quantity numeric(12,3) NOT NULL,
    quantity numeric(12,3) NOT NULL,
    amount numeric(14,3) NOT NULL,
    reverses_id bigint,
    live_key character varying(80),
    reason character varying(255),
    user_id bigint,
    occurred_at timestamp(0) without time zone NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    boutique_settlement_id bigint,
    kind character varying(16) DEFAULT 'due'::character varying NOT NULL,
    period_at timestamp(0) without time zone,
    kept_reason character varying(255),
    kept_state character varying(16),
    waits boolean DEFAULT false NOT NULL
);

CREATE SEQUENCE public.boutique_component_dues_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.boutique_component_dues_id_seq OWNED BY public.boutique_component_dues.id;

CREATE TABLE public.boutique_credit_offsets (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    boutique_id bigint NOT NULL,
    credit_id bigint NOT NULL,
    boutique_settlement_id bigint NOT NULL,
    amount numeric(14,3) NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.boutique_credit_offsets_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.boutique_credit_offsets_id_seq OWNED BY public.boutique_credit_offsets.id;

CREATE TABLE public.boutique_invoice_lines (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    boutique_id bigint NOT NULL,
    boutique_name character varying(255) NOT NULL,
    customer_invoice_id bigint NOT NULL,
    customer_invoice_item_id bigint NOT NULL,
    piece_key character varying(60) DEFAULT ''::character varying NOT NULL,
    branch_id bigint,
    product_id bigint,
    name character varying(255) NOT NULL,
    quantity numeric(12,3) NOT NULL,
    unit_price numeric(14,3) NOT NULL,
    list_price numeric(14,3),
    gross numeric(14,3) NOT NULL,
    discount numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    tax_rate numeric(5,2) DEFAULT '0'::numeric NOT NULL,
    tax_inclusive boolean DEFAULT false NOT NULL,
    tax_amount numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    rule character varying(24) NOT NULL,
    base numeric(14,3) NOT NULL,
    rate numeric(5,2) NOT NULL,
    commission numeric(14,3) NOT NULL,
    net numeric(14,3) NOT NULL,
    issued_at timestamp(0) without time zone NOT NULL,
    accrued_on date,
    returned_quantity numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    returned_gross numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    returned_commission numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    returned_net numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    collected_at timestamp(0) without time zone,
    voided_at timestamp(0) without time zone,
    boutique_settlement_id bigint,
    settled_quantity numeric(12,3),
    settled_gross numeric(14,3),
    settled_commission numeric(14,3),
    settled_net numeric(14,3),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    kind character varying(8) DEFAULT 'line'::character varying NOT NULL,
    source character varying(16),
    recipe_item_id bigint,
    addon_id bigint,
    parent_name character varying(255),
    unit_quantity numeric(12,3),
    asked_quantity numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    lost_quantity numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    agreed_price numeric(14,3),
    price_agreement_id bigint,
    accrued_class character varying(16)
);

CREATE SEQUENCE public.boutique_invoice_lines_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.boutique_invoice_lines_id_seq OWNED BY public.boutique_invoice_lines.id;

CREATE TABLE public.boutique_invoice_returns (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    boutique_invoice_line_id bigint NOT NULL,
    customer_credit_note_id bigint,
    quantity numeric(12,3) NOT NULL,
    gross numeric(14,3) NOT NULL,
    commission numeric(14,3) NOT NULL,
    net numeric(14,3) NOT NULL,
    after_sheet boolean DEFAULT false NOT NULL,
    user_id bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.boutique_invoice_returns_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.boutique_invoice_returns_id_seq OWNED BY public.boutique_invoice_returns.id;

CREATE TABLE public.boutique_piece_checks (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    boutique_id bigint NOT NULL,
    order_id bigint NOT NULL,
    order_item_id bigint,
    order_edit_id bigint,
    branch_id bigint,
    product_id bigint,
    name character varying(255) NOT NULL,
    quantity integer NOT NULL,
    condition character varying(16) NOT NULL,
    condition_at timestamp(0) without time zone,
    split_from_id bigint,
    reason character varying(255),
    user_id bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.boutique_piece_checks_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.boutique_piece_checks_id_seq OWNED BY public.boutique_piece_checks.id;

CREATE TABLE public.boutique_price_agreement_endings (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    boutique_id bigint NOT NULL,
    boutique_price_agreement_id bigint NOT NULL,
    effective_on date NOT NULL,
    reference character varying(255) NOT NULL,
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.boutique_price_agreement_endings_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.boutique_price_agreement_endings_id_seq OWNED BY public.boutique_price_agreement_endings.id;

CREATE TABLE public.boutique_price_agreements (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    boutique_id bigint NOT NULL,
    product_id bigint NOT NULL,
    variant_id bigint,
    price numeric(14,3) NOT NULL,
    starts_on date NOT NULL,
    ends_on date,
    reference character varying(255) NOT NULL,
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.boutique_price_agreements_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.boutique_price_agreements_id_seq OWNED BY public.boutique_price_agreements.id;

CREATE TABLE public.boutique_return_nettings (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    boutique_id bigint NOT NULL,
    order_id bigint NOT NULL,
    order_item_id bigint NOT NULL,
    customer_credit_note_id bigint NOT NULL,
    quantity integer NOT NULL,
    gross numeric(12,3) NOT NULL,
    name character varying(255) NOT NULL,
    rate numeric(5,2) NOT NULL,
    unit_price numeric(12,3) NOT NULL,
    condition character varying(16) NOT NULL,
    status character varying(16) NOT NULL,
    boutique_settlement_id bigint,
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.boutique_return_nettings_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.boutique_return_nettings_id_seq OWNED BY public.boutique_return_nettings.id;

CREATE TABLE public.boutique_return_recoveries (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    boutique_id bigint NOT NULL,
    boutique_return_id bigint NOT NULL,
    kind character varying(16) NOT NULL,
    amount numeric(14,3) NOT NULL,
    boutique_settlement_id bigint,
    method character varying(32),
    reference character varying(120),
    user_id bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    transaction_id bigint
);

CREATE SEQUENCE public.boutique_return_recoveries_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.boutique_return_recoveries_id_seq OWNED BY public.boutique_return_recoveries.id;

CREATE TABLE public.boutique_returns (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    boutique_id bigint NOT NULL,
    boutique_settlement_id bigint NOT NULL,
    order_id bigint NOT NULL,
    order_item_id bigint,
    order_edit_id bigint,
    branch_id bigint,
    source character varying(16) NOT NULL,
    product_id bigint,
    name character varying(255) NOT NULL,
    variant_name character varying(255),
    rate numeric(5,2) NOT NULL,
    unit_price numeric(14,3) NOT NULL,
    quantity integer NOT NULL,
    gross numeric(14,3) NOT NULL,
    amount numeric(14,3) NOT NULL,
    sold_at timestamp(0) without time zone,
    returned_at timestamp(0) without time zone NOT NULL,
    condition character varying(16) NOT NULL,
    condition_at timestamp(0) without time zone,
    status character varying(16) NOT NULL,
    bearer character varying(16),
    basis character varying(16),
    terms_ref character varying(255),
    decision_note character varying(500),
    decided_by bigint,
    decided_at timestamp(0) without time zone,
    booked_at date,
    split_from_id bigint,
    reason character varying(255),
    user_id bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    rounding character varying(8),
    customer_credit_note_id bigint,
    origin_key character varying(120)
);

CREATE SEQUENCE public.boutique_returns_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.boutique_returns_id_seq OWNED BY public.boutique_returns.id;

CREATE TABLE public.boutique_settlements (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    boutique_id bigint NOT NULL,
    number character varying(40) NOT NULL,
    period character varying(7) NOT NULL,
    gross numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    commission numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    net numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    lines_count integer DEFAULT 0 NOT NULL,
    expense_id bigint,
    issued_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    covered_from timestamp(0) without time zone,
    covered_to timestamp(0) without time zone,
    kind character varying(16) DEFAULT 'settlement'::character varying NOT NULL,
    components_due numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    components_credit numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    components_net numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    components_paid_at timestamp(0) without time zone,
    components_method character varying(32),
    transaction_id bigint,
    accrued_at_sale numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    rounding character varying(8),
    vat numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    adjustment numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    reads_collection boolean DEFAULT false NOT NULL,
    components_read_at timestamp(0) without time zone
);

CREATE SEQUENCE public.boutique_settlements_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.boutique_settlements_id_seq OWNED BY public.boutique_settlements.id;

CREATE TABLE public.boutique_sheet_holds (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    boutique_id bigint NOT NULL,
    boutique_settlement_id bigint NOT NULL,
    boutique_invoice_line_id bigint,
    customer_invoice_id bigint,
    customer_payment_id bigint,
    amount numeric(14,3) NOT NULL,
    decided_base numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    why character varying(255) NOT NULL,
    paid_before boolean DEFAULT false NOT NULL,
    opened_at timestamp(0) without time zone NOT NULL,
    withheld_at timestamp(0) without time zone,
    withheld_amount numeric(14,3),
    reduced_base numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    paid_at timestamp(0) without time zone,
    paid_amount numeric(14,3),
    paid_method character varying(50),
    transaction_id bigint,
    closed_at timestamp(0) without time zone,
    closed_as character varying(20),
    closed_by bigint,
    note character varying(255),
    recollected_at timestamp(0) without time zone,
    live_key character varying(255),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    order_item_id bigint,
    boutique_component_due_id bigint
);

CREATE SEQUENCE public.boutique_sheet_holds_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.boutique_sheet_holds_id_seq OWNED BY public.boutique_sheet_holds.id;

CREATE TABLE public.boutique_sheet_payments (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    boutique_settlement_id bigint NOT NULL,
    expense_id bigint NOT NULL,
    amount numeric(14,3) NOT NULL,
    held numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.boutique_sheet_payments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.boutique_sheet_payments_id_seq OWNED BY public.boutique_sheet_payments.id;

CREATE TABLE public.boutiques (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    name_en character varying(255),
    phone character varying(32),
    contact_person character varying(255),
    commission_rate numeric(5,2) DEFAULT '0'::numeric NOT NULL,
    active boolean DEFAULT true NOT NULL,
    notes text,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    returns_terms character varying(16),
    returns_terms_ref character varying(255),
    bundle_commission_rate numeric(5,2),
    shop_bears_loss boolean DEFAULT false NOT NULL,
    presentation character varying(16),
    sold_in_name character varying(16),
    contract_ref character varying(190),
    accrual_q1 character varying(8),
    accrual_q2 character varying(8),
    accrual_q3 character varying(8),
    accrual_q4 character varying(8),
    accrual_q5 character varying(8),
    accrual_q6 character varying(8),
    accrual_q7 character varying(8),
    accrual_q8 character varying(8),
    tax_registration_no character varying(60),
    tax_registered_on date,
    accrual_signoff_ref character varying(190),
    accrual_class character varying(16) DEFAULT 'unclassified'::character varying NOT NULL
);

CREATE SEQUENCE public.boutiques_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.boutiques_id_seq OWNED BY public.boutiques.id;

CREATE TABLE public.branch_google_places (
    id bigint NOT NULL,
    branch_id bigint NOT NULL,
    place_id character varying(255) NOT NULL,
    place_name character varying(255) NOT NULL,
    maps_url character varying(500),
    rating numeric(2,1),
    review_count integer,
    synced_at timestamp(0) without time zone,
    linked_by bigint,
    linked_at timestamp(0) without time zone,
    unlinked_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    gbp_location character varying(255),
    gbp_linked_at timestamp(0) without time zone,
    gbp_account character varying(255),
    gbp_synced_at timestamp(0) without time zone,
    gbp_sync_error character varying(300)
);

CREATE SEQUENCE public.branch_google_places_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.branch_google_places_id_seq OWNED BY public.branch_google_places.id;

CREATE TABLE public.branch_operation_events (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    subject_type character varying(20) NOT NULL,
    subject_id bigint NOT NULL,
    action character varying(30) NOT NULL,
    from_status character varying(20),
    to_status character varying(20),
    user_id bigint,
    user_name character varying(255),
    note text,
    data json,
    created_at timestamp(0) without time zone
);

CREATE SEQUENCE public.branch_operation_events_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.branch_operation_events_id_seq OWNED BY public.branch_operation_events.id;

CREATE TABLE public.branch_stocks (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    branch_id bigint NOT NULL,
    product_id bigint NOT NULL,
    quantity integer DEFAULT 0 NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.branch_stocks_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.branch_stocks_id_seq OWNED BY public.branch_stocks.id;

CREATE TABLE public.branch_supply_request_lines (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    branch_supply_request_id bigint NOT NULL,
    product_id bigint,
    product_name character varying(255) NOT NULL,
    sku character varying(255),
    requested_qty integer NOT NULL,
    approved_qty integer,
    source_branch_id bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.branch_supply_request_lines_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.branch_supply_request_lines_id_seq OWNED BY public.branch_supply_request_lines.id;

CREATE TABLE public.branch_supply_requests (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    number character varying(30) NOT NULL,
    branch_id bigint,
    branch_name character varying(255) NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    notes text,
    requested_by bigint,
    requested_by_name character varying(255),
    decided_by bigint,
    decided_by_name character varying(255),
    decided_at timestamp(0) without time zone,
    decision_reason text,
    client_key character varying(64),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.branch_supply_requests_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.branch_supply_requests_id_seq OWNED BY public.branch_supply_requests.id;

CREATE TABLE public.branch_transfer_lines (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    branch_transfer_id bigint NOT NULL,
    product_id bigint,
    product_name character varying(255) NOT NULL,
    sku character varying(255),
    requested_qty integer NOT NULL,
    approved_qty integer,
    sent_qty integer,
    received_qty integer,
    lost_qty integer DEFAULT 0 NOT NULL,
    returned_qty integer DEFAULT 0 NOT NULL,
    late_qty integer DEFAULT 0 NOT NULL,
    unit_cost numeric(12,3),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.branch_transfer_lines_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.branch_transfer_lines_id_seq OWNED BY public.branch_transfer_lines.id;

CREATE TABLE public.branch_transfers (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    number character varying(30) NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    from_branch_id bigint,
    to_branch_id bigint,
    from_branch_name character varying(255) NOT NULL,
    to_branch_name character varying(255) NOT NULL,
    branch_supply_request_id bigint,
    notes text,
    responsible_user_id bigint,
    requested_by bigint,
    requested_by_name character varying(255),
    approved_by bigint,
    approved_by_name character varying(255),
    approved_at timestamp(0) without time zone,
    self_approved boolean DEFAULT false NOT NULL,
    prepared_by bigint,
    prepared_by_name character varying(255),
    prepared_at timestamp(0) without time zone,
    dispatched_by bigint,
    dispatched_by_name character varying(255),
    dispatched_at timestamp(0) without time zone,
    received_by bigint,
    received_by_name character varying(255),
    received_at timestamp(0) without time zone,
    closed_at timestamp(0) without time zone,
    decision_reason text,
    client_key character varying(64),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.branch_transfers_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.branch_transfers_id_seq OWNED BY public.branch_transfers.id;

CREATE TABLE public.branch_user (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    branch_id bigint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.branch_user_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.branch_user_id_seq OWNED BY public.branch_user.id;

CREATE TABLE public.branches (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    phone character varying(255),
    address character varying(255),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone
);

CREATE SEQUENCE public.branches_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.branches_id_seq OWNED BY public.branches.id;

CREATE TABLE public.business_addons (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    subscription_addon_id bigint NOT NULL,
    quantity integer DEFAULT 1 NOT NULL,
    source character varying(10) NOT NULL,
    cycle character varying(10),
    unit_price numeric(10,3) DEFAULT '0'::numeric NOT NULL,
    starts_at date NOT NULL,
    ends_at date,
    renews boolean DEFAULT true NOT NULL,
    cancelled_at timestamp(0) without time zone,
    reason character varying(255),
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.business_addons_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.business_addons_id_seq OWNED BY public.business_addons.id;

CREATE TABLE public.business_archives (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    status character varying(20) DEFAULT 'بانتظار'::character varying NOT NULL,
    storage_disk character varying(40),
    storage_path character varying(255),
    file_size bigint,
    checksum character varying(64),
    archive_version smallint DEFAULT '1'::smallint NOT NULL,
    generated_by bigint,
    started_at timestamp(0) without time zone,
    completed_at timestamp(0) without time zone,
    expires_at timestamp(0) without time zone,
    failure_reason character varying(500),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    archive_type character varying(10) DEFAULT 'monthly'::character varying NOT NULL,
    period_start date NOT NULL,
    period_end date NOT NULL
);

CREATE SEQUENCE public.business_archives_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.business_archives_id_seq OWNED BY public.business_archives.id;

CREATE TABLE public.business_purges (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    business_name character varying(150) NOT NULL,
    requested_by bigint,
    requested_by_name character varying(150),
    status character varying(10) DEFAULT 'pending'::character varying NOT NULL,
    stage character varying(12) DEFAULT 'queued'::character varying NOT NULL,
    rows_total integer,
    users_deleted integer,
    files_deleted integer,
    archive_path character varying(255),
    archive_sha256 character varying(64),
    archive_bytes bigint,
    offsite_disk character varying(40),
    offsite_path character varying(255),
    offsite_sha256 character varying(64),
    offsite_bytes bigint,
    verified_at timestamp(0) without time zone,
    failures json,
    error character varying(500),
    started_at timestamp(0) without time zone,
    finished_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.business_purges_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.business_purges_id_seq OWNED BY public.business_purges.id;

CREATE TABLE public.business_sectors (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    sector_id bigint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.business_sectors_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.business_sectors_id_seq OWNED BY public.business_sectors.id;

CREATE TABLE public.businesses (
    id bigint NOT NULL,
    name character varying(255) NOT NULL,
    type character varying(255) DEFAULT 'محل ورود'::character varying NOT NULL,
    owner_name character varying(255),
    phone character varying(255),
    email character varying(255),
    country character varying(255) DEFAULT 'عُمان'::character varying NOT NULL,
    city character varying(255),
    address character varying(255),
    plan_id bigint,
    logo character varying(255),
    status character varying(255) DEFAULT 'نشط'::character varying NOT NULL,
    branches_count integer DEFAULT 1 NOT NULL,
    starts_at date,
    ends_at date,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    is_demo boolean DEFAULT false NOT NULL,
    whatsapp_enabled boolean DEFAULT true NOT NULL,
    whatsapp_mode character varying(20) DEFAULT 'abaad_shared'::character varying NOT NULL,
    whatsapp_monthly_limit integer,
    whatsapp_own_allowed boolean DEFAULT true NOT NULL,
    site_slug character varying(63),
    identity_confirmed_at timestamp(0) without time zone,
    name_en character varying(255),
    tier character varying(20),
    storefront_theme character varying(40),
    boutiques_enabled boolean DEFAULT false NOT NULL,
    whatsapp_message_credits integer DEFAULT 0 NOT NULL,
    gift_orders_enabled boolean DEFAULT false NOT NULL,
    whatsapp_shared_allowed boolean DEFAULT true NOT NULL,
    order_notes_and_edits_enabled boolean DEFAULT false NOT NULL,
    whatsapp_conversations_enabled boolean DEFAULT false NOT NULL,
    registration_source character varying(32),
    thermal_delivery_note_enabled boolean DEFAULT false NOT NULL,
    customer_invoice_preparation_enabled boolean DEFAULT false NOT NULL,
    customer_invoice_preparation_enabled_at timestamp(0) without time zone,
    boutique_components_enabled boolean DEFAULT false NOT NULL,
    pricing_policy character varying(20) DEFAULT 'legacy'::character varying NOT NULL,
    whatsapp_inbox_enabled boolean DEFAULT false NOT NULL,
    sector_id bigint
);

CREATE SEQUENCE public.businesses_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.businesses_id_seq OWNED BY public.businesses.id;

CREATE TABLE public.cache (
    key character varying(255) NOT NULL,
    value text NOT NULL,
    expiration bigint NOT NULL
);

CREATE TABLE public.cache_locks (
    key character varying(255) NOT NULL,
    owner character varying(255) NOT NULL,
    expiration bigint NOT NULL
);

CREATE TABLE public.categories (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    icon character varying(255) DEFAULT 'tag'::character varying NOT NULL,
    color character varying(255) DEFAULT 'primary'::character varying NOT NULL,
    parent_id bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    name_en character varying(255),
    card_hidden boolean DEFAULT false NOT NULL,
    card_image character varying(2048),
    sort_order integer
);

CREATE SEQUENCE public.categories_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.categories_id_seq OWNED BY public.categories.id;

CREATE TABLE public.channel_automation_runs (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    automation_id bigint,
    channel character varying(20) NOT NULL,
    source_key character varying(191) NOT NULL,
    recipient character varying(64) NOT NULL,
    status character varying(12) NOT NULL,
    reason character varying(60),
    created_at timestamp(0) without time zone,
    message_id character varying(191)
);

CREATE SEQUENCE public.channel_automation_runs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.channel_automation_runs_id_seq OWNED BY public.channel_automation_runs.id;

CREATE TABLE public.channel_automations (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    channel character varying(20) DEFAULT 'whatsapp'::character varying NOT NULL,
    name character varying(80) NOT NULL,
    template character varying(40),
    trigger character varying(30) DEFAULT 'keyword'::character varying NOT NULL,
    match character varying(10) DEFAULT 'contains'::character varying NOT NULL,
    keywords json NOT NULL,
    excluded json,
    reply_ar text,
    reply_en text,
    buttons json,
    product_id bigint,
    status character varying(12) DEFAULT 'draft'::character varying NOT NULL,
    cooldown_minutes integer DEFAULT 60 NOT NULL,
    created_by bigint,
    published_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    posts json,
    public_replies json,
    attachment_path character varying(255),
    attachment_name character varying(120),
    attachment_mime character varying(60),
    accounts json
);

CREATE SEQUENCE public.channel_automations_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.channel_automations_id_seq OWNED BY public.channel_automations.id;

CREATE TABLE public.coupon_redemptions (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    coupon_id bigint NOT NULL,
    order_id bigint,
    store_payment_intent_id bigint,
    reserved_until timestamp(0) without time zone,
    customer_id bigint,
    customer_key character varying(40) NOT NULL,
    redeemed_at timestamp(0) without time zone NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.coupon_redemptions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.coupon_redemptions_id_seq OWNED BY public.coupon_redemptions.id;

CREATE TABLE public.coupons (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    code character varying(255) NOT NULL,
    type character varying(255) DEFAULT 'نسبة'::character varying NOT NULL,
    value numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    min_order numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    max_uses integer,
    used_count integer DEFAULT 0 NOT NULL,
    expires_at timestamp(0) without time zone,
    active boolean DEFAULT true NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    per_customer_limit integer,
    per_customer_since timestamp(0) without time zone
);

CREATE SEQUENCE public.coupons_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.coupons_id_seq OWNED BY public.coupons.id;

CREATE TABLE public.crm_ai_feedback (
    id bigint NOT NULL,
    lead_id bigint NOT NULL,
    user_id bigint,
    user_name character varying(100) NOT NULL,
    verdict character varying(8) NOT NULL,
    reason character varying(20),
    suggestion text NOT NULL,
    model character varying(60),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.crm_ai_feedback_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.crm_ai_feedback_id_seq OWNED BY public.crm_ai_feedback.id;

CREATE TABLE public.crm_attachments (
    id bigint NOT NULL,
    message_id bigint NOT NULL,
    disk character varying(20) DEFAULT 'local'::character varying NOT NULL,
    path character varying(255) NOT NULL,
    name character varying(240) NOT NULL,
    mime character varying(100) NOT NULL,
    size bigint DEFAULT '0'::bigint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.crm_attachments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.crm_attachments_id_seq OWNED BY public.crm_attachments.id;

CREATE TABLE public.crm_leads (
    id bigint NOT NULL,
    phone character varying(20) NOT NULL,
    phone_raw character varying(40),
    name character varying(150),
    business_name character varying(150),
    wilayat character varying(80),
    branches_count smallint,
    current_system character varying(120),
    source character varying(20) DEFAULT 'manual'::character varying NOT NULL,
    status character varying(12) DEFAULT 'active'::character varying NOT NULL,
    stage character varying(20) DEFAULT 'new'::character varying NOT NULL,
    assigned_to bigint,
    assigned_by bigint,
    assigned_at timestamp(0) without time zone,
    first_contact_at timestamp(0) without time zone,
    last_contact_at timestamp(0) without time zone,
    next_follow_up_at timestamp(0) without time zone,
    interested_plan_id bigint,
    expected_value numeric(12,3),
    lost_reason character varying(30),
    lost_note character varying(300),
    converted_business_id bigint,
    converted_at timestamp(0) without time zone,
    tags json,
    notes_summary character varying(300),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    whatsapp_window_at timestamp(0) without time zone
);

CREATE SEQUENCE public.crm_leads_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.crm_leads_id_seq OWNED BY public.crm_leads.id;

CREATE TABLE public.crm_messages (
    id bigint NOT NULL,
    lead_id bigint NOT NULL,
    direction character varying(4) NOT NULL,
    body text,
    external_message_id character varying(255),
    sender_id bigint,
    sender_name character varying(100),
    delivery character varying(12),
    delivery_error character varying(200),
    media_type character varying(20),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    ai_model character varying(60),
    ai_edited boolean
);

CREATE SEQUENCE public.crm_messages_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.crm_messages_id_seq OWNED BY public.crm_messages.id;

CREATE TABLE public.crm_notes (
    id bigint NOT NULL,
    lead_id bigint NOT NULL,
    user_id bigint,
    user_name character varying(100) NOT NULL,
    body text NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.crm_notes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.crm_notes_id_seq OWNED BY public.crm_notes.id;

CREATE TABLE public.crm_reads (
    id bigint NOT NULL,
    lead_id bigint NOT NULL,
    user_id bigint NOT NULL,
    last_read_message_id bigint DEFAULT '0'::bigint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.crm_reads_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.crm_reads_id_seq OWNED BY public.crm_reads.id;

CREATE TABLE public.crm_stage_events (
    id bigint NOT NULL,
    lead_id bigint NOT NULL,
    from_stage character varying(20),
    to_stage character varying(20) NOT NULL,
    user_id bigint,
    user_name character varying(100) NOT NULL,
    reason character varying(300),
    created_at timestamp(0) without time zone
);

CREATE SEQUENCE public.crm_stage_events_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.crm_stage_events_id_seq OWNED BY public.crm_stage_events.id;

CREATE TABLE public.crm_tasks (
    id bigint NOT NULL,
    lead_id bigint NOT NULL,
    title character varying(200) NOT NULL,
    assigned_to bigint,
    created_by bigint,
    due_at timestamp(0) without time zone NOT NULL,
    status character varying(12) DEFAULT 'open'::character varying NOT NULL,
    priority character varying(10) DEFAULT 'normal'::character varying NOT NULL,
    notes character varying(500),
    completed_at timestamp(0) without time zone,
    completed_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.crm_tasks_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.crm_tasks_id_seq OWNED BY public.crm_tasks.id;

CREATE TABLE public.crm_website_inquiry_reads (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    lead_id bigint NOT NULL,
    last_read_note_id bigint DEFAULT '0'::bigint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.crm_website_inquiry_reads_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.crm_website_inquiry_reads_id_seq OWNED BY public.crm_website_inquiry_reads.id;

CREATE TABLE public.currencies (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    code character varying(8) NOT NULL,
    name character varying(255) NOT NULL,
    symbol character varying(12),
    rate numeric(14,6) DEFAULT '1'::numeric NOT NULL,
    is_base boolean DEFAULT false NOT NULL,
    active boolean DEFAULT true NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.currencies_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.currencies_id_seq OWNED BY public.currencies.id;

CREATE TABLE public.custom_alerts (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    type character varying(20) NOT NULL,
    section character varying(40) NOT NULL,
    metric character varying(40),
    operator character varying(10),
    threshold numeric(12,3),
    message character varying(255) NOT NULL,
    color character varying(20) DEFAULT 'warning'::character varying NOT NULL,
    due_at timestamp(0) without time zone,
    active boolean DEFAULT true NOT NULL,
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.custom_alerts_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.custom_alerts_id_seq OWNED BY public.custom_alerts.id;

CREATE TABLE public.custom_order_field_options (
    id bigint NOT NULL,
    field_id bigint NOT NULL,
    label character varying(255) NOT NULL,
    label_en character varying(255),
    active boolean DEFAULT true NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.custom_order_field_options_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.custom_order_field_options_id_seq OWNED BY public.custom_order_field_options.id;

CREATE TABLE public.custom_order_fields (
    id bigint NOT NULL,
    template_id bigint NOT NULL,
    label character varying(255) NOT NULL,
    label_en character varying(255),
    type character varying(20) NOT NULL,
    required boolean DEFAULT false NOT NULL,
    internal boolean DEFAULT false NOT NULL,
    active boolean DEFAULT true NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.custom_order_fields_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.custom_order_fields_id_seq OWNED BY public.custom_order_fields.id;

CREATE TABLE public.custom_order_templates (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    name_en character varying(255),
    modes json NOT NULL,
    default_mode character varying(20),
    base_label character varying(255),
    base_label_en character varying(255),
    allow_components boolean DEFAULT true NOT NULL,
    allow_addons boolean DEFAULT true NOT NULL,
    components_restockable_default boolean DEFAULT false NOT NULL,
    active boolean DEFAULT true NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    deleted_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.custom_order_templates_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.custom_order_templates_id_seq OWNED BY public.custom_order_templates.id;

CREATE TABLE public.customer_addresses (
    id bigint NOT NULL,
    customer_id bigint NOT NULL,
    label character varying(255) NOT NULL,
    city character varying(255) NOT NULL,
    area character varying(255),
    street character varying(255),
    is_default boolean DEFAULT false NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.customer_addresses_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.customer_addresses_id_seq OWNED BY public.customer_addresses.id;

CREATE TABLE public.customer_credit_note_orders (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    customer_credit_note_id bigint NOT NULL,
    customer_invoice_id bigint NOT NULL,
    order_id bigint NOT NULL,
    mode character varying(10) NOT NULL,
    amount numeric(12,3) NOT NULL,
    tax_amount numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    reason character varying(200) NOT NULL,
    linked_by bigint,
    linked_by_name character varying(120),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.customer_credit_note_orders_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.customer_credit_note_orders_id_seq OWNED BY public.customer_credit_note_orders.id;

CREATE TABLE public.customer_credit_notes (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    customer_invoice_id bigint NOT NULL,
    number character varying(40) NOT NULL,
    amount numeric(12,3) NOT NULL,
    tax_amount numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    issued_at date NOT NULL,
    reason character varying(255),
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    source character varying(20) DEFAULT 'يدوي'::character varying NOT NULL,
    order_id bigint,
    basis character varying(20),
    items json,
    revision_id bigint,
    points_rule character varying(8),
    request_key character varying(64),
    request_fingerprint character(64)
);

CREATE SEQUENCE public.customer_credit_notes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.customer_credit_notes_id_seq OWNED BY public.customer_credit_notes.id;

CREATE TABLE public.customer_debit_notes (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    customer_invoice_id bigint NOT NULL,
    number character varying(40) NOT NULL,
    amount numeric(12,3) NOT NULL,
    tax_amount numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    issued_at date NOT NULL,
    basis character varying(20),
    reason character varying(255),
    items json,
    revision_id bigint,
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.customer_debit_notes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.customer_debit_notes_id_seq OWNED BY public.customer_debit_notes.id;

CREATE TABLE public.customer_invoice_attachments (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    customer_invoice_id bigint NOT NULL,
    path character varying(255) NOT NULL,
    name character varying(255) NOT NULL,
    mime character varying(100),
    size integer DEFAULT 0 NOT NULL,
    uploaded_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.customer_invoice_attachments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.customer_invoice_attachments_id_seq OWNED BY public.customer_invoice_attachments.id;

CREATE TABLE public.customer_invoice_items (
    id bigint NOT NULL,
    customer_invoice_id bigint NOT NULL,
    product_id bigint,
    order_item_id bigint,
    description character varying(255) NOT NULL,
    quantity numeric(12,3) DEFAULT '1'::numeric NOT NULL,
    unit_price numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    discount numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    tax_rate numeric(5,2) DEFAULT '0'::numeric NOT NULL,
    tax_amount numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    line_total numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    addon_id bigint,
    parent_item_id bigint,
    details json,
    loyalty_discount numeric(12,3) DEFAULT '0'::numeric NOT NULL
);

CREATE SEQUENCE public.customer_invoice_items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.customer_invoice_items_id_seq OWNED BY public.customer_invoice_items.id;

CREATE TABLE public.customer_invoice_orders (
    id bigint NOT NULL,
    customer_invoice_id bigint NOT NULL,
    order_id bigint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.customer_invoice_orders_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.customer_invoice_orders_id_seq OWNED BY public.customer_invoice_orders.id;

CREATE TABLE public.customer_invoice_preparations (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    customer_invoice_id bigint NOT NULL,
    branch_id bigint,
    fulfillment_type character varying(16) NOT NULL,
    scheduled_for timestamp(0) without time zone NOT NULL,
    recipient_name character varying(120),
    recipient_phone character varying(32),
    delivery_address character varying(500),
    delivery_notes text,
    internal_notes text,
    is_gift boolean DEFAULT false NOT NULL,
    occasion_type character varying(32),
    occasion_text character varying(40),
    card_message text,
    sender_name character varying(120),
    hide_sender boolean DEFAULT false NOT NULL,
    card_identity_confirmed_at timestamp(0) without time zone,
    status character varying(20),
    status_changed_at timestamp(0) without time zone,
    activated_at timestamp(0) without time zone,
    activation_source character varying(20),
    activation_payment_id bigint,
    activated_by bigint,
    activation_error character varying(500),
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.customer_invoice_preparations_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.customer_invoice_preparations_id_seq OWNED BY public.customer_invoice_preparations.id;

CREATE TABLE public.customer_invoice_revisions (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    customer_invoice_id bigint NOT NULL,
    revision integer NOT NULL,
    kind character varying(12) NOT NULL,
    basis character varying(20),
    reason character varying(255),
    before json NOT NULL,
    after json NOT NULL,
    changes json NOT NULL,
    total_before numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    total_after numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    tax_before numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    tax_after numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    paid_at_edit numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    credited_at_edit numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    edit_token character varying(64),
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.customer_invoice_revisions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.customer_invoice_revisions_id_seq OWNED BY public.customer_invoice_revisions.id;

CREATE TABLE public.customer_invoice_stock_exemptions (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    customer_invoice_id bigint NOT NULL,
    item_id bigint NOT NULL,
    item_quantity integer NOT NULL,
    product_id bigint NOT NULL,
    quantity integer NOT NULL,
    stock_count_line_id bigint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.customer_invoice_stock_exemptions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.customer_invoice_stock_exemptions_id_seq OWNED BY public.customer_invoice_stock_exemptions.id;

CREATE TABLE public.customer_invoices (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    customer_id bigint NOT NULL,
    branch_id bigint,
    number character varying(40),
    status character varying(20) DEFAULT 'مسودة'::character varying NOT NULL,
    issued_at date,
    due_at date,
    payment_terms_days smallint,
    currency character varying(8),
    subtotal numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    discount_total numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    tax_total numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    total numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    customer_name character varying(255),
    customer_tax_number character varying(50),
    customer_cr character varying(50),
    customer_address text,
    po_number character varying(60),
    contract_number character varying(60),
    external_reference character varying(60),
    department character varying(120),
    cost_center character varying(60),
    attention_to character varying(120),
    notes text,
    created_by bigint,
    issued_by_at timestamp(0) without time zone,
    cancelled_at timestamp(0) without time zone,
    cancelled_by bigint,
    cancellation_reason character varying(255),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    internal_notes text,
    document_snapshot json,
    form_token character varying(64),
    loyalty_points integer DEFAULT 0 NOT NULL,
    loyalty_discount numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    revision integer DEFAULT 0 NOT NULL,
    replaces_invoice_id bigint,
    stock_decision_note text,
    stock_decided_by bigint,
    stock_decided_at timestamp(0) without time zone,
    project_id bigint
);

CREATE SEQUENCE public.customer_invoices_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.customer_invoices_id_seq OWNED BY public.customer_invoices.id;

CREATE TABLE public.customer_payment_allocations (
    id bigint NOT NULL,
    customer_payment_id bigint NOT NULL,
    customer_invoice_id bigint NOT NULL,
    amount numeric(12,3) NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.customer_payment_allocations_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.customer_payment_allocations_id_seq OWNED BY public.customer_payment_allocations.id;

CREATE TABLE public.customer_payment_links (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    customer_id bigint NOT NULL,
    customer_invoice_id bigint,
    reference character varying(64) NOT NULL,
    provider_link_id character varying(64),
    provider_order_id character varying(64),
    provider_transaction_id character varying(64),
    short_url character varying(500),
    amount numeric(12,3) NOT NULL,
    currency character varying(8) NOT NULL,
    description character varying(255),
    status character varying(16) DEFAULT 'pending'::character varying NOT NULL,
    is_live boolean DEFAULT false NOT NULL,
    expires_at timestamp(0) without time zone,
    paid_at timestamp(0) without time zone,
    cancelled_at timestamp(0) without time zone,
    cancelled_by bigint,
    customer_payment_id bigint,
    created_by bigint,
    error character varying(500),
    meta json,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.customer_payment_links_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.customer_payment_links_id_seq OWNED BY public.customer_payment_links.id;

CREATE TABLE public.customer_payments (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    customer_id bigint NOT NULL,
    number character varying(40) NOT NULL,
    amount numeric(12,3) NOT NULL,
    method character varying(30) DEFAULT 'نقدي'::character varying NOT NULL,
    bank_account_id bigint,
    occurred_at date NOT NULL,
    external_reference character varying(80),
    notes text,
    created_by bigint,
    cancelled_at timestamp(0) without time zone,
    cancelled_by bigint,
    cancellation_reason character varying(255),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    cheque_status character varying(20),
    cheque_due_at date,
    cheque_settled_at timestamp(0) without time zone,
    cheque_note character varying(200),
    request_key character varying(64),
    request_fingerprint character(64),
    request_signature character(64)
);

CREATE SEQUENCE public.customer_payments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.customer_payments_id_seq OWNED BY public.customer_payments.id;

CREATE TABLE public.customer_portal_links (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    customer_id bigint NOT NULL,
    token_hash character(64) NOT NULL,
    nonce character(64) NOT NULL,
    phone_hash character(64) NOT NULL,
    created_by bigint,
    last_used_at timestamp(0) without time zone,
    revoked_at timestamp(0) without time zone,
    revoked_why character varying(30),
    revoked_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.customer_portal_links_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.customer_portal_links_id_seq OWNED BY public.customer_portal_links.id;

CREATE TABLE public.customer_portal_requests (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    phone_hash character(64) NOT NULL,
    token_hash character(64) NOT NULL,
    device character varying(40),
    tries smallint DEFAULT '0'::smallint NOT NULL,
    expires_at timestamp(0) without time zone NOT NULL,
    customer_id bigint,
    approved_by bigint,
    approved_how character varying(10),
    approved_at timestamp(0) without time zone,
    closed_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.customer_portal_requests_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.customer_portal_requests_id_seq OWNED BY public.customer_portal_requests.id;

CREATE TABLE public.customer_portal_sessions (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    customer_id bigint NOT NULL,
    link_id bigint NOT NULL,
    token_hash character(64) NOT NULL,
    last_seen_at timestamp(0) without time zone,
    expires_at timestamp(0) without time zone NOT NULL,
    revoked_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.customer_portal_sessions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.customer_portal_sessions_id_seq OWNED BY public.customer_portal_sessions.id;

CREATE TABLE public.customers (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    phone character varying(255),
    email character varying(255),
    address character varying(255),
    notes text,
    points integer DEFAULT 0 NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    branch_id bigint,
    tax_number character varying(50),
    name_en character varying(255),
    deleted_at timestamp(0) without time zone,
    customer_type character varying(20) DEFAULT 'فرد'::character varying NOT NULL,
    legal_name character varying(255),
    commercial_registration character varying(50),
    contact_person character varying(120),
    contact_email character varying(120),
    contact_phone character varying(40),
    billing_address text,
    department character varying(120),
    customer_reference character varying(60),
    allow_credit_sales boolean DEFAULT false NOT NULL,
    credit_limit numeric(12,3),
    payment_terms_days smallint,
    monthly_billing boolean DEFAULT false NOT NULL,
    language character varying(5),
    birth_day smallint,
    birth_month smallint,
    birth_year smallint,
    alert_type character varying(10),
    alert_reason text
);

CREATE SEQUENCE public.customers_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.customers_id_seq OWNED BY public.customers.id;

CREATE TABLE public.delivery_note_items (
    id bigint NOT NULL,
    delivery_note_id bigint NOT NULL,
    product_id bigint,
    name character varying(255) NOT NULL,
    quantity numeric(12,3) NOT NULL,
    unit character varying(20),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    customer_invoice_item_id bigint
);

CREATE SEQUENCE public.delivery_note_items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.delivery_note_items_id_seq OWNED BY public.delivery_note_items.id;

CREATE TABLE public.delivery_notes (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    branch_id bigint,
    customer_id bigint,
    order_id bigint,
    number character varying(30) NOT NULL,
    delivered_at date NOT NULL,
    recipient character varying(255),
    driver character varying(255),
    address text,
    status character varying(20) DEFAULT 'مسودة'::character varying NOT NULL,
    notes text,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    customer_invoice_id bigint,
    project_id bigint,
    created_by bigint
);

CREATE SEQUENCE public.delivery_notes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.delivery_notes_id_seq OWNED BY public.delivery_notes.id;

CREATE TABLE public.dismissed_notifications (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    notif_key character varying(255) NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.dismissed_notifications_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.dismissed_notifications_id_seq OWNED BY public.dismissed_notifications.id;

CREATE TABLE public.document_links (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    token character varying(32) NOT NULL,
    linkable_type character varying(255) NOT NULL,
    linkable_id bigint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.document_links_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.document_links_id_seq OWNED BY public.document_links.id;

CREATE TABLE public.employee_advances (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    user_id bigint NOT NULL,
    amount numeric(12,3) NOT NULL,
    granted_on date NOT NULL,
    note character varying(255),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.employee_advances_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.employee_advances_id_seq OWNED BY public.employee_advances.id;

CREATE TABLE public.eosb_settlements (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    user_id bigint NOT NULL,
    amount numeric(12,3) NOT NULL,
    released numeric(12,3) NOT NULL,
    shortfall numeric(12,3) NOT NULL,
    paid_on date NOT NULL,
    method character varying(16) NOT NULL,
    note character varying(255),
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.eosb_settlements_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.eosb_settlements_id_seq OWNED BY public.eosb_settlements.id;

CREATE TABLE public.expense_branch_allocations (
    id bigint NOT NULL,
    expense_id bigint NOT NULL,
    branch_id bigint NOT NULL,
    amount numeric(12,3) NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.expense_branch_allocations_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.expense_branch_allocations_id_seq OWNED BY public.expense_branch_allocations.id;

CREATE TABLE public.expense_prepaid_releases (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    expense_id bigint NOT NULL,
    month date NOT NULL,
    amount numeric(12,3) NOT NULL,
    journal_entry_id bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.expense_prepaid_releases_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.expense_prepaid_releases_id_seq OWNED BY public.expense_prepaid_releases.id;

CREATE TABLE public.expense_types (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    description character varying(255),
    account_key character varying(255)
);

CREATE SEQUENCE public.expense_types_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.expense_types_id_seq OWNED BY public.expense_types.id;

CREATE TABLE public.expenses (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    type character varying(255) NOT NULL,
    description character varying(255),
    amount numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    method character varying(255) DEFAULT 'نقدي'::character varying NOT NULL,
    employee_name character varying(255),
    spent_at date,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    reference character varying(255),
    due_date date,
    status character varying(255) DEFAULT 'مدفوع'::character varying NOT NULL,
    attachment character varying(255),
    attachment_name character varying(255),
    deleted_at timestamp(0) without time zone,
    transaction_id bigint,
    branch_id bigint,
    prepaid_months smallint,
    bank_account_id bigint,
    payroll_key character varying(80),
    payroll_user_id bigint,
    payroll_period date,
    payroll_run_id bigint,
    payroll_line_id bigint,
    payroll_basic numeric(14,3),
    payroll_allowances numeric(14,3),
    payroll_deductions numeric(14,3),
    payroll_paid numeric(14,3),
    request_key character varying(64),
    request_fingerprint character(64),
    overlap_ack text
);

CREATE SEQUENCE public.expenses_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.expenses_id_seq OWNED BY public.expenses.id;

CREATE TABLE public.failed_jobs (
    id bigint NOT NULL,
    uuid character varying(255) NOT NULL,
    connection character varying(255) NOT NULL,
    queue character varying(255) NOT NULL,
    payload text NOT NULL,
    exception text NOT NULL,
    failed_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE public.failed_jobs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.failed_jobs_id_seq OWNED BY public.failed_jobs.id;

CREATE TABLE public.financial_corrections (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    kind character varying(40) NOT NULL,
    customer_invoice_id bigint NOT NULL,
    status character varying(16) DEFAULT 'pending'::character varying NOT NULL,
    expected_revision integer NOT NULL,
    fingerprint character varying(64) NOT NULL,
    payload json NOT NULL,
    summary json NOT NULL,
    reason character varying(255) NOT NULL,
    edit_token character varying(64) NOT NULL,
    requested_by bigint,
    decided_by bigint,
    decided_at timestamp(0) without time zone,
    decision_note character varying(255),
    customer_invoice_revision_id bigint,
    replacement_invoice_id bigint,
    customer_credit_note_id bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.financial_corrections_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.financial_corrections_id_seq OWNED BY public.financial_corrections.id;

CREATE TABLE public.fixed_assets (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    branch_id bigint,
    name character varying(255) NOT NULL,
    code character varying(30),
    category character varying(255),
    purchased_at date NOT NULL,
    cost numeric(14,3) NOT NULL,
    salvage_value numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    life_months smallint NOT NULL,
    method character varying(20) DEFAULT 'قسط ثابت'::character varying NOT NULL,
    accumulated numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    depreciated_through date,
    status character varying(20) DEFAULT 'نشط'::character varying NOT NULL,
    disposed_at date,
    disposal_amount numeric(14,3),
    notes text,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.fixed_assets_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.fixed_assets_id_seq OWNED BY public.fixed_assets.id;

CREATE TABLE public.goods_receipt_note_items (
    id bigint NOT NULL,
    goods_receipt_note_id bigint NOT NULL,
    product_id bigint,
    name character varying(255) NOT NULL,
    quantity numeric(12,3) NOT NULL,
    cost numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    purchase_order_item_id bigint,
    units_per_purchase_unit numeric(12,3) DEFAULT '1'::numeric NOT NULL
);

CREATE SEQUENCE public.goods_receipt_note_items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.goods_receipt_note_items_id_seq OWNED BY public.goods_receipt_note_items.id;

CREATE TABLE public.goods_receipt_notes (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    branch_id bigint,
    supplier_id bigint,
    purchase_order_id bigint,
    number character varying(30) NOT NULL,
    received_at date NOT NULL,
    receiver character varying(255),
    notes text,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    status character varying(20) DEFAULT 'بانتظار الاعتماد'::character varying NOT NULL,
    submitted_by bigint,
    approved_at timestamp(0) without time zone,
    approved_by bigint,
    rejected_at timestamp(0) without time zone,
    rejected_by bigint,
    rejection_reason character varying(255),
    attachment character varying(255),
    attachment_name character varying(255),
    covered_by_journal_entry_id bigint,
    covered_value numeric(15,3) DEFAULT '0'::numeric NOT NULL,
    capitalised_tax numeric(15,3) DEFAULT '0'::numeric NOT NULL
);

CREATE SEQUENCE public.goods_receipt_notes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.goods_receipt_notes_id_seq OWNED BY public.goods_receipt_notes.id;

CREATE TABLE public.google_business_accounts (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    account_name character varying(255),
    account_email character varying(255),
    access_token text,
    refresh_token text,
    token_expires_at timestamp(0) without time zone,
    scopes character varying(500),
    linked_by bigint,
    linked_at timestamp(0) without time zone,
    revoked_at timestamp(0) without time zone,
    last_error character varying(300),
    synced_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    api_blocked_at timestamp(0) without time zone
);

CREATE SEQUENCE public.google_business_accounts_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.google_business_accounts_id_seq OWNED BY public.google_business_accounts.id;

CREATE TABLE public.google_business_reviews (
    id bigint NOT NULL,
    branch_id bigint NOT NULL,
    review_id character varying(255) NOT NULL,
    rating smallint NOT NULL,
    comment text,
    author character varying(191),
    author_photo character varying(500),
    reviewed_at timestamp(0) without time zone,
    updated_google_at timestamp(0) without time zone,
    reply text,
    replied_at timestamp(0) without time zone,
    first_seen_at timestamp(0) without time zone,
    gone_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.google_business_reviews_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.google_business_reviews_id_seq OWNED BY public.google_business_reviews.id;

CREATE TABLE public.import_batches (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    user_id bigint,
    type character varying(32) DEFAULT 'products'::character varying NOT NULL,
    file character varying(255) NOT NULL,
    added integer DEFAULT 0 NOT NULL,
    updated integer DEFAULT 0 NOT NULL,
    payload json NOT NULL,
    undone_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.import_batches_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.import_batches_id_seq OWNED BY public.import_batches.id;

CREATE TABLE public.instagram_connections (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    ig_user_id character varying(64) NOT NULL,
    ig_scoped_id character varying(64),
    username character varying(100) NOT NULL,
    name character varying(150),
    account_type character varying(30),
    profile_picture_url text,
    access_token text,
    token_expires_at timestamp(0) without time zone,
    permissions json,
    subscribed_fields json,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    last_error character varying(255),
    last_webhook_at timestamp(0) without time zone,
    connected_by bigint,
    connected_at timestamp(0) without time zone,
    refreshed_at timestamp(0) without time zone,
    revoked_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.instagram_connections_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.instagram_connections_id_seq OWNED BY public.instagram_connections.id;

CREATE TABLE public.instagram_data_deletions (
    id bigint NOT NULL,
    confirmation_code character varying(40) NOT NULL,
    meta_user_id character varying(64) NOT NULL,
    business_id bigint,
    status character varying(20) DEFAULT 'received'::character varying NOT NULL,
    completed_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.instagram_data_deletions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.instagram_data_deletions_id_seq OWNED BY public.instagram_data_deletions.id;

CREATE TABLE public.instagram_events (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    instagram_connection_id bigint,
    event_key character varying(191) NOT NULL,
    field character varying(40) NOT NULL,
    payload json NOT NULL,
    received_at timestamp(0) without time zone,
    processed_at timestamp(0) without time zone,
    counterpart character varying(64),
    attempts smallint DEFAULT '0'::smallint NOT NULL
);

CREATE SEQUENCE public.instagram_events_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.instagram_events_id_seq OWNED BY public.instagram_events.id;

CREATE TABLE public.inventory_movements (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    product_id bigint,
    product_name character varying(255) NOT NULL,
    sku character varying(255),
    type character varying(255) NOT NULL,
    quantity character varying(255) NOT NULL,
    employee_name character varying(255),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    branch_id bigint,
    note character varying(255),
    reference character varying(30),
    source_type character varying(40),
    source_id bigint,
    source_event character varying(40),
    unit_cost numeric(14,3)
);

CREATE SEQUENCE public.inventory_movements_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.inventory_movements_id_seq OWNED BY public.inventory_movements.id;

CREATE TABLE public.invoices (
    id bigint NOT NULL,
    number character varying(255) NOT NULL,
    business_id bigint NOT NULL,
    plan_id bigint,
    amount numeric(10,3) DEFAULT '0'::numeric NOT NULL,
    issued_at date,
    status character varying(255) DEFAULT 'مدفوعة'::character varying NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    kind character varying(20) DEFAULT 'اشتراك'::character varying NOT NULL,
    note character varying(160),
    signup_document_id bigint,
    paper json,
    agreement_document_id bigint,
    share_token_hash character varying(64),
    share_token_enc text,
    share_expires_at timestamp(0) without time zone,
    share_revoked_at timestamp(0) without time zone
);

CREATE SEQUENCE public.invoices_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.invoices_id_seq OWNED BY public.invoices.id;

CREATE TABLE public.job_batches (
    id character varying(255) NOT NULL,
    name character varying(255) NOT NULL,
    total_jobs integer NOT NULL,
    pending_jobs integer NOT NULL,
    failed_jobs integer NOT NULL,
    failed_job_ids text NOT NULL,
    options text,
    cancelled_at integer,
    created_at integer NOT NULL,
    finished_at integer
);

CREATE TABLE public.job_titles (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    role character varying(255) NOT NULL,
    description character varying(255),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.job_titles_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.job_titles_id_seq OWNED BY public.job_titles.id;

CREATE TABLE public.jobs (
    id bigint NOT NULL,
    queue character varying(255) NOT NULL,
    payload text NOT NULL,
    attempts smallint NOT NULL,
    reserved_at integer,
    available_at integer NOT NULL,
    created_at integer NOT NULL
);

CREATE SEQUENCE public.jobs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.jobs_id_seq OWNED BY public.jobs.id;

CREATE TABLE public.journal_entries (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    branch_id bigint,
    number character varying(30) NOT NULL,
    entry_date date NOT NULL,
    description character varying(255) NOT NULL,
    source character varying(30) DEFAULT 'يدوي'::character varying NOT NULL,
    sourceable_type character varying(255),
    sourceable_id bigint,
    posted boolean DEFAULT false NOT NULL,
    posted_at timestamp(0) without time zone,
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    reverses_id bigint,
    reversed_at timestamp(0) without time zone,
    request_key character varying(64),
    request_fingerprint character(64)
);

CREATE SEQUENCE public.journal_entries_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.journal_entries_id_seq OWNED BY public.journal_entries.id;

CREATE TABLE public.journal_lines (
    id bigint NOT NULL,
    journal_entry_id bigint NOT NULL,
    account_id bigint NOT NULL,
    debit numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    credit numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    memo character varying(255),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.journal_lines_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.journal_lines_id_seq OWNED BY public.journal_lines.id;

CREATE TABLE public.migrations (
    id integer NOT NULL,
    migration character varying(255) NOT NULL,
    batch integer NOT NULL
);

CREATE SEQUENCE public.migrations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.migrations_id_seq OWNED BY public.migrations.id;

CREATE TABLE public.notification_states (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    user_id bigint NOT NULL,
    notif_key character varying(191) NOT NULL,
    cycle integer DEFAULT 1 NOT NULL,
    label character varying(191) NOT NULL,
    url character varying(500),
    seen_at timestamp(0) without time zone,
    snooze_until timestamp(0) without time zone,
    done_at timestamp(0) without time zone,
    resolved_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.notification_states_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.notification_states_id_seq OWNED BY public.notification_states.id;

CREATE TABLE public.order_edits (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    order_id bigint NOT NULL,
    order_item_id bigint,
    subject character varying(255) NOT NULL,
    qty_before integer,
    qty_after integer,
    order_total_before numeric(12,3) NOT NULL,
    order_total_after numeric(12,3) NOT NULL,
    reason character varying(255) NOT NULL,
    user_id bigint,
    employee_name character varying(255),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    kind character varying(255) DEFAULT 'بند'::character varying NOT NULL,
    value_before character varying(255),
    value_after character varying(255),
    boutique_id bigint,
    boutique_item_id bigint,
    boutique_share numeric(14,3)
);

CREATE SEQUENCE public.order_edits_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.order_edits_id_seq OWNED BY public.order_edits.id;

CREATE TABLE public.order_item_addons (
    id bigint NOT NULL,
    order_item_id bigint NOT NULL,
    addon_id bigint,
    name character varying(255) NOT NULL,
    name_en character varying(255),
    unit_price numeric(12,3) NOT NULL,
    quantity integer DEFAULT 1 NOT NULL,
    total numeric(12,3) NOT NULL,
    cost numeric(12,3),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    inventory_product_id bigint,
    inventory_quantity numeric(12,3)
);

CREATE SEQUENCE public.order_item_addons_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.order_item_addons_id_seq OWNED BY public.order_item_addons.id;

CREATE TABLE public.order_item_components (
    id bigint NOT NULL,
    order_item_id bigint NOT NULL,
    product_id bigint,
    name character varying(255) NOT NULL,
    sku character varying(255),
    kind character varying(255),
    quantity numeric(12,3) NOT NULL,
    unit_cost numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    total_cost numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    restockable boolean DEFAULT false NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.order_item_components_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.order_item_components_id_seq OWNED BY public.order_item_components.id;

CREATE TABLE public.order_items (
    id bigint NOT NULL,
    order_id bigint NOT NULL,
    product_id bigint,
    name character varying(255) NOT NULL,
    price numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    quantity integer DEFAULT 1 NOT NULL,
    note text,
    total numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    cost numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    variant_id bigint,
    variant_name character varying(255),
    variant_sku character varying(255),
    addons_total numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    custom_details json,
    season_id bigint,
    season_name character varying(120),
    boutique_id bigint,
    boutique_name character varying(255),
    boutique_rate numeric(5,2),
    boutique_settlement_id bigint,
    standalone_addon_id bigint,
    boutique_vat_rate numeric(5,2),
    boutique_agreed_price numeric(14,3),
    boutique_policy character varying(16),
    boutique_price_agreement_id bigint,
    boutique_accrued numeric(14,3),
    boutique_accrual_entry_id bigint,
    boutique_accrual_class character varying(16)
);

CREATE SEQUENCE public.order_items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.order_items_id_seq OWNED BY public.order_items.id;

CREATE TABLE public.order_line_removal_links (
    id bigint NOT NULL,
    order_line_removal_id bigint NOT NULL,
    table_name character varying(64) NOT NULL,
    column_name character varying(64) NOT NULL,
    row_id bigint NOT NULL
);

CREATE SEQUENCE public.order_line_removal_links_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.order_line_removal_links_id_seq OWNED BY public.order_line_removal_links.id;

CREATE TABLE public.order_line_removals (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    order_id bigint NOT NULL,
    order_edit_id bigint,
    kind character varying(16) NOT NULL,
    removed_table character varying(40) NOT NULL,
    removed_id bigint NOT NULL,
    snapshot text NOT NULL,
    reason character varying(255),
    user_id bigint,
    employee_name character varying(255),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.order_line_removals_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.order_line_removals_id_seq OWNED BY public.order_line_removals.id;

CREATE TABLE public.order_prep_checks (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    order_id bigint NOT NULL,
    key character varying(64) NOT NULL,
    user_id bigint,
    user_name character varying(255),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.order_prep_checks_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.order_prep_checks_id_seq OWNED BY public.order_prep_checks.id;

CREATE TABLE public.orders (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    number character varying(255) NOT NULL,
    customer_id bigint,
    user_id bigint,
    customer_name character varying(255),
    employee_name character varying(255),
    branch character varying(255) DEFAULT 'الفرع الرئيسي'::character varying NOT NULL,
    status character varying(255) DEFAULT 'جديد'::character varying NOT NULL,
    payment_method character varying(255) DEFAULT 'نقدي'::character varying NOT NULL,
    payment_status character varying(255) DEFAULT 'مدفوع'::character varying NOT NULL,
    subtotal numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    discount numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    tax numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    delivery_fee numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    total numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    notes text,
    is_held boolean DEFAULT false NOT NULL,
    ordered_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    branch_id bigint,
    coupon_code character varying(40),
    client_uuid character varying(64),
    points_earned integer DEFAULT 0 NOT NULL,
    redeemed_points integer DEFAULT 0 NOT NULL,
    customer_name_en character varying(255),
    shift_id bigint,
    pos_device_id bigint,
    coupon_discount numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    recipient_name character varying(120),
    recipient_phone character varying(32),
    fulfillment_type character varying(16),
    scheduled_for timestamp(0) without time zone,
    occasion_type character varying(32),
    card_message text,
    sender_name character varying(120),
    hide_sender boolean DEFAULT false NOT NULL,
    delivery_address character varying(500),
    delivery_notes text,
    internal_notes text,
    review_request_sent_at timestamp(0) without time zone,
    document_snapshot json,
    status_notice_at timestamp(0) without time zone,
    status_notice_event character varying(40),
    review_token character varying(24),
    bank_account_id bigint,
    channel character varying(20),
    card_align character varying(8),
    card_file character varying(255),
    card_file_name character varying(160),
    is_gift boolean DEFAULT false NOT NULL,
    recipient_location_mode character varying(20),
    occasion_text character varying(40),
    balance_due numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    paid_after_sale numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    delivery_slot character varying(40),
    scheduled_until timestamp(0) without time zone,
    terms_version_id bigint,
    terms_accepted_at timestamp(0) without time zone,
    terms_lang character varying(2),
    terms_hash character varying(64),
    confirmed_at timestamp(0) without time zone,
    confirmed_by bigint,
    confirmed_by_name character varying(120),
    loyalty_review json,
    vat_rounding character varying(8),
    loyalty_basis json,
    sent_by_user_id bigint,
    till_ticket_id bigint,
    attribution character varying(16),
    left_shop_at timestamp(0) without time zone
);

CREATE SEQUENCE public.orders_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.orders_id_seq OWNED BY public.orders.id;

CREATE TABLE public.password_recovery_challenges (
    id bigint NOT NULL,
    token character varying(64) NOT NULL,
    user_id bigint NOT NULL,
    business_id bigint,
    state character varying(32) DEFAULT 'otp_sent'::character varying NOT NULL,
    verified_email_at timestamp(0) without time zone,
    authorized_at timestamp(0) without time zone,
    used_at timestamp(0) without time zone,
    expires_at timestamp(0) without time zone NOT NULL,
    ip_address character varying(45),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.password_recovery_challenges_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.password_recovery_challenges_id_seq OWNED BY public.password_recovery_challenges.id;

CREATE TABLE public.password_recovery_otps (
    id bigint NOT NULL,
    challenge_id bigint NOT NULL,
    purpose character varying(40) NOT NULL,
    target_email character varying(255) NOT NULL,
    otp_hash character varying(255) NOT NULL,
    attempts smallint DEFAULT '0'::smallint NOT NULL,
    max_attempts smallint DEFAULT '5'::smallint NOT NULL,
    expires_at timestamp(0) without time zone NOT NULL,
    verified_at timestamp(0) without time zone,
    used_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.password_recovery_otps_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.password_recovery_otps_id_seq OWNED BY public.password_recovery_otps.id;

CREATE TABLE public.password_reset_tokens (
    email character varying(255) NOT NULL,
    token character varying(255) NOT NULL,
    created_at timestamp(0) without time zone
);

CREATE TABLE public.payment_gateways (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    provider character varying(32) DEFAULT 'paymob'::character varying NOT NULL,
    public_key character varying(255),
    secret_key text,
    hmac_secret text,
    card_integration_id character varying(32),
    active boolean DEFAULT false NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    apple_pay_integration_id character varying(32),
    omannet_integration_id character varying(32),
    api_key text,
    mode character varying(8)
);

CREATE SEQUENCE public.payment_gateways_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.payment_gateways_id_seq OWNED BY public.payment_gateways.id;

CREATE TABLE public.paymob_settlement_items (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    paymob_settlement_id bigint NOT NULL,
    store_payment_intent_id bigint,
    customer_payment_link_id bigint,
    source character varying(40) NOT NULL,
    amount numeric(12,3) NOT NULL,
    booked character varying(16) NOT NULL,
    account_id bigint,
    reason character varying(255),
    decided_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.paymob_settlement_items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.paymob_settlement_items_id_seq OWNED BY public.paymob_settlement_items.id;

CREATE TABLE public.paymob_settlements (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    bank_account_id bigint,
    gross numeric(12,3) NOT NULL,
    fee numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    net numeric(12,3) NOT NULL,
    settled_on date NOT NULL,
    reference character varying(80),
    notes character varying(500),
    journal_entry_id bigint,
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    status character varying(16) DEFAULT 'legacy'::character varying NOT NULL,
    hold_reason character varying(500)
);

CREATE SEQUENCE public.paymob_settlements_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.paymob_settlements_id_seq OWNED BY public.paymob_settlements.id;

CREATE TABLE public.payroll_deductions (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    payroll_line_id bigint NOT NULL,
    type character varying(24) NOT NULL,
    amount numeric(12,3) NOT NULL,
    reason character varying(255),
    employee_advance_id bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    penalty_notice_on date,
    penalty_hearing_on date,
    penalty_days numeric(4,2)
);

CREATE SEQUENCE public.payroll_deductions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.payroll_deductions_id_seq OWNED BY public.payroll_deductions.id;

CREATE TABLE public.payroll_lines (
    id bigint NOT NULL,
    payroll_run_id bigint NOT NULL,
    user_id bigint NOT NULL,
    employee_name character varying(255) NOT NULL,
    basic numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    allowances numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    overtime numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    deductions numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    net numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    payment_method character varying(30),
    paid boolean DEFAULT false NOT NULL,
    paid_at timestamp(0) without time zone,
    notes character varying(255),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    paid_amount numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    eosb_accrued numeric(12,3),
    sp_employer numeric(12,3),
    sp_employee numeric(12,3),
    penalty_held numeric(12,3)
);

CREATE SEQUENCE public.payroll_lines_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.payroll_lines_id_seq OWNED BY public.payroll_lines.id;

CREATE TABLE public.payroll_payments (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    payroll_run_id bigint NOT NULL,
    payroll_line_id bigint NOT NULL,
    amount numeric(14,3) NOT NULL,
    paid_on date NOT NULL,
    method character varying(30) NOT NULL,
    journal_entry_id bigint,
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    bank_account_id bigint
);

CREATE SEQUENCE public.payroll_payments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.payroll_payments_id_seq OWNED BY public.payroll_payments.id;

CREATE TABLE public.payroll_runs (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    number character varying(30) NOT NULL,
    period date NOT NULL,
    status character varying(20) DEFAULT 'مسودة'::character varying NOT NULL,
    gross numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    deductions numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    net numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    approved_at timestamp(0) without time zone,
    paid_at timestamp(0) without time zone,
    created_by bigint,
    notes text,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.payroll_runs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.payroll_runs_id_seq OWNED BY public.payroll_runs.id;

CREATE TABLE public.plan_policy_prices (
    id bigint NOT NULL,
    plan_id bigint NOT NULL,
    policy character varying(20) NOT NULL,
    monthly_price numeric(10,3) NOT NULL,
    yearly_price numeric(10,3) NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    semiannual_price numeric(10,3)
);

CREATE SEQUENCE public.plan_policy_prices_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.plan_policy_prices_id_seq OWNED BY public.plan_policy_prices.id;

CREATE TABLE public.plan_price_locks (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    plan_id bigint NOT NULL,
    monthly_price numeric(10,3) NOT NULL,
    semiannual_price numeric(10,3),
    yearly_price numeric(10,3) NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.plan_price_locks_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.plan_price_locks_id_seq OWNED BY public.plan_price_locks.id;

CREATE TABLE public.plans (
    id bigint NOT NULL,
    name character varying(255) NOT NULL,
    monthly_price numeric(10,3) DEFAULT '0'::numeric NOT NULL,
    yearly_price numeric(10,3) DEFAULT '0'::numeric NOT NULL,
    max_branches integer DEFAULT 1,
    max_employees integer DEFAULT 3,
    max_products integer DEFAULT 100,
    features json,
    color character varying(255) DEFAULT 'primary'::character varying NOT NULL,
    is_popular boolean DEFAULT false NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    capabilities json,
    code character varying(32),
    sector_id bigint,
    name_en character varying(100),
    semiannual_price numeric(10,3),
    for_new_subscriptions boolean DEFAULT true NOT NULL,
    for_combined boolean DEFAULT false NOT NULL
);

CREATE SEQUENCE public.plans_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.plans_id_seq OWNED BY public.plans.id;

CREATE TABLE public.platform_attachments (
    id bigint NOT NULL,
    business_id bigint,
    signup_request_id bigint,
    name character varying(190) NOT NULL,
    path character varying(255) NOT NULL,
    mime character varying(100),
    size bigint DEFAULT '0'::bigint NOT NULL,
    note character varying(255),
    uploaded_by bigint,
    uploaded_by_name character varying(150),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    kind character varying(24),
    ref character varying(100),
    sha256 character varying(64)
);

CREATE SEQUENCE public.platform_attachments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.platform_attachments_id_seq OWNED BY public.platform_attachments.id;

CREATE TABLE public.platform_document_template_versions (
    id bigint NOT NULL,
    template_id bigint NOT NULL,
    version integer NOT NULL,
    content json NOT NULL,
    content_hash character varying(64) NOT NULL,
    saved_by bigint,
    saved_by_name character varying(120),
    published_at timestamp(0) without time zone,
    published_by bigint,
    published_by_name character varying(120),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.platform_document_template_versions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.platform_document_template_versions_id_seq OWNED BY public.platform_document_template_versions.id;

CREATE TABLE public.platform_document_templates (
    id bigint NOT NULL,
    name character varying(255) NOT NULL,
    service character varying(255),
    title character varying(255) NOT NULL,
    title_en character varying(255),
    terms json NOT NULL,
    includes_plan boolean DEFAULT false NOT NULL,
    includes_amount boolean DEFAULT false NOT NULL,
    active boolean DEFAULT true NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    form json,
    default_amount numeric(12,3),
    default_amount_label character varying(190),
    amount_rule character varying(10),
    version integer DEFAULT 1 NOT NULL,
    approved_hash character varying(64),
    approval_basis character varying(10),
    approved_at timestamp(0) without time zone,
    approved_by bigint,
    approved_by_name character varying(120),
    seed_key character varying(64),
    service_code character varying(40),
    section_sort integer,
    terms_en json,
    legal_status character varying(16),
    legal_approved_by bigint,
    legal_approved_by_name character varying(120),
    legal_approved_at timestamp(0) without time zone,
    legal_approved_version integer,
    legal_approved_hash character varying(64)
);

CREATE SEQUENCE public.platform_document_templates_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.platform_document_templates_id_seq OWNED BY public.platform_document_templates.id;

CREATE TABLE public.platform_documents (
    id bigint NOT NULL,
    number character varying(32) NOT NULL,
    template_id bigint,
    client_business_id bigint,
    renews_document_id bigint,
    service character varying(255),
    title character varying(255) NOT NULL,
    title_en character varying(255),
    terms json NOT NULL,
    plan json,
    term_starts_on date,
    term_ends_on date,
    amount numeric(12,3),
    amount_label character varying(255),
    provider json,
    client json NOT NULL,
    client_label character varying(255),
    client_phone character varying(20),
    shared_via character varying(16),
    shared_at timestamp(0) without time zone,
    token character varying(32) NOT NULL,
    status character varying(16) DEFAULT 'sent'::character varying NOT NULL,
    expires_at timestamp(0) without time zone,
    viewed_at timestamp(0) without time zone,
    signed_at timestamp(0) without time zone,
    signer_ip character varying(45),
    signer_agent character varying(512),
    signature_path character varying(255),
    consent_text text,
    agreed_at timestamp(0) without time zone,
    content_hash character varying(64),
    pdf_path character varying(255),
    pdf_hash character varying(64),
    copy_key_hash character varying(64),
    cancelled_at timestamp(0) without time zone,
    cancel_reason character varying(255),
    created_by bigint,
    created_by_name character varying(255),
    notes text,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    form json,
    team json,
    answers json,
    template_version integer,
    signup_request_id bigint,
    signup_document_id bigint,
    kind character varying(16),
    parent_document_id bigint,
    signer_role character varying(120),
    language character varying(2),
    terms_versions json,
    source_hash character varying(64),
    composed json,
    consent_version character varying(16),
    order_ids json,
    token_hash character varying(64),
    invoice_id bigint
);

CREATE SEQUENCE public.platform_documents_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.platform_documents_id_seq OWNED BY public.platform_documents.id;

CREATE TABLE public.platform_invoice_sends (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    invoice_id bigint NOT NULL,
    kind character varying(16) NOT NULL,
    language character varying(2) DEFAULT 'ar'::character varying NOT NULL,
    phone character varying(32) DEFAULT ''::character varying NOT NULL,
    status character varying(16) DEFAULT 'queued'::character varying NOT NULL,
    error character varying(255),
    provider_message_id character varying(191),
    attempts integer DEFAULT 0 NOT NULL,
    requested_by bigint,
    requested_by_name character varying(150),
    sent_at timestamp(0) without time zone,
    delivered_at timestamp(0) without time zone,
    read_at timestamp(0) without time zone,
    failed_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.platform_invoice_sends_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.platform_invoice_sends_id_seq OWNED BY public.platform_invoice_sends.id;

CREATE TABLE public.point_transactions (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    customer_id bigint NOT NULL,
    order_id bigint,
    type character varying(16) NOT NULL,
    points integer NOT NULL,
    balance_after integer NOT NULL,
    note character varying(255),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    customer_invoice_id bigint,
    customer_payment_id bigint,
    source_key character varying(64),
    shortfall integer
);

CREATE SEQUENCE public.point_transactions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.point_transactions_id_seq OWNED BY public.point_transactions.id;

CREATE TABLE public.pos_devices (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    branch_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    token_hash character varying(64) NOT NULL,
    status character varying(255) DEFAULT 'نشط'::character varying NOT NULL,
    last_seen_at timestamp(0) without time zone,
    activated_by bigint,
    activated_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    bank_account_id bigint
);

CREATE SEQUENCE public.pos_devices_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.pos_devices_id_seq OWNED BY public.pos_devices.id;

CREATE TABLE public.pos_peripherals (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    pos_device_id bigint NOT NULL,
    name character varying(60) NOT NULL,
    type character varying(30) NOT NULL,
    connection character varying(20) DEFAULT 'usb'::character varying NOT NULL,
    model character varying(60),
    address character varying(100),
    port integer,
    paper_width smallint,
    auto_print boolean DEFAULT false NOT NULL,
    notes text,
    active boolean DEFAULT true NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    auto_print_website_confirm boolean DEFAULT false NOT NULL,
    auto_print_customer_invoices boolean DEFAULT false NOT NULL,
    is_receipt_printer boolean DEFAULT false NOT NULL
);

CREATE SEQUENCE public.pos_peripherals_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.pos_peripherals_id_seq OWNED BY public.pos_peripherals.id;

CREATE TABLE public.pos_till_tickets (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    user_id bigint NOT NULL,
    cashier_id bigint NOT NULL,
    branch_id bigint,
    pos_device_id bigint,
    session_hash character varying(64),
    nonce character varying(40) NOT NULL,
    issued_at timestamp(0) without time zone NOT NULL,
    expires_at timestamp(0) without time zone NOT NULL,
    revoked_at timestamp(0) without time zone,
    revoked_reason character varying(40),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.pos_till_tickets_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.pos_till_tickets_id_seq OWNED BY public.pos_till_tickets.id;

CREATE TABLE public.print_jobs (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    branch_id bigint,
    pos_device_id bigint,
    kind character varying(40) NOT NULL,
    subject_type character varying(40) NOT NULL,
    subject_id bigint NOT NULL,
    dedupe_key character varying(120) NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    attempts smallint DEFAULT '0'::smallint NOT NULL,
    claimed_by_device_id bigint,
    claimed_at timestamp(0) without time zone,
    claim_expires_at timestamp(0) without time zone,
    printed_at timestamp(0) without time zone,
    requested_at timestamp(0) without time zone,
    confirmed_at timestamp(0) without time zone,
    confirmed_by bigint,
    failed_at timestamp(0) without time zone,
    cancelled_at timestamp(0) without time zone,
    via character varying(20),
    last_error character varying(255),
    requeued_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.print_jobs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.print_jobs_id_seq OWNED BY public.print_jobs.id;

CREATE TABLE public.product_addons (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    product_id bigint NOT NULL,
    addon_id bigint NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.product_addons_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.product_addons_id_seq OWNED BY public.product_addons.id;

CREATE TABLE public.product_images (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    product_id bigint NOT NULL,
    path character varying(255) NOT NULL,
    sort_order smallint DEFAULT '0'::smallint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.product_images_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.product_images_id_seq OWNED BY public.product_images.id;

CREATE TABLE public.product_variants (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    product_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    name_en character varying(255),
    sku character varying(255),
    barcode character varying(255),
    price numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    active boolean DEFAULT true NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone
);

CREATE SEQUENCE public.product_variants_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.product_variants_id_seq OWNED BY public.product_variants.id;

CREATE TABLE public.products (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    category_id bigint,
    name character varying(255) NOT NULL,
    description text,
    sku character varying(255),
    barcode character varying(255),
    price numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    cost numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    quantity integer DEFAULT 0 NOT NULL,
    alert_qty integer DEFAULT 10 NOT NULL,
    tax numeric(5,2),
    discount numeric(5,2) DEFAULT '0'::numeric NOT NULL,
    image character varying(255),
    active boolean DEFAULT true NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    name_en character varying(255),
    deleted_at timestamp(0) without time zone,
    published boolean DEFAULT true NOT NULL,
    tracks_stock boolean DEFAULT true NOT NULL,
    boutique_id bigint,
    is_gift_card boolean DEFAULT false NOT NULL,
    pos_enabled boolean DEFAULT true NOT NULL,
    description_en text,
    description_web_enabled boolean DEFAULT true NOT NULL,
    description_pos_enabled boolean DEFAULT false NOT NULL,
    website_sold_out boolean DEFAULT false NOT NULL
);

CREATE SEQUENCE public.products_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.products_id_seq OWNED BY public.products.id;

CREATE TABLE public.projects (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    customer_id bigint,
    number character varying(30) NOT NULL,
    name character varying(255) NOT NULL,
    kind character varying(60),
    status character varying(20) DEFAULT 'قيد التنفيذ'::character varying NOT NULL,
    location character varying(255),
    starts_at date,
    ends_at date,
    budget numeric(14,3),
    notes text,
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.projects_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.projects_id_seq OWNED BY public.projects.id;

CREATE TABLE public.purchase_order_items (
    id bigint NOT NULL,
    purchase_order_id bigint NOT NULL,
    product_id bigint,
    name character varying(255) NOT NULL,
    cost numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    quantity integer DEFAULT 1 NOT NULL,
    received_quantity integer DEFAULT 0 NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    purchase_unit character varying(40),
    units_per_purchase_unit numeric(12,3) DEFAULT '1'::numeric NOT NULL,
    line_total numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    discount numeric(14,3)
);

CREATE SEQUENCE public.purchase_order_items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.purchase_order_items_id_seq OWNED BY public.purchase_order_items.id;

CREATE TABLE public.purchase_orders (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    number character varying(255) NOT NULL,
    supplier_id bigint,
    supplier_name character varying(255),
    status character varying(255) DEFAULT 'مسودة'::character varying NOT NULL,
    total numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    notes text,
    ordered_at timestamp(0) without time zone,
    received_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    branch_id bigint,
    receipt character varying(255),
    receipt_name character varying(255),
    expected_delivery_at date,
    supplier_reference character varying(100),
    items_subtotal numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    supplier_discount numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    shipping_cost numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    tax numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    tax_rate numeric(5,2) DEFAULT '0'::numeric NOT NULL,
    attachment character varying(255),
    attachment_name character varying(255),
    form_token character varying(64),
    payment_method character varying(40),
    payment_terms_days smallint,
    payment_reference character varying(60),
    internal_notes text,
    origin character varying(10)
);

CREATE SEQUENCE public.purchase_orders_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.purchase_orders_id_seq OWNED BY public.purchase_orders.id;

CREATE TABLE public.quotation_items (
    id bigint NOT NULL,
    quotation_id bigint NOT NULL,
    product_id bigint,
    description character varying(255) NOT NULL,
    quantity numeric(12,3) DEFAULT '1'::numeric NOT NULL,
    unit character varying(30),
    unit_price numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    discount numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    tax_rate numeric(5,2) DEFAULT '0'::numeric NOT NULL,
    tax_amount numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    line_total numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.quotation_items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.quotation_items_id_seq OWNED BY public.quotation_items.id;

CREATE TABLE public.quotations (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    customer_id bigint,
    project_id bigint,
    number character varying(30) NOT NULL,
    status character varying(20) DEFAULT 'مسودة'::character varying NOT NULL,
    issued_at date NOT NULL,
    valid_until date,
    currency character varying(3),
    subtotal numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    discount_total numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    tax_total numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    total numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    customer_name character varying(255),
    attention_to character varying(255),
    subject character varying(255),
    notes text,
    terms text,
    customer_invoice_id bigint,
    decided_at timestamp(0) without time zone,
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.quotations_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.quotations_id_seq OWNED BY public.quotations.id;

CREATE TABLE public.recipe_items (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    product_id bigint NOT NULL,
    variant_id bigint,
    component_product_id bigint NOT NULL,
    quantity numeric(12,3) NOT NULL,
    wastage_percent numeric(5,2) DEFAULT '0'::numeric NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.recipe_items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.recipe_items_id_seq OWNED BY public.recipe_items.id;

CREATE TABLE public.reviews (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    customer_id bigint,
    product_id bigint,
    order_id bigint,
    author_name character varying(255),
    rating smallint NOT NULL,
    comment text,
    status character varying(20) DEFAULT 'معلّق'::character varying NOT NULL,
    reply text,
    replied_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    type character varying(10) DEFAULT 'order'::character varying NOT NULL,
    order_item_id bigint
);

CREATE SEQUENCE public.reviews_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.reviews_id_seq OWNED BY public.reviews.id;

CREATE TABLE public.season_product (
    id bigint NOT NULL,
    season_id bigint NOT NULL,
    product_id bigint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.season_product_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.season_product_id_seq OWNED BY public.season_product.id;

CREATE TABLE public.season_reminders (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    season_id bigint NOT NULL,
    type character varying(10) NOT NULL,
    days_before smallint,
    remind_at timestamp(0) without time zone,
    message character varying(500) NOT NULL,
    active boolean DEFAULT true NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    acknowledged_for date
);

CREATE SEQUENCE public.season_reminders_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.season_reminders_id_seq OWNED BY public.season_reminders.id;

CREATE TABLE public.seasons (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    name character varying(120) NOT NULL,
    name_en character varying(120),
    starts_at date NOT NULL,
    ends_at date NOT NULL,
    active boolean DEFAULT true NOT NULL,
    show_in_pos boolean DEFAULT true NOT NULL,
    show_on_website boolean DEFAULT true NOT NULL,
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    repeats boolean DEFAULT false NOT NULL,
    calendar character varying(10) DEFAULT 'gregorian'::character varying NOT NULL,
    cycle_overrides json
);

CREATE SEQUENCE public.seasons_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.seasons_id_seq OWNED BY public.seasons.id;

CREATE TABLE public.sectors (
    id bigint NOT NULL,
    code character varying(32) NOT NULL,
    name character varying(100) NOT NULL,
    name_en character varying(100),
    icon character varying(40) DEFAULT 'store'::character varying NOT NULL,
    sort smallint DEFAULT '0'::smallint NOT NULL,
    active boolean DEFAULT true NOT NULL,
    system character varying(32) DEFAULT 'abaad'::character varying NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.sectors_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.sectors_id_seq OWNED BY public.sectors.id;

CREATE TABLE public.sessions (
    id character varying(255) NOT NULL,
    user_id bigint,
    ip_address character varying(45),
    user_agent text,
    payload text NOT NULL,
    last_activity integer NOT NULL
);

CREATE TABLE public.settings (
    id bigint NOT NULL,
    business_id bigint,
    key character varying(255) NOT NULL,
    value text,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.settings_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.settings_id_seq OWNED BY public.settings.id;

CREATE TABLE public.shift_movements (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    shift_id bigint NOT NULL,
    user_id bigint,
    employee_name character varying(255),
    type character varying(8) NOT NULL,
    amount numeric(12,3) NOT NULL,
    reason character varying(255) NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.shift_movements_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.shift_movements_id_seq OWNED BY public.shift_movements.id;

CREATE TABLE public.shifts (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    user_id bigint,
    employee_name character varying(255),
    opened_at timestamp(0) without time zone,
    closed_at timestamp(0) without time zone,
    opening_balance numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    cash_sales numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    card_sales numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    returns numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    expenses numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    expected_balance numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    actual_balance numeric(12,3),
    difference numeric(12,3),
    status character varying(255) DEFAULT 'مفتوحة'::character varying NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    branch_id bigint,
    closed_by bigint,
    note character varying(255),
    pos_device_id bigint,
    closed_kind character varying(20)
);

CREATE SEQUENCE public.shifts_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.shifts_id_seq OWNED BY public.shifts.id;

CREATE TABLE public.signup_request_documents (
    id bigint NOT NULL,
    signup_request_id bigint NOT NULL,
    number character varying(20) NOT NULL,
    revision smallint DEFAULT '1'::smallint NOT NULL,
    is_current boolean DEFAULT true NOT NULL,
    status character varying(12) DEFAULT 'issued'::character varying NOT NULL,
    snapshot json NOT NULL,
    snapshot_hash character varying(64) NOT NULL,
    total numeric(12,3) NOT NULL,
    pdf_path character varying(255),
    token_hash character varying(64) NOT NULL,
    token_enc text NOT NULL,
    token_expires_at timestamp(0) without time zone NOT NULL,
    token_revoked_at timestamp(0) without time zone,
    valid_until timestamp(0) without time zone,
    change_reason character varying(255),
    invoice_id bigint,
    issued_by bigint,
    issued_at timestamp(0) without time zone NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    inputs_hash character varying(64),
    pdf_status character varying(10) DEFAULT 'pending'::character varying NOT NULL,
    pdf_error character varying(255),
    pdf_sha256 character varying(64),
    pdf_archived_at timestamp(0) without time zone
);

CREATE SEQUENCE public.signup_request_documents_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.signup_request_documents_id_seq OWNED BY public.signup_request_documents.id;

CREATE TABLE public.signup_request_sends (
    id bigint NOT NULL,
    signup_request_id bigint NOT NULL,
    document_id bigint NOT NULL,
    channel character varying(12) DEFAULT 'whatsapp'::character varying NOT NULL,
    phone character varying(20) NOT NULL,
    status character varying(12) DEFAULT 'queued'::character varying NOT NULL,
    provider_message_id character varying(120),
    error character varying(255),
    idempotency_key character varying(64) NOT NULL,
    requested_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    kind character varying(8) DEFAULT 'link'::character varying NOT NULL,
    attempts smallint DEFAULT '0'::smallint NOT NULL,
    sent_at timestamp(0) without time zone,
    delivered_at timestamp(0) without time zone,
    read_at timestamp(0) without time zone,
    failed_at timestamp(0) without time zone
);

CREATE SEQUENCE public.signup_request_sends_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.signup_request_sends_id_seq OWNED BY public.signup_request_sends.id;

CREATE TABLE public.signup_requests (
    id bigint NOT NULL,
    ref character varying(26) NOT NULL,
    client_key character varying(64),
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    approval_status character varying(12) DEFAULT 'pending'::character varying NOT NULL,
    payment_status character varying(12) DEFAULT 'unpaid'::character varying NOT NULL,
    document_status character varying(12) DEFAULT 'none'::character varying NOT NULL,
    send_status character varying(16) DEFAULT 'none'::character varying NOT NULL,
    company_name character varying(150),
    owner_name character varying(150),
    phone character varying(20),
    email character varying(150),
    plan_id bigint,
    subscription_mode character varying(8),
    cycle character varying(12),
    total numeric(12,3),
    renewal_amount numeric(12,3),
    payload json,
    crm_lead_id bigint,
    business_id bigint,
    assigned_to bigint,
    created_by bigint,
    approved_at timestamp(0) without time zone,
    paid_at timestamp(0) without time zone,
    paid_amount numeric(12,3),
    payment_method character varying(40),
    payment_reference character varying(80),
    completed_at timestamp(0) without time zone,
    cancelled_at timestamp(0) without time zone,
    cancel_reason character varying(255),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    approved_document_id bigint,
    approved_by bigint,
    paid_by bigint,
    overpaid_amount numeric(12,3),
    settlement_status character varying(12) DEFAULT 'none'::character varying NOT NULL,
    settlement_amount numeric(12,3),
    settlement_method character varying(40),
    settlement_reference character varying(80),
    settlement_note character varying(255),
    settled_at timestamp(0) without time zone,
    settled_by bigint,
    source character varying(12) DEFAULT 'platform'::character varying NOT NULL,
    converts_business_id bigint
);

CREATE SEQUENCE public.signup_requests_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.signup_requests_id_seq OWNED BY public.signup_requests.id;

CREATE TABLE public.social_protection_rates (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    branch_code character varying(64) NOT NULL,
    party character varying(12) NOT NULL,
    rate_percent numeric(6,3) NOT NULL,
    ceiling numeric(12,3),
    wage_basis character varying(8) DEFAULT 'gross'::character varying NOT NULL,
    effective_from date NOT NULL,
    effective_to date,
    notes character varying(255),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.social_protection_rates_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.social_protection_rates_id_seq OWNED BY public.social_protection_rates.id;

CREATE TABLE public.stock_adjustments (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    branch_id bigint,
    product_id bigint NOT NULL,
    number character varying(30) NOT NULL,
    quantity_delta numeric(12,3) NOT NULL,
    cost_at_time numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    reason character varying(255) NOT NULL,
    notes text,
    created_by bigint,
    adjusted_at timestamp(0) without time zone NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.stock_adjustments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.stock_adjustments_id_seq OWNED BY public.stock_adjustments.id;

CREATE TABLE public.stock_count_covered_invoices (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    stock_count_id bigint NOT NULL,
    customer_invoice_id bigint NOT NULL,
    product_id bigint NOT NULL,
    quantity integer NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.stock_count_covered_invoices_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.stock_count_covered_invoices_id_seq OWNED BY public.stock_count_covered_invoices.id;

CREATE TABLE public.stock_count_lines (
    id bigint NOT NULL,
    stock_count_id bigint NOT NULL,
    product_id bigint NOT NULL,
    counted_qty integer NOT NULL,
    book_qty integer NOT NULL,
    delta integer NOT NULL,
    entered_at timestamp(0) without time zone NOT NULL,
    kind character varying(12) DEFAULT 'own'::character varying NOT NULL,
    reason character varying(24),
    source_kind character varying(24),
    source_note text,
    recounted boolean,
    approver_name character varying(120),
    covered_qty integer DEFAULT 0 NOT NULL,
    exempted_qty integer DEFAULT 0 NOT NULL,
    stock_adjustment_id bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.stock_count_lines_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.stock_count_lines_id_seq OWNED BY public.stock_count_lines.id;

CREATE TABLE public.stock_counts (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    branch_id bigint,
    status character varying(16) DEFAULT 'counting'::character varying NOT NULL,
    started_at timestamp(0) without time zone NOT NULL,
    approved_at timestamp(0) without time zone,
    approved_by bigint,
    approval_note text,
    activated_at timestamp(0) without time zone,
    activated_by bigint,
    retired_at timestamp(0) without time zone,
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.stock_counts_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.stock_counts_id_seq OWNED BY public.stock_counts.id;

CREATE TABLE public.stock_transfers (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    from_branch_id bigint,
    to_branch_id bigint,
    from_branch_name character varying(255) NOT NULL,
    to_branch_name character varying(255) NOT NULL,
    product_id bigint NOT NULL,
    number character varying(30) NOT NULL,
    quantity integer NOT NULL,
    notes text,
    created_by bigint,
    transferred_at timestamp(0) without time zone NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.stock_transfers_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.stock_transfers_id_seq OWNED BY public.stock_transfers.id;

CREATE TABLE public.store_legal_versions (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    kind character varying(20) NOT NULL,
    version integer NOT NULL,
    body_ar text NOT NULL,
    body_en text NOT NULL,
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.store_legal_versions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.store_legal_versions_id_seq OWNED BY public.store_legal_versions.id;

CREATE TABLE public.store_payment_intents (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    reference character varying(64) NOT NULL,
    payload json NOT NULL,
    lang character varying(2) DEFAULT 'ar'::character varying NOT NULL,
    amount numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    currency character varying(8) DEFAULT 'OMR'::character varying NOT NULL,
    status character varying(16) DEFAULT 'pending'::character varying NOT NULL,
    provider_order_id character varying(64),
    provider_transaction_id character varying(64),
    order_id bigint,
    error text,
    paid_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    expires_at timestamp(0) without time zone,
    refund_status character varying(16),
    provider_refund_id character varying(64),
    refunded_at timestamp(0) without time zone,
    refund_error text,
    gateway_returns json
);

CREATE SEQUENCE public.store_payment_intents_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.store_payment_intents_id_seq OWNED BY public.store_payment_intents.id;

CREATE TABLE public.store_sites (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    draft json NOT NULL,
    draft_revision integer DEFAULT 0 NOT NULL,
    draft_saved_at timestamp(0) without time zone,
    draft_saved_by bigint,
    published_version_id bigint,
    published_at timestamp(0) without time zone,
    published_revision integer,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.store_sites_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.store_sites_id_seq OWNED BY public.store_sites.id;

CREATE TABLE public.store_terms_versions (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    version integer NOT NULL,
    body_ar text NOT NULL,
    body_en text NOT NULL,
    hash_ar character varying(64) NOT NULL,
    hash_en character varying(64) NOT NULL,
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.store_terms_versions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.store_terms_versions_id_seq OWNED BY public.store_terms_versions.id;

CREATE TABLE public.subscription_addon_plans (
    id bigint NOT NULL,
    subscription_addon_id bigint NOT NULL,
    plan_id bigint NOT NULL,
    mode character varying(10) NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.subscription_addon_plans_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.subscription_addon_plans_id_seq OWNED BY public.subscription_addon_plans.id;

CREATE TABLE public.subscription_addon_sectors (
    id bigint NOT NULL,
    subscription_addon_id bigint NOT NULL,
    sector_id bigint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.subscription_addon_sectors_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.subscription_addon_sectors_id_seq OWNED BY public.subscription_addon_sectors.id;

CREATE TABLE public.subscription_addons (
    id bigint NOT NULL,
    code character varying(40) NOT NULL,
    name character varying(255) NOT NULL,
    name_en character varying(255),
    description text,
    description_en text,
    capability character varying(40),
    pricing character varying(10) DEFAULT 'paid'::character varying NOT NULL,
    unit character varying(10) DEFAULT 'store'::character varying NOT NULL,
    monthly_price numeric(10,3),
    yearly_price numeric(10,3),
    for_sale boolean DEFAULT true NOT NULL,
    for_new_merchants boolean DEFAULT true NOT NULL,
    sort integer DEFAULT 0 NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    semiannual_price numeric(10,3),
    setup_fee numeric(10,3),
    kind character varying(12) DEFAULT 'addon'::character varying NOT NULL,
    app_status character varying(12) DEFAULT 'available'::character varying NOT NULL,
    activation_terms text,
    renewal_terms text
);

CREATE SEQUENCE public.subscription_addons_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.subscription_addons_id_seq OWNED BY public.subscription_addons.id;

CREATE TABLE public.subscription_agreement_versions (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    agreement_id bigint NOT NULL,
    version integer NOT NULL,
    state json NOT NULL,
    changes json,
    source character varying(12) DEFAULT 'edit'::character varying NOT NULL,
    reason character varying(255),
    changed_by bigint,
    changed_by_name character varying(150),
    created_at timestamp(0) without time zone
);

CREATE SEQUENCE public.subscription_agreement_versions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.subscription_agreement_versions_id_seq OWNED BY public.subscription_agreement_versions.id;

CREATE TABLE public.subscription_agreements (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    reference_plan_id bigint,
    features json,
    limits json,
    strict_integrations boolean DEFAULT false NOT NULL,
    cycle character varying(12),
    plan_price numeric(12,3),
    discount_type character varying(8),
    discount_value numeric(12,3),
    setup_fee numeric(12,3),
    agreed_total numeric(12,3),
    renewal_price numeric(12,3),
    reason character varying(255),
    internal_notes text,
    signup_request_id bigint,
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    version integer DEFAULT 1 NOT NULL,
    terms json,
    updated_by bigint
);

CREATE SEQUENCE public.subscription_agreements_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.subscription_agreements_id_seq OWNED BY public.subscription_agreements.id;

CREATE TABLE public.subscriptions (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    plan_id bigint,
    starts_at date,
    ends_at date,
    amount numeric(10,3) DEFAULT '0'::numeric NOT NULL,
    payment_status character varying(255) DEFAULT 'مدفوع'::character varying NOT NULL,
    status character varying(255) DEFAULT 'نشط'::character varying NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    invoice_id bigint,
    cycle character varying(20),
    from_plan_id bigint
);

CREATE SEQUENCE public.subscriptions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.subscriptions_id_seq OWNED BY public.subscriptions.id;

CREATE TABLE public.supplier_invoices (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    supplier_id bigint NOT NULL,
    purchase_order_id bigint,
    supplier_ref character varying(60) NOT NULL,
    issued_at date NOT NULL,
    due_at date,
    subtotal numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    tax numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    total numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    paid numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    status character varying(20) DEFAULT 'غير مدفوع'::character varying NOT NULL,
    notes text,
    attachment character varying(255),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    approval_status character varying(20) DEFAULT 'بانتظار الاعتماد'::character varying NOT NULL,
    submitted_by bigint,
    approved_at timestamp(0) without time zone,
    approved_by bigint,
    rejected_at timestamp(0) without time zone,
    rejected_by bigint,
    rejection_reason character varying(255),
    match_status character varying(20),
    match_notes text,
    override_by bigint,
    override_at timestamp(0) without time zone,
    override_reason character varying(255),
    attachment_name character varying(255),
    bank_account_id bigint,
    purchase_nature character varying(20),
    branch_id bigint,
    settlement_mode character varying(10),
    expense_type character varying(255),
    paid_from character varying(5),
    product_id bigint,
    settlement_id bigint
);

CREATE SEQUENCE public.supplier_invoices_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.supplier_invoices_id_seq OWNED BY public.supplier_invoices.id;

CREATE TABLE public.supplier_settlement_payment_lines (
    id bigint NOT NULL,
    payment_id bigint NOT NULL,
    supplier_invoice_id bigint NOT NULL,
    journal_entry_id bigint NOT NULL,
    amount numeric(14,3) NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.supplier_settlement_payment_lines_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.supplier_settlement_payment_lines_id_seq OWNED BY public.supplier_settlement_payment_lines.id;

CREATE TABLE public.supplier_settlement_payments (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    settlement_id bigint NOT NULL,
    request_key character varying(64) NOT NULL,
    request_fingerprint character(64) NOT NULL,
    paid_from character varying(5) NOT NULL,
    bank_account_id bigint,
    amount numeric(14,3) NOT NULL,
    paid_at date NOT NULL,
    paid_by bigint,
    reversed_at timestamp(0) without time zone,
    reversed_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.supplier_settlement_payments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.supplier_settlement_payments_id_seq OWNED BY public.supplier_settlement_payments.id;

CREATE TABLE public.supplier_settlements (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    month character(7) NOT NULL,
    sequence smallint DEFAULT '1'::smallint NOT NULL,
    status character varying(20) DEFAULT 'مفتوحة'::character varying NOT NULL,
    approved_at timestamp(0) without time zone,
    approved_by bigint,
    approved_total numeric(14,3),
    approved_count integer,
    notes text,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.supplier_settlements_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.supplier_settlements_id_seq OWNED BY public.supplier_settlements.id;

CREATE TABLE public.suppliers (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    phone character varying(255),
    email character varying(255),
    contact_person character varying(255),
    notes text,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    name_en character varying(255)
);

CREATE SEQUENCE public.suppliers_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.suppliers_id_seq OWNED BY public.suppliers.id;

CREATE TABLE public.support_attachments (
    id bigint NOT NULL,
    message_id bigint NOT NULL,
    disk character varying(20) DEFAULT 'local'::character varying NOT NULL,
    path character varying(255) NOT NULL,
    name character varying(255) NOT NULL,
    mime character varying(120) NOT NULL,
    size bigint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.support_attachments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.support_attachments_id_seq OWNED BY public.support_attachments.id;

CREATE TABLE public.support_conversations (
    id bigint NOT NULL,
    reference character varying(24) NOT NULL,
    business_id bigint NOT NULL,
    opened_by bigint,
    subject character varying(160) NOT NULL,
    category character varying(40) NOT NULL,
    channel character varying(20) DEFAULT 'in_app'::character varying NOT NULL,
    status character varying(20) DEFAULT 'new'::character varying NOT NULL,
    priority character varying(20) DEFAULT 'normal'::character varying NOT NULL,
    assigned_to bigint,
    assigned_by bigint,
    assigned_at timestamp(0) without time zone,
    last_message_at timestamp(0) without time zone,
    resolved_at timestamp(0) without time zone,
    closed_at timestamp(0) without time zone,
    external_thread_id character varying(191),
    external_meta json,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    contact_phone character varying(32),
    whatsapp_window_at timestamp(0) without time zone
);

CREATE SEQUENCE public.support_conversations_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.support_conversations_id_seq OWNED BY public.support_conversations.id;

CREATE TABLE public.support_messages (
    id bigint NOT NULL,
    conversation_id bigint NOT NULL,
    sender_id bigint,
    sender_scope character varying(12) NOT NULL,
    body text,
    is_internal boolean DEFAULT false NOT NULL,
    event character varying(32),
    event_meta json,
    external_message_id character varying(191),
    external_meta json,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    delivery character varying(12),
    delivery_error character varying(200)
);

CREATE SEQUENCE public.support_messages_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.support_messages_id_seq OWNED BY public.support_messages.id;

CREATE TABLE public.support_reads (
    id bigint NOT NULL,
    conversation_id bigint NOT NULL,
    user_id bigint NOT NULL,
    last_read_message_id bigint DEFAULT '0'::bigint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.support_reads_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.support_reads_id_seq OWNED BY public.support_reads.id;

CREATE TABLE public.transactions (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    reference character varying(255) NOT NULL,
    description character varying(255),
    method character varying(255) DEFAULT 'نقدي'::character varying NOT NULL,
    type character varying(255) DEFAULT 'دخل'::character varying NOT NULL,
    amount numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    employee_name character varying(255),
    occurred_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    order_id bigint,
    tax_amount numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    deleted_at timestamp(0) without time zone,
    kind character varying(30),
    branch_id bigint,
    journal_entry_id bigint,
    client_uuid character varying(64),
    bank_account_id bigint,
    customer_payment_id bigint
);

CREATE SEQUENCE public.transactions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.transactions_id_seq OWNED BY public.transactions.id;

CREATE TABLE public.users (
    id bigint NOT NULL,
    business_id bigint,
    name character varying(255) NOT NULL,
    email character varying(255),
    phone character varying(255),
    role character varying(255) DEFAULT 'admin'::character varying NOT NULL,
    avatar character varying(255),
    branch character varying(255),
    status character varying(255) DEFAULT 'نشط'::character varying NOT NULL,
    last_login_at timestamp(0) without time zone,
    email_verified_at timestamp(0) without time zone,
    password character varying(255) NOT NULL,
    remember_token character varying(100),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    monthly_target numeric(12,3) DEFAULT '0'::numeric NOT NULL,
    job_title character varying(255),
    locale character varying(5),
    permissions json,
    basic_salary numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    allowances numeric(14,3) DEFAULT '0'::numeric NOT NULL,
    deleted_at timestamp(0) without time zone,
    recovery_email character varying(255),
    recovery_email_verified_at timestamp(0) without time zone,
    whatsapp_inbox character varying(10),
    dashboard_money boolean,
    permissions_known character varying(10),
    hired_on date,
    left_on date,
    covered_by_art61 boolean DEFAULT false NOT NULL,
    social_protection_covered boolean DEFAULT false NOT NULL
);

CREATE SEQUENCE public.users_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;

CREATE TABLE public.website_domains (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    website_id bigint,
    hostname character varying(255) NOT NULL,
    normalized_hostname character varying(255) NOT NULL,
    type character varying(20) DEFAULT 'custom'::character varying NOT NULL,
    is_primary boolean DEFAULT false NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    verification_token character varying(64),
    verified_at timestamp(0) without time zone,
    last_checked_at timestamp(0) without time zone,
    failure_reason character varying(255),
    provider character varying(40),
    provider_id character varying(191),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.website_domains_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.website_domains_id_seq OWNED BY public.website_domains.id;

CREATE TABLE public.website_pages (
    id bigint NOT NULL,
    website_id bigint NOT NULL,
    business_id bigint NOT NULL,
    key character varying(40) NOT NULL,
    title character varying(255) NOT NULL,
    slug character varying(120) NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    is_home boolean DEFAULT false NOT NULL,
    removable boolean DEFAULT true NOT NULL,
    seo json,
    "position" integer DEFAULT 0 NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.website_pages_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.website_pages_id_seq OWNED BY public.website_pages.id;

CREATE TABLE public.website_sections (
    id bigint NOT NULL,
    website_id bigint NOT NULL,
    business_id bigint NOT NULL,
    page_id bigint,
    slot character varying(20),
    type character varying(40) NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    visible boolean DEFAULT true NOT NULL,
    data json NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.website_sections_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.website_sections_id_seq OWNED BY public.website_sections.id;

CREATE TABLE public.website_versions (
    id bigint NOT NULL,
    website_id bigint,
    business_id bigint NOT NULL,
    number integer NOT NULL,
    payload json NOT NULL,
    note character varying(255),
    created_by bigint,
    published_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    kind character varying(20) DEFAULT 'builder'::character varying NOT NULL
);

CREATE SEQUENCE public.website_versions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.website_versions_id_seq OWNED BY public.website_versions.id;

CREATE TABLE public.websites (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    name character varying(255) NOT NULL,
    goal character varying(20) DEFAULT 'store'::character varying NOT NULL,
    template character varying(40) DEFAULT 'minimal'::character varying NOT NULL,
    theme json NOT NULL,
    seo json,
    published_at timestamp(0) without time zone,
    maintenance boolean DEFAULT false NOT NULL,
    maintenance_message character varying(255),
    draft_saved_at timestamp(0) without time zone,
    draft_revision integer DEFAULT 0 NOT NULL,
    published_revision integer DEFAULT 0 NOT NULL,
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    published_version_id bigint,
    layout json
);

CREATE SEQUENCE public.websites_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.websites_id_seq OWNED BY public.websites.id;

CREATE TABLE public.whatsapp_billing_events (
    id bigint NOT NULL,
    business_id bigint,
    waba_id character varying(64),
    trial_id bigint,
    event character varying(30) NOT NULL,
    code character varying(60),
    by_id bigint,
    by_name character varying(120) NOT NULL,
    data json,
    created_at timestamp(0) without time zone NOT NULL
);

CREATE SEQUENCE public.whatsapp_billing_events_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_billing_events_id_seq OWNED BY public.whatsapp_billing_events.id;

CREATE TABLE public.whatsapp_billing_trials (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    waba_id character varying(64) NOT NULL,
    phone_number_id character varying(64) NOT NULL,
    state character varying(20) DEFAULT 'open'::character varying NOT NULL,
    open_slot smallint,
    message_limit smallint NOT NULL,
    messages_used smallint DEFAULT '0'::smallint NOT NULL,
    opened_at timestamp(0) without time zone NOT NULL,
    expires_at timestamp(0) without time zone NOT NULL,
    opened_by bigint,
    opened_by_name character varying(120) NOT NULL,
    closed_at timestamp(0) without time zone,
    closed_why character varying(40),
    proof json,
    passed_at timestamp(0) without time zone,
    revoked_at timestamp(0) without time zone,
    revoked_by_name character varying(120),
    revoked_why character varying(200),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    allowed_phones json
);

CREATE SEQUENCE public.whatsapp_billing_trials_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_billing_trials_id_seq OWNED BY public.whatsapp_billing_trials.id;

CREATE TABLE public.whatsapp_billings (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    waba_id character varying(64) NOT NULL,
    state character varying(20) DEFAULT 'unverified'::character varying NOT NULL,
    code character varying(60),
    owner_id character varying(64),
    owner_name character varying(150),
    facts json,
    evidence json,
    requested_at timestamp(0) without time zone,
    requested_by character varying(120),
    proven_at timestamp(0) without time zone,
    stopped_at timestamp(0) without time zone,
    checked_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.whatsapp_billings_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_billings_id_seq OWNED BY public.whatsapp_billings.id;

CREATE TABLE public.whatsapp_campaign_recipients (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    campaign_id bigint NOT NULL,
    customer_id bigint,
    phone character varying(20) NOT NULL,
    name character varying(80),
    status character varying(12) DEFAULT 'pending'::character varying NOT NULL,
    wamid character varying(191),
    error_code character varying(60),
    claimed_at timestamp(0) without time zone,
    sent_at timestamp(0) without time zone,
    delivered_at timestamp(0) without time zone,
    read_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.whatsapp_campaign_recipients_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_campaign_recipients_id_seq OWNED BY public.whatsapp_campaign_recipients.id;

CREATE TABLE public.whatsapp_campaign_templates (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    waba_id character varying(64) NOT NULL,
    meta_name character varying(120) NOT NULL,
    meta_id character varying(64),
    title character varying(80) NOT NULL,
    language character varying(10) NOT NULL,
    body text NOT NULL,
    variables json,
    footer character varying(60),
    button json,
    category character varying(20) DEFAULT 'MARKETING'::character varying NOT NULL,
    status character varying(24) DEFAULT 'PENDING'::character varying NOT NULL,
    rejected_reason character varying(60),
    quality character varying(12),
    created_by bigint,
    checked_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.whatsapp_campaign_templates_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_campaign_templates_id_seq OWNED BY public.whatsapp_campaign_templates.id;

CREATE TABLE public.whatsapp_campaigns (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    template_id bigint,
    whatsapp_connection_id bigint,
    name character varying(80) NOT NULL,
    message json NOT NULL,
    audience json NOT NULL,
    status character varying(12) NOT NULL,
    stop_reason character varying(60),
    total integer DEFAULT 0 NOT NULL,
    stats json,
    scheduled_at timestamp(0) without time zone,
    started_at timestamp(0) without time zone,
    finished_at timestamp(0) without time zone,
    last_run_at timestamp(0) without time zone,
    created_by bigint,
    consent_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.whatsapp_campaigns_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_campaigns_id_seq OWNED BY public.whatsapp_campaigns.id;

CREATE TABLE public.whatsapp_chat_attachments (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    message_id bigint NOT NULL,
    disk character varying(20) NOT NULL,
    path character varying(255) NOT NULL,
    name character varying(240) NOT NULL,
    mime character varying(100) NOT NULL,
    size integer DEFAULT 0 NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.whatsapp_chat_attachments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_chat_attachments_id_seq OWNED BY public.whatsapp_chat_attachments.id;

CREATE TABLE public.whatsapp_chat_messages (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    chat_id bigint NOT NULL,
    direction character varying(3) NOT NULL,
    body text,
    media_type character varying(20),
    wamid character varying(191),
    whatsapp_connection_id bigint,
    phone_number_id character varying(64),
    sender_user_id bigint,
    sender_name character varying(150),
    status character varying(20) NOT NULL,
    error_code character varying(60),
    error_message character varying(500),
    received_at timestamp(0) without time zone,
    sent_at timestamp(0) without time zone,
    delivered_at timestamp(0) without time zone,
    read_at timestamp(0) without time zone,
    failed_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.whatsapp_chat_messages_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_chat_messages_id_seq OWNED BY public.whatsapp_chat_messages.id;

CREATE TABLE public.whatsapp_chat_reads (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    chat_id bigint NOT NULL,
    user_id bigint NOT NULL,
    last_read_message_id bigint DEFAULT '0'::bigint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.whatsapp_chat_reads_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_chat_reads_id_seq OWNED BY public.whatsapp_chat_reads.id;

CREATE TABLE public.whatsapp_chats (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    whatsapp_connection_id bigint,
    phone_number_id character varying(64) NOT NULL,
    source_mode character varying(20) NOT NULL,
    customer_phone character varying(32) NOT NULL,
    profile_name character varying(150),
    customer_id bigint,
    last_inbound_at timestamp(0) without time zone,
    last_message_at timestamp(0) without time zone,
    last_preview character varying(200),
    last_direction character varying(3),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.whatsapp_chats_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_chats_id_seq OWNED BY public.whatsapp_chats.id;

CREATE TABLE public.whatsapp_client_links (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    token_hash character(64) NOT NULL,
    created_by bigint,
    created_by_name character varying(120),
    expires_at timestamp(0) without time zone NOT NULL,
    opened_at timestamp(0) without time zone,
    attempts smallint DEFAULT '0'::smallint NOT NULL,
    last_problem character varying(255),
    connected_at timestamp(0) without time zone,
    whatsapp_connection_id bigint,
    connected_phone character varying(40),
    connected_ip character varying(45),
    revoked_at timestamp(0) without time zone,
    revoked_by_name character varying(120),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.whatsapp_client_links_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_client_links_id_seq OWNED BY public.whatsapp_client_links.id;

CREATE TABLE public.whatsapp_connections (
    id bigint NOT NULL,
    owner_type character varying(20) NOT NULL,
    business_id bigint,
    provider character varying(40) DEFAULT 'meta_cloud'::character varying NOT NULL,
    waba_id character varying(255),
    phone_number_id character varying(255),
    display_phone_number character varying(255),
    access_token text,
    token_expires_at timestamp(0) without time zone,
    status character varying(64) DEFAULT 'inactive'::character varying NOT NULL,
    connected_at timestamp(0) without time zone,
    disconnected_at timestamp(0) without time zone,
    metadata json,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    supports_inbox boolean DEFAULT false NOT NULL,
    purpose character varying(20) DEFAULT 'notifications'::character varying NOT NULL,
    meta_business_id character varying(255),
    coexistence boolean DEFAULT false NOT NULL,
    connected_by_user_id bigint,
    last_webhook_at timestamp(0) without time zone,
    last_error_code character varying(60),
    last_error_message text,
    last_error_at timestamp(0) without time zone,
    token_app_id character varying(32),
    token_verified_at timestamp(0) without time zone,
    link_problem character varying(40),
    webhook_state character varying(20),
    webhook_checked_at timestamp(0) without time zone,
    last_status_at timestamp(0) without time zone,
    last_inbound_at timestamp(0) without time zone,
    last_inbound_saved_at timestamp(0) without time zone,
    inbound_problem character varying(40),
    inbound_problem_at timestamp(0) without time zone,
    routing_state character varying(20),
    link_type character varying(20),
    app_secret text,
    webhook_key character varying(64),
    webhook_verify_token text,
    webhook_verified_at timestamp(0) without time zone,
    billing_state character varying(20),
    billing_owner_id character varying(64),
    billing_owner_name character varying(191),
    billing_checked_at timestamp(0) without time zone,
    billing_evidence json,
    billing_exempt boolean DEFAULT false NOT NULL
);

CREATE SEQUENCE public.whatsapp_connections_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_connections_id_seq OWNED BY public.whatsapp_connections.id;

CREATE TABLE public.whatsapp_contacts (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    whatsapp_connection_id bigint,
    user_id character varying(100) NOT NULL,
    phone character varying(32),
    full_name character varying(150),
    first_name character varying(100),
    removed_at timestamp(0) without time zone,
    synced_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.whatsapp_contacts_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_contacts_id_seq OWNED BY public.whatsapp_contacts.id;

CREATE TABLE public.whatsapp_flow_marks (
    business_id bigint NOT NULL,
    kind character varying(12) NOT NULL,
    subject_id bigint NOT NULL,
    value character varying(40) NOT NULL,
    updated_at timestamp(0) without time zone
);

CREATE TABLE public.whatsapp_flow_runs (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    flow_id bigint,
    flow_name character varying(80) NOT NULL,
    event character varying(40) NOT NULL,
    source_key character varying(120) NOT NULL,
    customer_id bigint,
    recipient_phone character varying(32),
    language character varying(5) DEFAULT 'ar'::character varying NOT NULL,
    label character varying(80),
    facts json DEFAULT '{}'::json NOT NULL,
    status character varying(12) DEFAULT 'waiting'::character varying NOT NULL,
    reason character varying(60),
    via character varying(10),
    body text,
    marketing boolean DEFAULT false NOT NULL,
    whatsapp_connection_id bigint,
    wamid character varying(191),
    tries smallint DEFAULT 0 NOT NULL,
    due_at timestamp(0) without time zone NOT NULL,
    claimed_at timestamp(0) without time zone,
    sent_at timestamp(0) without time zone,
    delivered_at timestamp(0) without time zone,
    read_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.whatsapp_flow_runs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_flow_runs_id_seq OWNED BY public.whatsapp_flow_runs.id;

CREATE TABLE public.whatsapp_flows (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    name character varying(80) NOT NULL,
    event character varying(40) NOT NULL,
    purpose character varying(12) DEFAULT 'service'::character varying NOT NULL,
    line character varying(16),
    conditions json DEFAULT '{}'::json NOT NULL,
    timing json DEFAULT '{}'::json NOT NULL,
    body_ar text,
    body_en text,
    templates json DEFAULT '{}'::json NOT NULL,
    status character varying(12) DEFAULT 'draft'::character varying NOT NULL,
    stop_reason character varying(60),
    consent_at timestamp(0) without time zone,
    published_at timestamp(0) without time zone,
    created_by bigint,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.whatsapp_flows_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_flows_id_seq OWNED BY public.whatsapp_flows.id;

CREATE TABLE public.whatsapp_inbound_messages (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    whatsapp_connection_id bigint NOT NULL,
    wamid character varying(255) NOT NULL,
    from_phone character varying(32) NOT NULL,
    message_type character varying(20),
    received_at timestamp(0) without time zone NOT NULL,
    reply_status character varying(20),
    reply_reason character varying(60),
    replied_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.whatsapp_inbound_messages_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_inbound_messages_id_seq OWNED BY public.whatsapp_inbound_messages.id;

CREATE TABLE public.whatsapp_message_packs (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    messages integer NOT NULL,
    amount numeric(10,3) DEFAULT '0'::numeric NOT NULL,
    status character varying(20) DEFAULT 'مطلوبة'::character varying NOT NULL,
    invoice_id bigint,
    requested_by_name character varying(100),
    decided_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.whatsapp_message_packs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_message_packs_id_seq OWNED BY public.whatsapp_message_packs.id;

CREATE TABLE public.whatsapp_message_prices (
    id bigint NOT NULL,
    business_id bigint,
    whatsapp_connection_id bigint,
    owner_type character varying(20) NOT NULL,
    waba_id character varying(64),
    phone_number_id character varying(64),
    wamid character varying(191) NOT NULL,
    kind character varying(20) DEFAULT 'other'::character varying NOT NULL,
    billable boolean,
    pricing_model character varying(20),
    pricing_type character varying(40),
    category character varying(40),
    subtype character varying(40),
    last_status character varying(20),
    delivered_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.whatsapp_message_prices_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_message_prices_id_seq OWNED BY public.whatsapp_message_prices.id;

CREATE TABLE public.whatsapp_messages (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    order_id bigint,
    customer_id bigint,
    whatsapp_connection_id bigint,
    source_mode character varying(20) NOT NULL,
    event_type character varying(40) NOT NULL,
    direction character varying(10) DEFAULT 'outbound'::character varying NOT NULL,
    recipient_phone character varying(32),
    template_name character varying(255),
    language_code character varying(10),
    provider_message_id character varying(255),
    dedupe_key character varying(255) NOT NULL,
    status character varying(20) DEFAULT 'queued'::character varying NOT NULL,
    quota_consumed boolean DEFAULT false NOT NULL,
    queued_at timestamp(0) without time zone,
    sent_at timestamp(0) without time zone,
    delivered_at timestamp(0) without time zone,
    read_at timestamp(0) without time zone,
    failed_at timestamp(0) without time zone,
    error_code character varying(60),
    error_message text,
    metadata json,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    customer_invoice_id bigint,
    quota_source character varying(10),
    body_snapshot text,
    sender_phone_number_id character varying(64)
);

CREATE SEQUENCE public.whatsapp_messages_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_messages_id_seq OWNED BY public.whatsapp_messages.id;

CREATE TABLE public.whatsapp_optouts (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    phone character varying(20) NOT NULL,
    source character varying(12) NOT NULL,
    created_at timestamp(0) without time zone
);

CREATE SEQUENCE public.whatsapp_optouts_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_optouts_id_seq OWNED BY public.whatsapp_optouts.id;

CREATE TABLE public.whatsapp_order_sessions (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    chat_id bigint NOT NULL,
    customer_phone character varying(32) NOT NULL,
    customer_id bigint,
    language character varying(2) DEFAULT 'ar'::character varying NOT NULL,
    state character varying(20) NOT NULL,
    step character varying(40),
    seq integer DEFAULT 0 NOT NULL,
    open_key bigint,
    cart json,
    details json,
    context json,
    total numeric(12,3),
    customer_invoice_id bigint,
    payment_link_id bigint,
    handoff_reason character varying(40),
    error character varying(60),
    last_activity_at timestamp(0) without time zone,
    confirmed_at timestamp(0) without time zone,
    paid_at timestamp(0) without time zone,
    closed_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.whatsapp_order_sessions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_order_sessions_id_seq OWNED BY public.whatsapp_order_sessions.id;

CREATE TABLE public.whatsapp_sender_adoptions (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    whatsapp_connection_id bigint,
    phone_number_id character varying(64) NOT NULL,
    phone character varying(40),
    via character varying(20) NOT NULL,
    started_by bigint,
    started_by_name character varying(120),
    state character varying(20) NOT NULL,
    from_mode character varying(20),
    code character varying(60),
    checks json,
    attempts integer DEFAULT 0 NOT NULL,
    checked_at timestamp(0) without time zone,
    next_check_at timestamp(0) without time zone,
    adopted_at timestamp(0) without time zone,
    closed_why character varying(40),
    closed_at timestamp(0) without time zone,
    health_code character varying(60),
    health_params json,
    health_seen smallint DEFAULT '0'::smallint NOT NULL,
    health_since timestamp(0) without time zone,
    health_checked_at timestamp(0) without time zone,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.whatsapp_sender_adoptions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_sender_adoptions_id_seq OWNED BY public.whatsapp_sender_adoptions.id;

CREATE TABLE public.whatsapp_template_mappings (
    id bigint NOT NULL,
    scope_type character varying(20) NOT NULL,
    business_id bigint,
    event_type character varying(40) NOT NULL,
    template_name character varying(255) NOT NULL,
    language_code character varying(10) DEFAULT 'ar'::character varying NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    variable_mapping json,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    meta_status character varying(20),
    meta_synced_at timestamp(0) without time zone,
    approved_languages json,
    body_by_language json
);

CREATE SEQUENCE public.whatsapp_template_mappings_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_template_mappings_id_seq OWNED BY public.whatsapp_template_mappings.id;

CREATE TABLE public.whatsapp_usage_periods (
    id bigint NOT NULL,
    business_id bigint NOT NULL,
    period_year smallint NOT NULL,
    period_month smallint NOT NULL,
    used integer DEFAULT 0 NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.whatsapp_usage_periods_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.whatsapp_usage_periods_id_seq OWNED BY public.whatsapp_usage_periods.id;

ALTER TABLE ONLY public.accounts ALTER COLUMN id SET DEFAULT nextval('public.accounts_id_seq'::regclass);

ALTER TABLE ONLY public.activity_logs ALTER COLUMN id SET DEFAULT nextval('public.activity_logs_id_seq'::regclass);

ALTER TABLE ONLY public.addon_orders ALTER COLUMN id SET DEFAULT nextval('public.addon_orders_id_seq'::regclass);

ALTER TABLE ONLY public.addons ALTER COLUMN id SET DEFAULT nextval('public.addons_id_seq'::regclass);

ALTER TABLE ONLY public.bank_accounts ALTER COLUMN id SET DEFAULT nextval('public.bank_accounts_id_seq'::regclass);

ALTER TABLE ONLY public.bank_statement_lines ALTER COLUMN id SET DEFAULT nextval('public.bank_statement_lines_id_seq'::regclass);

ALTER TABLE ONLY public.bio_handles ALTER COLUMN id SET DEFAULT nextval('public.bio_handles_id_seq'::regclass);

ALTER TABLE ONLY public.bio_pages ALTER COLUMN id SET DEFAULT nextval('public.bio_pages_id_seq'::regclass);

ALTER TABLE ONLY public.bio_versions ALTER COLUMN id SET DEFAULT nextval('public.bio_versions_id_seq'::regclass);

ALTER TABLE ONLY public.boutique_classifications ALTER COLUMN id SET DEFAULT nextval('public.boutique_classifications_id_seq'::regclass);

ALTER TABLE ONLY public.boutique_component_dues ALTER COLUMN id SET DEFAULT nextval('public.boutique_component_dues_id_seq'::regclass);

ALTER TABLE ONLY public.boutique_credit_offsets ALTER COLUMN id SET DEFAULT nextval('public.boutique_credit_offsets_id_seq'::regclass);

ALTER TABLE ONLY public.boutique_invoice_lines ALTER COLUMN id SET DEFAULT nextval('public.boutique_invoice_lines_id_seq'::regclass);

ALTER TABLE ONLY public.boutique_invoice_returns ALTER COLUMN id SET DEFAULT nextval('public.boutique_invoice_returns_id_seq'::regclass);

ALTER TABLE ONLY public.boutique_piece_checks ALTER COLUMN id SET DEFAULT nextval('public.boutique_piece_checks_id_seq'::regclass);

ALTER TABLE ONLY public.boutique_price_agreement_endings ALTER COLUMN id SET DEFAULT nextval('public.boutique_price_agreement_endings_id_seq'::regclass);

ALTER TABLE ONLY public.boutique_price_agreements ALTER COLUMN id SET DEFAULT nextval('public.boutique_price_agreements_id_seq'::regclass);

ALTER TABLE ONLY public.boutique_return_nettings ALTER COLUMN id SET DEFAULT nextval('public.boutique_return_nettings_id_seq'::regclass);

ALTER TABLE ONLY public.boutique_return_recoveries ALTER COLUMN id SET DEFAULT nextval('public.boutique_return_recoveries_id_seq'::regclass);

ALTER TABLE ONLY public.boutique_returns ALTER COLUMN id SET DEFAULT nextval('public.boutique_returns_id_seq'::regclass);

ALTER TABLE ONLY public.boutique_settlements ALTER COLUMN id SET DEFAULT nextval('public.boutique_settlements_id_seq'::regclass);

ALTER TABLE ONLY public.boutique_sheet_holds ALTER COLUMN id SET DEFAULT nextval('public.boutique_sheet_holds_id_seq'::regclass);

ALTER TABLE ONLY public.boutique_sheet_payments ALTER COLUMN id SET DEFAULT nextval('public.boutique_sheet_payments_id_seq'::regclass);

ALTER TABLE ONLY public.boutiques ALTER COLUMN id SET DEFAULT nextval('public.boutiques_id_seq'::regclass);

ALTER TABLE ONLY public.branch_google_places ALTER COLUMN id SET DEFAULT nextval('public.branch_google_places_id_seq'::regclass);

ALTER TABLE ONLY public.branch_operation_events ALTER COLUMN id SET DEFAULT nextval('public.branch_operation_events_id_seq'::regclass);

ALTER TABLE ONLY public.branch_stocks ALTER COLUMN id SET DEFAULT nextval('public.branch_stocks_id_seq'::regclass);

ALTER TABLE ONLY public.branch_supply_request_lines ALTER COLUMN id SET DEFAULT nextval('public.branch_supply_request_lines_id_seq'::regclass);

ALTER TABLE ONLY public.branch_supply_requests ALTER COLUMN id SET DEFAULT nextval('public.branch_supply_requests_id_seq'::regclass);

ALTER TABLE ONLY public.branch_transfer_lines ALTER COLUMN id SET DEFAULT nextval('public.branch_transfer_lines_id_seq'::regclass);

ALTER TABLE ONLY public.branch_transfers ALTER COLUMN id SET DEFAULT nextval('public.branch_transfers_id_seq'::regclass);

ALTER TABLE ONLY public.branch_user ALTER COLUMN id SET DEFAULT nextval('public.branch_user_id_seq'::regclass);

ALTER TABLE ONLY public.branches ALTER COLUMN id SET DEFAULT nextval('public.branches_id_seq'::regclass);

ALTER TABLE ONLY public.business_addons ALTER COLUMN id SET DEFAULT nextval('public.business_addons_id_seq'::regclass);

ALTER TABLE ONLY public.business_archives ALTER COLUMN id SET DEFAULT nextval('public.business_archives_id_seq'::regclass);

ALTER TABLE ONLY public.business_purges ALTER COLUMN id SET DEFAULT nextval('public.business_purges_id_seq'::regclass);

ALTER TABLE ONLY public.business_sectors ALTER COLUMN id SET DEFAULT nextval('public.business_sectors_id_seq'::regclass);

ALTER TABLE ONLY public.businesses ALTER COLUMN id SET DEFAULT nextval('public.businesses_id_seq'::regclass);

ALTER TABLE ONLY public.categories ALTER COLUMN id SET DEFAULT nextval('public.categories_id_seq'::regclass);

ALTER TABLE ONLY public.channel_automation_runs ALTER COLUMN id SET DEFAULT nextval('public.channel_automation_runs_id_seq'::regclass);

ALTER TABLE ONLY public.channel_automations ALTER COLUMN id SET DEFAULT nextval('public.channel_automations_id_seq'::regclass);

ALTER TABLE ONLY public.coupon_redemptions ALTER COLUMN id SET DEFAULT nextval('public.coupon_redemptions_id_seq'::regclass);

ALTER TABLE ONLY public.coupons ALTER COLUMN id SET DEFAULT nextval('public.coupons_id_seq'::regclass);

ALTER TABLE ONLY public.crm_ai_feedback ALTER COLUMN id SET DEFAULT nextval('public.crm_ai_feedback_id_seq'::regclass);

ALTER TABLE ONLY public.crm_attachments ALTER COLUMN id SET DEFAULT nextval('public.crm_attachments_id_seq'::regclass);

ALTER TABLE ONLY public.crm_leads ALTER COLUMN id SET DEFAULT nextval('public.crm_leads_id_seq'::regclass);

ALTER TABLE ONLY public.crm_messages ALTER COLUMN id SET DEFAULT nextval('public.crm_messages_id_seq'::regclass);

ALTER TABLE ONLY public.crm_notes ALTER COLUMN id SET DEFAULT nextval('public.crm_notes_id_seq'::regclass);

ALTER TABLE ONLY public.crm_reads ALTER COLUMN id SET DEFAULT nextval('public.crm_reads_id_seq'::regclass);

ALTER TABLE ONLY public.crm_stage_events ALTER COLUMN id SET DEFAULT nextval('public.crm_stage_events_id_seq'::regclass);

ALTER TABLE ONLY public.crm_tasks ALTER COLUMN id SET DEFAULT nextval('public.crm_tasks_id_seq'::regclass);

ALTER TABLE ONLY public.crm_website_inquiry_reads ALTER COLUMN id SET DEFAULT nextval('public.crm_website_inquiry_reads_id_seq'::regclass);

ALTER TABLE ONLY public.currencies ALTER COLUMN id SET DEFAULT nextval('public.currencies_id_seq'::regclass);

ALTER TABLE ONLY public.custom_alerts ALTER COLUMN id SET DEFAULT nextval('public.custom_alerts_id_seq'::regclass);

ALTER TABLE ONLY public.custom_order_field_options ALTER COLUMN id SET DEFAULT nextval('public.custom_order_field_options_id_seq'::regclass);

ALTER TABLE ONLY public.custom_order_fields ALTER COLUMN id SET DEFAULT nextval('public.custom_order_fields_id_seq'::regclass);

ALTER TABLE ONLY public.custom_order_templates ALTER COLUMN id SET DEFAULT nextval('public.custom_order_templates_id_seq'::regclass);

ALTER TABLE ONLY public.customer_addresses ALTER COLUMN id SET DEFAULT nextval('public.customer_addresses_id_seq'::regclass);

ALTER TABLE ONLY public.customer_credit_note_orders ALTER COLUMN id SET DEFAULT nextval('public.customer_credit_note_orders_id_seq'::regclass);

ALTER TABLE ONLY public.customer_credit_notes ALTER COLUMN id SET DEFAULT nextval('public.customer_credit_notes_id_seq'::regclass);

ALTER TABLE ONLY public.customer_debit_notes ALTER COLUMN id SET DEFAULT nextval('public.customer_debit_notes_id_seq'::regclass);

ALTER TABLE ONLY public.customer_invoice_attachments ALTER COLUMN id SET DEFAULT nextval('public.customer_invoice_attachments_id_seq'::regclass);

ALTER TABLE ONLY public.customer_invoice_items ALTER COLUMN id SET DEFAULT nextval('public.customer_invoice_items_id_seq'::regclass);

ALTER TABLE ONLY public.customer_invoice_orders ALTER COLUMN id SET DEFAULT nextval('public.customer_invoice_orders_id_seq'::regclass);

ALTER TABLE ONLY public.customer_invoice_preparations ALTER COLUMN id SET DEFAULT nextval('public.customer_invoice_preparations_id_seq'::regclass);

ALTER TABLE ONLY public.customer_invoice_revisions ALTER COLUMN id SET DEFAULT nextval('public.customer_invoice_revisions_id_seq'::regclass);

ALTER TABLE ONLY public.customer_invoice_stock_exemptions ALTER COLUMN id SET DEFAULT nextval('public.customer_invoice_stock_exemptions_id_seq'::regclass);

ALTER TABLE ONLY public.customer_invoices ALTER COLUMN id SET DEFAULT nextval('public.customer_invoices_id_seq'::regclass);

ALTER TABLE ONLY public.customer_payment_allocations ALTER COLUMN id SET DEFAULT nextval('public.customer_payment_allocations_id_seq'::regclass);

ALTER TABLE ONLY public.customer_payment_links ALTER COLUMN id SET DEFAULT nextval('public.customer_payment_links_id_seq'::regclass);

ALTER TABLE ONLY public.customer_payments ALTER COLUMN id SET DEFAULT nextval('public.customer_payments_id_seq'::regclass);

ALTER TABLE ONLY public.customer_portal_links ALTER COLUMN id SET DEFAULT nextval('public.customer_portal_links_id_seq'::regclass);

ALTER TABLE ONLY public.customer_portal_requests ALTER COLUMN id SET DEFAULT nextval('public.customer_portal_requests_id_seq'::regclass);

ALTER TABLE ONLY public.customer_portal_sessions ALTER COLUMN id SET DEFAULT nextval('public.customer_portal_sessions_id_seq'::regclass);

ALTER TABLE ONLY public.customers ALTER COLUMN id SET DEFAULT nextval('public.customers_id_seq'::regclass);

ALTER TABLE ONLY public.delivery_note_items ALTER COLUMN id SET DEFAULT nextval('public.delivery_note_items_id_seq'::regclass);

ALTER TABLE ONLY public.delivery_notes ALTER COLUMN id SET DEFAULT nextval('public.delivery_notes_id_seq'::regclass);

ALTER TABLE ONLY public.dismissed_notifications ALTER COLUMN id SET DEFAULT nextval('public.dismissed_notifications_id_seq'::regclass);

ALTER TABLE ONLY public.document_links ALTER COLUMN id SET DEFAULT nextval('public.document_links_id_seq'::regclass);

ALTER TABLE ONLY public.employee_advances ALTER COLUMN id SET DEFAULT nextval('public.employee_advances_id_seq'::regclass);

ALTER TABLE ONLY public.eosb_settlements ALTER COLUMN id SET DEFAULT nextval('public.eosb_settlements_id_seq'::regclass);

ALTER TABLE ONLY public.expense_branch_allocations ALTER COLUMN id SET DEFAULT nextval('public.expense_branch_allocations_id_seq'::regclass);

ALTER TABLE ONLY public.expense_prepaid_releases ALTER COLUMN id SET DEFAULT nextval('public.expense_prepaid_releases_id_seq'::regclass);

ALTER TABLE ONLY public.expense_types ALTER COLUMN id SET DEFAULT nextval('public.expense_types_id_seq'::regclass);

ALTER TABLE ONLY public.expenses ALTER COLUMN id SET DEFAULT nextval('public.expenses_id_seq'::regclass);

ALTER TABLE ONLY public.failed_jobs ALTER COLUMN id SET DEFAULT nextval('public.failed_jobs_id_seq'::regclass);

ALTER TABLE ONLY public.financial_corrections ALTER COLUMN id SET DEFAULT nextval('public.financial_corrections_id_seq'::regclass);

ALTER TABLE ONLY public.fixed_assets ALTER COLUMN id SET DEFAULT nextval('public.fixed_assets_id_seq'::regclass);

ALTER TABLE ONLY public.goods_receipt_note_items ALTER COLUMN id SET DEFAULT nextval('public.goods_receipt_note_items_id_seq'::regclass);

ALTER TABLE ONLY public.goods_receipt_notes ALTER COLUMN id SET DEFAULT nextval('public.goods_receipt_notes_id_seq'::regclass);

ALTER TABLE ONLY public.google_business_accounts ALTER COLUMN id SET DEFAULT nextval('public.google_business_accounts_id_seq'::regclass);

ALTER TABLE ONLY public.google_business_reviews ALTER COLUMN id SET DEFAULT nextval('public.google_business_reviews_id_seq'::regclass);

ALTER TABLE ONLY public.import_batches ALTER COLUMN id SET DEFAULT nextval('public.import_batches_id_seq'::regclass);

ALTER TABLE ONLY public.instagram_connections ALTER COLUMN id SET DEFAULT nextval('public.instagram_connections_id_seq'::regclass);

ALTER TABLE ONLY public.instagram_data_deletions ALTER COLUMN id SET DEFAULT nextval('public.instagram_data_deletions_id_seq'::regclass);

ALTER TABLE ONLY public.instagram_events ALTER COLUMN id SET DEFAULT nextval('public.instagram_events_id_seq'::regclass);

ALTER TABLE ONLY public.inventory_movements ALTER COLUMN id SET DEFAULT nextval('public.inventory_movements_id_seq'::regclass);

ALTER TABLE ONLY public.invoices ALTER COLUMN id SET DEFAULT nextval('public.invoices_id_seq'::regclass);

ALTER TABLE ONLY public.job_titles ALTER COLUMN id SET DEFAULT nextval('public.job_titles_id_seq'::regclass);

ALTER TABLE ONLY public.jobs ALTER COLUMN id SET DEFAULT nextval('public.jobs_id_seq'::regclass);

ALTER TABLE ONLY public.journal_entries ALTER COLUMN id SET DEFAULT nextval('public.journal_entries_id_seq'::regclass);

ALTER TABLE ONLY public.journal_lines ALTER COLUMN id SET DEFAULT nextval('public.journal_lines_id_seq'::regclass);

ALTER TABLE ONLY public.migrations ALTER COLUMN id SET DEFAULT nextval('public.migrations_id_seq'::regclass);

ALTER TABLE ONLY public.notification_states ALTER COLUMN id SET DEFAULT nextval('public.notification_states_id_seq'::regclass);

ALTER TABLE ONLY public.order_edits ALTER COLUMN id SET DEFAULT nextval('public.order_edits_id_seq'::regclass);

ALTER TABLE ONLY public.order_item_addons ALTER COLUMN id SET DEFAULT nextval('public.order_item_addons_id_seq'::regclass);

ALTER TABLE ONLY public.order_item_components ALTER COLUMN id SET DEFAULT nextval('public.order_item_components_id_seq'::regclass);

ALTER TABLE ONLY public.order_items ALTER COLUMN id SET DEFAULT nextval('public.order_items_id_seq'::regclass);

ALTER TABLE ONLY public.order_line_removal_links ALTER COLUMN id SET DEFAULT nextval('public.order_line_removal_links_id_seq'::regclass);

ALTER TABLE ONLY public.order_line_removals ALTER COLUMN id SET DEFAULT nextval('public.order_line_removals_id_seq'::regclass);

ALTER TABLE ONLY public.order_prep_checks ALTER COLUMN id SET DEFAULT nextval('public.order_prep_checks_id_seq'::regclass);

ALTER TABLE ONLY public.orders ALTER COLUMN id SET DEFAULT nextval('public.orders_id_seq'::regclass);

ALTER TABLE ONLY public.password_recovery_challenges ALTER COLUMN id SET DEFAULT nextval('public.password_recovery_challenges_id_seq'::regclass);

ALTER TABLE ONLY public.password_recovery_otps ALTER COLUMN id SET DEFAULT nextval('public.password_recovery_otps_id_seq'::regclass);

ALTER TABLE ONLY public.payment_gateways ALTER COLUMN id SET DEFAULT nextval('public.payment_gateways_id_seq'::regclass);

ALTER TABLE ONLY public.paymob_settlement_items ALTER COLUMN id SET DEFAULT nextval('public.paymob_settlement_items_id_seq'::regclass);

ALTER TABLE ONLY public.paymob_settlements ALTER COLUMN id SET DEFAULT nextval('public.paymob_settlements_id_seq'::regclass);

ALTER TABLE ONLY public.payroll_deductions ALTER COLUMN id SET DEFAULT nextval('public.payroll_deductions_id_seq'::regclass);

ALTER TABLE ONLY public.payroll_lines ALTER COLUMN id SET DEFAULT nextval('public.payroll_lines_id_seq'::regclass);

ALTER TABLE ONLY public.payroll_payments ALTER COLUMN id SET DEFAULT nextval('public.payroll_payments_id_seq'::regclass);

ALTER TABLE ONLY public.payroll_runs ALTER COLUMN id SET DEFAULT nextval('public.payroll_runs_id_seq'::regclass);

ALTER TABLE ONLY public.plan_policy_prices ALTER COLUMN id SET DEFAULT nextval('public.plan_policy_prices_id_seq'::regclass);

ALTER TABLE ONLY public.plan_price_locks ALTER COLUMN id SET DEFAULT nextval('public.plan_price_locks_id_seq'::regclass);

ALTER TABLE ONLY public.plans ALTER COLUMN id SET DEFAULT nextval('public.plans_id_seq'::regclass);

ALTER TABLE ONLY public.platform_attachments ALTER COLUMN id SET DEFAULT nextval('public.platform_attachments_id_seq'::regclass);

ALTER TABLE ONLY public.platform_document_template_versions ALTER COLUMN id SET DEFAULT nextval('public.platform_document_template_versions_id_seq'::regclass);

ALTER TABLE ONLY public.platform_document_templates ALTER COLUMN id SET DEFAULT nextval('public.platform_document_templates_id_seq'::regclass);

ALTER TABLE ONLY public.platform_documents ALTER COLUMN id SET DEFAULT nextval('public.platform_documents_id_seq'::regclass);

ALTER TABLE ONLY public.platform_invoice_sends ALTER COLUMN id SET DEFAULT nextval('public.platform_invoice_sends_id_seq'::regclass);

ALTER TABLE ONLY public.point_transactions ALTER COLUMN id SET DEFAULT nextval('public.point_transactions_id_seq'::regclass);

ALTER TABLE ONLY public.pos_devices ALTER COLUMN id SET DEFAULT nextval('public.pos_devices_id_seq'::regclass);

ALTER TABLE ONLY public.pos_peripherals ALTER COLUMN id SET DEFAULT nextval('public.pos_peripherals_id_seq'::regclass);

ALTER TABLE ONLY public.pos_till_tickets ALTER COLUMN id SET DEFAULT nextval('public.pos_till_tickets_id_seq'::regclass);

ALTER TABLE ONLY public.print_jobs ALTER COLUMN id SET DEFAULT nextval('public.print_jobs_id_seq'::regclass);

ALTER TABLE ONLY public.product_addons ALTER COLUMN id SET DEFAULT nextval('public.product_addons_id_seq'::regclass);

ALTER TABLE ONLY public.product_images ALTER COLUMN id SET DEFAULT nextval('public.product_images_id_seq'::regclass);

ALTER TABLE ONLY public.product_variants ALTER COLUMN id SET DEFAULT nextval('public.product_variants_id_seq'::regclass);

ALTER TABLE ONLY public.products ALTER COLUMN id SET DEFAULT nextval('public.products_id_seq'::regclass);

ALTER TABLE ONLY public.projects ALTER COLUMN id SET DEFAULT nextval('public.projects_id_seq'::regclass);

ALTER TABLE ONLY public.purchase_order_items ALTER COLUMN id SET DEFAULT nextval('public.purchase_order_items_id_seq'::regclass);

ALTER TABLE ONLY public.purchase_orders ALTER COLUMN id SET DEFAULT nextval('public.purchase_orders_id_seq'::regclass);

ALTER TABLE ONLY public.quotation_items ALTER COLUMN id SET DEFAULT nextval('public.quotation_items_id_seq'::regclass);

ALTER TABLE ONLY public.quotations ALTER COLUMN id SET DEFAULT nextval('public.quotations_id_seq'::regclass);

ALTER TABLE ONLY public.recipe_items ALTER COLUMN id SET DEFAULT nextval('public.recipe_items_id_seq'::regclass);

ALTER TABLE ONLY public.reviews ALTER COLUMN id SET DEFAULT nextval('public.reviews_id_seq'::regclass);

ALTER TABLE ONLY public.season_product ALTER COLUMN id SET DEFAULT nextval('public.season_product_id_seq'::regclass);

ALTER TABLE ONLY public.season_reminders ALTER COLUMN id SET DEFAULT nextval('public.season_reminders_id_seq'::regclass);

ALTER TABLE ONLY public.seasons ALTER COLUMN id SET DEFAULT nextval('public.seasons_id_seq'::regclass);

ALTER TABLE ONLY public.sectors ALTER COLUMN id SET DEFAULT nextval('public.sectors_id_seq'::regclass);

ALTER TABLE ONLY public.settings ALTER COLUMN id SET DEFAULT nextval('public.settings_id_seq'::regclass);

ALTER TABLE ONLY public.shift_movements ALTER COLUMN id SET DEFAULT nextval('public.shift_movements_id_seq'::regclass);

ALTER TABLE ONLY public.shifts ALTER COLUMN id SET DEFAULT nextval('public.shifts_id_seq'::regclass);

ALTER TABLE ONLY public.signup_request_documents ALTER COLUMN id SET DEFAULT nextval('public.signup_request_documents_id_seq'::regclass);

ALTER TABLE ONLY public.signup_request_sends ALTER COLUMN id SET DEFAULT nextval('public.signup_request_sends_id_seq'::regclass);

ALTER TABLE ONLY public.signup_requests ALTER COLUMN id SET DEFAULT nextval('public.signup_requests_id_seq'::regclass);

ALTER TABLE ONLY public.social_protection_rates ALTER COLUMN id SET DEFAULT nextval('public.social_protection_rates_id_seq'::regclass);

ALTER TABLE ONLY public.stock_adjustments ALTER COLUMN id SET DEFAULT nextval('public.stock_adjustments_id_seq'::regclass);

ALTER TABLE ONLY public.stock_count_covered_invoices ALTER COLUMN id SET DEFAULT nextval('public.stock_count_covered_invoices_id_seq'::regclass);

ALTER TABLE ONLY public.stock_count_lines ALTER COLUMN id SET DEFAULT nextval('public.stock_count_lines_id_seq'::regclass);

ALTER TABLE ONLY public.stock_counts ALTER COLUMN id SET DEFAULT nextval('public.stock_counts_id_seq'::regclass);

ALTER TABLE ONLY public.stock_transfers ALTER COLUMN id SET DEFAULT nextval('public.stock_transfers_id_seq'::regclass);

ALTER TABLE ONLY public.store_legal_versions ALTER COLUMN id SET DEFAULT nextval('public.store_legal_versions_id_seq'::regclass);

ALTER TABLE ONLY public.store_payment_intents ALTER COLUMN id SET DEFAULT nextval('public.store_payment_intents_id_seq'::regclass);

ALTER TABLE ONLY public.store_sites ALTER COLUMN id SET DEFAULT nextval('public.store_sites_id_seq'::regclass);

ALTER TABLE ONLY public.store_terms_versions ALTER COLUMN id SET DEFAULT nextval('public.store_terms_versions_id_seq'::regclass);

ALTER TABLE ONLY public.subscription_addon_plans ALTER COLUMN id SET DEFAULT nextval('public.subscription_addon_plans_id_seq'::regclass);

ALTER TABLE ONLY public.subscription_addon_sectors ALTER COLUMN id SET DEFAULT nextval('public.subscription_addon_sectors_id_seq'::regclass);

ALTER TABLE ONLY public.subscription_addons ALTER COLUMN id SET DEFAULT nextval('public.subscription_addons_id_seq'::regclass);

ALTER TABLE ONLY public.subscription_agreement_versions ALTER COLUMN id SET DEFAULT nextval('public.subscription_agreement_versions_id_seq'::regclass);

ALTER TABLE ONLY public.subscription_agreements ALTER COLUMN id SET DEFAULT nextval('public.subscription_agreements_id_seq'::regclass);

ALTER TABLE ONLY public.subscriptions ALTER COLUMN id SET DEFAULT nextval('public.subscriptions_id_seq'::regclass);

ALTER TABLE ONLY public.supplier_invoices ALTER COLUMN id SET DEFAULT nextval('public.supplier_invoices_id_seq'::regclass);

ALTER TABLE ONLY public.supplier_settlement_payment_lines ALTER COLUMN id SET DEFAULT nextval('public.supplier_settlement_payment_lines_id_seq'::regclass);

ALTER TABLE ONLY public.supplier_settlement_payments ALTER COLUMN id SET DEFAULT nextval('public.supplier_settlement_payments_id_seq'::regclass);

ALTER TABLE ONLY public.supplier_settlements ALTER COLUMN id SET DEFAULT nextval('public.supplier_settlements_id_seq'::regclass);

ALTER TABLE ONLY public.suppliers ALTER COLUMN id SET DEFAULT nextval('public.suppliers_id_seq'::regclass);

ALTER TABLE ONLY public.support_attachments ALTER COLUMN id SET DEFAULT nextval('public.support_attachments_id_seq'::regclass);

ALTER TABLE ONLY public.support_conversations ALTER COLUMN id SET DEFAULT nextval('public.support_conversations_id_seq'::regclass);

ALTER TABLE ONLY public.support_messages ALTER COLUMN id SET DEFAULT nextval('public.support_messages_id_seq'::regclass);

ALTER TABLE ONLY public.support_reads ALTER COLUMN id SET DEFAULT nextval('public.support_reads_id_seq'::regclass);

ALTER TABLE ONLY public.transactions ALTER COLUMN id SET DEFAULT nextval('public.transactions_id_seq'::regclass);

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);

ALTER TABLE ONLY public.website_domains ALTER COLUMN id SET DEFAULT nextval('public.website_domains_id_seq'::regclass);

ALTER TABLE ONLY public.website_pages ALTER COLUMN id SET DEFAULT nextval('public.website_pages_id_seq'::regclass);

ALTER TABLE ONLY public.website_sections ALTER COLUMN id SET DEFAULT nextval('public.website_sections_id_seq'::regclass);

ALTER TABLE ONLY public.website_versions ALTER COLUMN id SET DEFAULT nextval('public.website_versions_id_seq'::regclass);

ALTER TABLE ONLY public.websites ALTER COLUMN id SET DEFAULT nextval('public.websites_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_billing_events ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_billing_events_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_billing_trials ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_billing_trials_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_billings ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_billings_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_campaign_recipients ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_campaign_recipients_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_campaign_templates ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_campaign_templates_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_campaigns ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_campaigns_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_chat_attachments ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_chat_attachments_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_chat_messages ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_chat_messages_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_chat_reads ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_chat_reads_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_chats ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_chats_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_client_links ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_client_links_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_connections ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_connections_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_contacts ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_contacts_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_flow_runs ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_flow_runs_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_flows ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_flows_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_inbound_messages ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_inbound_messages_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_message_packs ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_message_packs_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_message_prices ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_message_prices_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_messages ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_messages_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_optouts ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_optouts_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_order_sessions ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_order_sessions_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_sender_adoptions ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_sender_adoptions_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_template_mappings ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_template_mappings_id_seq'::regclass);

ALTER TABLE ONLY public.whatsapp_usage_periods ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_usage_periods_id_seq'::regclass);

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_business_id_code_unique UNIQUE (business_id, code);

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.activity_logs
    ADD CONSTRAINT activity_logs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.addon_orders
    ADD CONSTRAINT addon_orders_open_key_unique UNIQUE (open_key);

ALTER TABLE ONLY public.addon_orders
    ADD CONSTRAINT addon_orders_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.subscription_addon_sectors
    ADD CONSTRAINT addon_sector_unique UNIQUE (subscription_addon_id, sector_id);

ALTER TABLE ONLY public.addons
    ADD CONSTRAINT addons_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.bank_accounts
    ADD CONSTRAINT bank_accounts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.bank_statement_lines
    ADD CONSTRAINT bank_statement_lines_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.boutique_invoice_lines
    ADD CONSTRAINT bil_item_piece_unique UNIQUE (customer_invoice_item_id, piece_key);

ALTER TABLE ONLY public.bio_handles
    ADD CONSTRAINT bio_handles_handle_unique UNIQUE (handle);

ALTER TABLE ONLY public.bio_handles
    ADD CONSTRAINT bio_handles_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.bio_pages
    ADD CONSTRAINT bio_pages_business_id_unique UNIQUE (business_id);

ALTER TABLE ONLY public.bio_pages
    ADD CONSTRAINT bio_pages_handle_unique UNIQUE (handle);

ALTER TABLE ONLY public.bio_pages
    ADD CONSTRAINT bio_pages_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.bio_versions
    ADD CONSTRAINT bio_versions_page_number_unique UNIQUE (bio_page_id, number);

ALTER TABLE ONLY public.bio_versions
    ADD CONSTRAINT bio_versions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.bio_visits
    ADD CONSTRAINT bio_visits_pkey PRIMARY KEY (business_id, day, kind, key);

ALTER TABLE ONLY public.boutique_invoice_returns
    ADD CONSTRAINT bir_note_line_unique UNIQUE (customer_credit_note_id, boutique_invoice_line_id);

ALTER TABLE ONLY public.boutique_classifications
    ADD CONSTRAINT boutique_classifications_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.boutique_component_dues
    ADD CONSTRAINT boutique_component_dues_live_key_unique UNIQUE (live_key);

ALTER TABLE ONLY public.boutique_component_dues
    ADD CONSTRAINT boutique_component_dues_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.boutique_component_dues
    ADD CONSTRAINT boutique_component_dues_reverses_id_unique UNIQUE (reverses_id);

ALTER TABLE ONLY public.boutique_credit_offsets
    ADD CONSTRAINT boutique_credit_offsets_credit_id_boutique_settlement_id_unique UNIQUE (credit_id, boutique_settlement_id);

ALTER TABLE ONLY public.boutique_credit_offsets
    ADD CONSTRAINT boutique_credit_offsets_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.boutique_invoice_lines
    ADD CONSTRAINT boutique_invoice_lines_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.boutique_invoice_returns
    ADD CONSTRAINT boutique_invoice_returns_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.boutique_piece_checks
    ADD CONSTRAINT boutique_piece_checks_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.boutique_price_agreement_endings
    ADD CONSTRAINT boutique_price_agreement_endings_boutique_price_agreement_id_un UNIQUE (boutique_price_agreement_id);

ALTER TABLE ONLY public.boutique_price_agreement_endings
    ADD CONSTRAINT boutique_price_agreement_endings_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.boutique_price_agreements
    ADD CONSTRAINT boutique_price_agreements_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.boutique_return_nettings
    ADD CONSTRAINT boutique_return_nettings_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.boutique_return_recoveries
    ADD CONSTRAINT boutique_return_recoveries_boutique_return_id_boutique_settleme UNIQUE (boutique_return_id, boutique_settlement_id);

ALTER TABLE ONLY public.boutique_return_recoveries
    ADD CONSTRAINT boutique_return_recoveries_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.boutique_returns
    ADD CONSTRAINT boutique_returns_origin_key_unique UNIQUE (origin_key);

ALTER TABLE ONLY public.boutique_returns
    ADD CONSTRAINT boutique_returns_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.boutique_settlements
    ADD CONSTRAINT boutique_settlements_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.boutique_sheet_holds
    ADD CONSTRAINT boutique_sheet_holds_live_key_unique UNIQUE (live_key);

ALTER TABLE ONLY public.boutique_sheet_holds
    ADD CONSTRAINT boutique_sheet_holds_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.boutique_sheet_payments
    ADD CONSTRAINT boutique_sheet_payments_expense_id_unique UNIQUE (expense_id);

ALTER TABLE ONLY public.boutique_sheet_payments
    ADD CONSTRAINT boutique_sheet_payments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.boutiques
    ADD CONSTRAINT boutiques_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.branch_google_places
    ADD CONSTRAINT branch_google_places_branch_id_unique UNIQUE (branch_id);

ALTER TABLE ONLY public.branch_google_places
    ADD CONSTRAINT branch_google_places_gbp_location_unique UNIQUE (gbp_location);

ALTER TABLE ONLY public.branch_google_places
    ADD CONSTRAINT branch_google_places_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.branch_operation_events
    ADD CONSTRAINT branch_operation_events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.branch_stocks
    ADD CONSTRAINT branch_stocks_branch_id_product_id_unique UNIQUE (branch_id, product_id);

ALTER TABLE ONLY public.branch_stocks
    ADD CONSTRAINT branch_stocks_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.branch_supply_request_lines
    ADD CONSTRAINT branch_supply_request_lines_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.branch_supply_requests
    ADD CONSTRAINT branch_supply_requests_business_id_client_key_unique UNIQUE (business_id, client_key);

ALTER TABLE ONLY public.branch_supply_requests
    ADD CONSTRAINT branch_supply_requests_business_id_number_unique UNIQUE (business_id, number);

ALTER TABLE ONLY public.branch_supply_requests
    ADD CONSTRAINT branch_supply_requests_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.branch_transfer_lines
    ADD CONSTRAINT branch_transfer_lines_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.branch_transfers
    ADD CONSTRAINT branch_transfers_business_id_client_key_unique UNIQUE (business_id, client_key);

ALTER TABLE ONLY public.branch_transfers
    ADD CONSTRAINT branch_transfers_business_id_number_unique UNIQUE (business_id, number);

ALTER TABLE ONLY public.branch_transfers
    ADD CONSTRAINT branch_transfers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.branch_user
    ADD CONSTRAINT branch_user_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.branch_user
    ADD CONSTRAINT branch_user_user_id_branch_id_unique UNIQUE (user_id, branch_id);

ALTER TABLE ONLY public.branches
    ADD CONSTRAINT branches_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.boutique_return_nettings
    ADD CONSTRAINT brn_note_item_condition_unique UNIQUE (customer_credit_note_id, order_item_id, condition);

ALTER TABLE ONLY public.business_addons
    ADD CONSTRAINT business_addons_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.business_archives
    ADD CONSTRAINT business_archives_business_id_archive_type_period_start_unique UNIQUE (business_id, archive_type, period_start);

ALTER TABLE ONLY public.business_archives
    ADD CONSTRAINT business_archives_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.business_purges
    ADD CONSTRAINT business_purges_business_id_unique UNIQUE (business_id);

ALTER TABLE ONLY public.business_purges
    ADD CONSTRAINT business_purges_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.business_sectors
    ADD CONSTRAINT business_sectors_business_id_sector_id_unique UNIQUE (business_id, sector_id);

ALTER TABLE ONLY public.business_sectors
    ADD CONSTRAINT business_sectors_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.businesses
    ADD CONSTRAINT businesses_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.businesses
    ADD CONSTRAINT businesses_site_slug_unique UNIQUE (site_slug);

ALTER TABLE ONLY public.cache_locks
    ADD CONSTRAINT cache_locks_pkey PRIMARY KEY (key);

ALTER TABLE ONLY public.cache
    ADD CONSTRAINT cache_pkey PRIMARY KEY (key);

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.channel_automation_runs
    ADD CONSTRAINT channel_automation_runs_business_id_source_key_unique UNIQUE (business_id, source_key);

ALTER TABLE ONLY public.channel_automation_runs
    ADD CONSTRAINT channel_automation_runs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.channel_automations
    ADD CONSTRAINT channel_automations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_invoice_revisions
    ADD CONSTRAINT cir_edit_token_unique UNIQUE (business_id, edit_token);

ALTER TABLE ONLY public.customer_invoice_revisions
    ADD CONSTRAINT cir_invoice_revision_unique UNIQUE (customer_invoice_id, revision);

ALTER TABLE ONLY public.coupon_redemptions
    ADD CONSTRAINT coupon_redemptions_order_id_unique UNIQUE (order_id);

ALTER TABLE ONLY public.coupon_redemptions
    ADD CONSTRAINT coupon_redemptions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.coupon_redemptions
    ADD CONSTRAINT coupon_redemptions_store_payment_intent_id_unique UNIQUE (store_payment_intent_id);

ALTER TABLE ONLY public.coupons
    ADD CONSTRAINT coupons_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.crm_ai_feedback
    ADD CONSTRAINT crm_ai_feedback_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.crm_attachments
    ADD CONSTRAINT crm_attachments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.crm_leads
    ADD CONSTRAINT crm_leads_phone_unique UNIQUE (phone);

ALTER TABLE ONLY public.crm_leads
    ADD CONSTRAINT crm_leads_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.crm_messages
    ADD CONSTRAINT crm_messages_external_message_id_unique UNIQUE (external_message_id);

ALTER TABLE ONLY public.crm_messages
    ADD CONSTRAINT crm_messages_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.crm_notes
    ADD CONSTRAINT crm_notes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.crm_reads
    ADD CONSTRAINT crm_reads_lead_id_user_id_unique UNIQUE (lead_id, user_id);

ALTER TABLE ONLY public.crm_reads
    ADD CONSTRAINT crm_reads_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.crm_stage_events
    ADD CONSTRAINT crm_stage_events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.crm_tasks
    ADD CONSTRAINT crm_tasks_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.crm_website_inquiry_reads
    ADD CONSTRAINT crm_website_inquiry_reads_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.crm_website_inquiry_reads
    ADD CONSTRAINT crm_website_inquiry_reads_user_id_lead_id_unique UNIQUE (user_id, lead_id);

ALTER TABLE ONLY public.currencies
    ADD CONSTRAINT currencies_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.custom_alerts
    ADD CONSTRAINT custom_alerts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.custom_order_field_options
    ADD CONSTRAINT custom_order_field_options_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.custom_order_fields
    ADD CONSTRAINT custom_order_fields_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.custom_order_templates
    ADD CONSTRAINT custom_order_templates_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_addresses
    ADD CONSTRAINT customer_addresses_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_credit_note_orders
    ADD CONSTRAINT customer_credit_note_orders_customer_credit_note_id_unique UNIQUE (customer_credit_note_id);

ALTER TABLE ONLY public.customer_credit_note_orders
    ADD CONSTRAINT customer_credit_note_orders_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_credit_notes
    ADD CONSTRAINT customer_credit_notes_business_id_number_unique UNIQUE (business_id, number);

ALTER TABLE ONLY public.customer_credit_notes
    ADD CONSTRAINT customer_credit_notes_business_id_request_key_unique UNIQUE (business_id, request_key);

ALTER TABLE ONLY public.customer_credit_notes
    ADD CONSTRAINT customer_credit_notes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_debit_notes
    ADD CONSTRAINT customer_debit_notes_business_id_number_unique UNIQUE (business_id, number);

ALTER TABLE ONLY public.customer_debit_notes
    ADD CONSTRAINT customer_debit_notes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_invoice_attachments
    ADD CONSTRAINT customer_invoice_attachments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_invoice_items
    ADD CONSTRAINT customer_invoice_items_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_invoice_orders
    ADD CONSTRAINT customer_invoice_orders_customer_invoice_id_order_id_unique UNIQUE (customer_invoice_id, order_id);

ALTER TABLE ONLY public.customer_invoice_orders
    ADD CONSTRAINT customer_invoice_orders_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_invoice_preparations
    ADD CONSTRAINT customer_invoice_preparations_customer_invoice_id_unique UNIQUE (customer_invoice_id);

ALTER TABLE ONLY public.customer_invoice_preparations
    ADD CONSTRAINT customer_invoice_preparations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_invoice_revisions
    ADD CONSTRAINT customer_invoice_revisions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_invoice_stock_exemptions
    ADD CONSTRAINT customer_invoice_stock_exemptions_customer_invoice_id_item_id_p UNIQUE (customer_invoice_id, item_id, product_id);

ALTER TABLE ONLY public.customer_invoice_stock_exemptions
    ADD CONSTRAINT customer_invoice_stock_exemptions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_invoices
    ADD CONSTRAINT customer_invoices_business_id_number_unique UNIQUE (business_id, number);

ALTER TABLE ONLY public.customer_invoices
    ADD CONSTRAINT customer_invoices_form_token_unique UNIQUE (business_id, form_token);

ALTER TABLE ONLY public.customer_invoices
    ADD CONSTRAINT customer_invoices_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_payment_allocations
    ADD CONSTRAINT customer_payment_allocations_customer_payment_id_customer_invoi UNIQUE (customer_payment_id, customer_invoice_id);

ALTER TABLE ONLY public.customer_payment_allocations
    ADD CONSTRAINT customer_payment_allocations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_payment_links
    ADD CONSTRAINT customer_payment_links_customer_payment_id_unique UNIQUE (customer_payment_id);

ALTER TABLE ONLY public.customer_payment_links
    ADD CONSTRAINT customer_payment_links_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_payment_links
    ADD CONSTRAINT customer_payment_links_provider_transaction_id_unique UNIQUE (provider_transaction_id);

ALTER TABLE ONLY public.customer_payment_links
    ADD CONSTRAINT customer_payment_links_reference_unique UNIQUE (reference);

ALTER TABLE ONLY public.customer_payments
    ADD CONSTRAINT customer_payments_business_id_number_unique UNIQUE (business_id, number);

ALTER TABLE ONLY public.customer_payments
    ADD CONSTRAINT customer_payments_business_id_request_key_unique UNIQUE (business_id, request_key);

ALTER TABLE ONLY public.customer_payments
    ADD CONSTRAINT customer_payments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_portal_links
    ADD CONSTRAINT customer_portal_links_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_portal_links
    ADD CONSTRAINT customer_portal_links_token_hash_unique UNIQUE (token_hash);

ALTER TABLE ONLY public.customer_portal_requests
    ADD CONSTRAINT customer_portal_requests_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_portal_requests
    ADD CONSTRAINT customer_portal_requests_token_hash_unique UNIQUE (token_hash);

ALTER TABLE ONLY public.customer_portal_sessions
    ADD CONSTRAINT customer_portal_sessions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_portal_sessions
    ADD CONSTRAINT customer_portal_sessions_token_hash_unique UNIQUE (token_hash);

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT customers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.delivery_note_items
    ADD CONSTRAINT delivery_note_items_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.delivery_notes
    ADD CONSTRAINT delivery_notes_business_id_number_unique UNIQUE (business_id, number);

ALTER TABLE ONLY public.delivery_notes
    ADD CONSTRAINT delivery_notes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.dismissed_notifications
    ADD CONSTRAINT dismissed_notifications_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.dismissed_notifications
    ADD CONSTRAINT dismissed_notifications_user_id_notif_key_unique UNIQUE (user_id, notif_key);

ALTER TABLE ONLY public.document_links
    ADD CONSTRAINT document_links_linkable_type_linkable_id_unique UNIQUE (linkable_type, linkable_id);

ALTER TABLE ONLY public.document_links
    ADD CONSTRAINT document_links_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.document_links
    ADD CONSTRAINT document_links_token_unique UNIQUE (token);

ALTER TABLE ONLY public.employee_advances
    ADD CONSTRAINT employee_advances_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.eosb_settlements
    ADD CONSTRAINT eosb_settlements_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.expense_branch_allocations
    ADD CONSTRAINT expense_branch_allocations_expense_id_branch_id_unique UNIQUE (expense_id, branch_id);

ALTER TABLE ONLY public.expense_branch_allocations
    ADD CONSTRAINT expense_branch_allocations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.expense_prepaid_releases
    ADD CONSTRAINT expense_prepaid_releases_expense_id_month_unique UNIQUE (expense_id, month);

ALTER TABLE ONLY public.expense_prepaid_releases
    ADD CONSTRAINT expense_prepaid_releases_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.expense_types
    ADD CONSTRAINT expense_types_business_id_name_unique UNIQUE (business_id, name);

ALTER TABLE ONLY public.expense_types
    ADD CONSTRAINT expense_types_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_business_id_request_key_unique UNIQUE (business_id, request_key);

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_payroll_key_unique UNIQUE (payroll_key);

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.failed_jobs
    ADD CONSTRAINT failed_jobs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.failed_jobs
    ADD CONSTRAINT failed_jobs_uuid_unique UNIQUE (uuid);

ALTER TABLE ONLY public.financial_corrections
    ADD CONSTRAINT fc_edit_token_unique UNIQUE (business_id, edit_token);

ALTER TABLE ONLY public.financial_corrections
    ADD CONSTRAINT financial_corrections_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.fixed_assets
    ADD CONSTRAINT fixed_assets_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.goods_receipt_note_items
    ADD CONSTRAINT goods_receipt_note_items_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.goods_receipt_notes
    ADD CONSTRAINT goods_receipt_notes_business_id_number_unique UNIQUE (business_id, number);

ALTER TABLE ONLY public.goods_receipt_notes
    ADD CONSTRAINT goods_receipt_notes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.google_business_accounts
    ADD CONSTRAINT google_business_accounts_business_id_unique UNIQUE (business_id);

ALTER TABLE ONLY public.google_business_accounts
    ADD CONSTRAINT google_business_accounts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.google_business_reviews
    ADD CONSTRAINT google_business_reviews_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.google_business_reviews
    ADD CONSTRAINT google_business_reviews_review_id_unique UNIQUE (review_id);

ALTER TABLE ONLY public.import_batches
    ADD CONSTRAINT import_batches_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.instagram_connections
    ADD CONSTRAINT instagram_connections_business_id_unique UNIQUE (business_id);

ALTER TABLE ONLY public.instagram_connections
    ADD CONSTRAINT instagram_connections_ig_user_id_unique UNIQUE (ig_user_id);

ALTER TABLE ONLY public.instagram_connections
    ADD CONSTRAINT instagram_connections_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.instagram_data_deletions
    ADD CONSTRAINT instagram_data_deletions_confirmation_code_unique UNIQUE (confirmation_code);

ALTER TABLE ONLY public.instagram_data_deletions
    ADD CONSTRAINT instagram_data_deletions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.instagram_events
    ADD CONSTRAINT instagram_events_business_id_event_key_unique UNIQUE (business_id, event_key);

ALTER TABLE ONLY public.instagram_events
    ADD CONSTRAINT instagram_events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.inventory_movements
    ADD CONSTRAINT inventory_movements_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_share_token_hash_unique UNIQUE (share_token_hash);

ALTER TABLE ONLY public.job_batches
    ADD CONSTRAINT job_batches_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.job_titles
    ADD CONSTRAINT job_titles_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.jobs
    ADD CONSTRAINT jobs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.journal_entries
    ADD CONSTRAINT journal_entries_business_id_number_unique UNIQUE (business_id, number);

ALTER TABLE ONLY public.journal_entries
    ADD CONSTRAINT journal_entries_business_id_request_key_unique UNIQUE (business_id, request_key);

ALTER TABLE ONLY public.journal_entries
    ADD CONSTRAINT journal_entries_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.journal_lines
    ADD CONSTRAINT journal_lines_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.migrations
    ADD CONSTRAINT migrations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.notification_states
    ADD CONSTRAINT notification_states_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.notification_states
    ADD CONSTRAINT notification_states_user_id_notif_key_cycle_unique UNIQUE (user_id, notif_key, cycle);

ALTER TABLE ONLY public.order_edits
    ADD CONSTRAINT order_edits_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.order_item_addons
    ADD CONSTRAINT order_item_addons_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.order_item_components
    ADD CONSTRAINT order_item_components_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.order_line_removal_links
    ADD CONSTRAINT order_line_removal_links_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.order_line_removals
    ADD CONSTRAINT order_line_removals_business_id_removed_table_removed_id_unique UNIQUE (business_id, removed_table, removed_id);

ALTER TABLE ONLY public.order_line_removals
    ADD CONSTRAINT order_line_removals_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.order_prep_checks
    ADD CONSTRAINT order_prep_checks_order_id_key_unique UNIQUE (order_id, key);

ALTER TABLE ONLY public.order_prep_checks
    ADD CONSTRAINT order_prep_checks_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_business_client_uuid_unique UNIQUE (business_id, client_uuid);

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_business_number_unique UNIQUE (business_id, number);

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_review_token_unique UNIQUE (review_token);

ALTER TABLE ONLY public.password_recovery_challenges
    ADD CONSTRAINT password_recovery_challenges_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.password_recovery_challenges
    ADD CONSTRAINT password_recovery_challenges_token_unique UNIQUE (token);

ALTER TABLE ONLY public.password_recovery_otps
    ADD CONSTRAINT password_recovery_otps_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_pkey PRIMARY KEY (email);

ALTER TABLE ONLY public.payment_gateways
    ADD CONSTRAINT payment_gateways_business_id_provider_unique UNIQUE (business_id, provider);

ALTER TABLE ONLY public.payment_gateways
    ADD CONSTRAINT payment_gateways_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.paymob_settlement_items
    ADD CONSTRAINT paymob_settlement_items_customer_payment_link_id_unique UNIQUE (customer_payment_link_id);

ALTER TABLE ONLY public.paymob_settlement_items
    ADD CONSTRAINT paymob_settlement_items_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.paymob_settlement_items
    ADD CONSTRAINT paymob_settlement_items_store_payment_intent_id_unique UNIQUE (store_payment_intent_id);

ALTER TABLE ONLY public.paymob_settlements
    ADD CONSTRAINT paymob_settlements_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.payroll_deductions
    ADD CONSTRAINT payroll_deductions_payroll_line_id_employee_advance_id_unique UNIQUE (payroll_line_id, employee_advance_id);

ALTER TABLE ONLY public.payroll_deductions
    ADD CONSTRAINT payroll_deductions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.payroll_lines
    ADD CONSTRAINT payroll_lines_payroll_run_id_user_id_unique UNIQUE (payroll_run_id, user_id);

ALTER TABLE ONLY public.payroll_lines
    ADD CONSTRAINT payroll_lines_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.payroll_payments
    ADD CONSTRAINT payroll_payments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.payroll_runs
    ADD CONSTRAINT payroll_runs_business_id_number_unique UNIQUE (business_id, number);

ALTER TABLE ONLY public.payroll_runs
    ADD CONSTRAINT payroll_runs_business_id_period_unique UNIQUE (business_id, period);

ALTER TABLE ONLY public.payroll_runs
    ADD CONSTRAINT payroll_runs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.plan_policy_prices
    ADD CONSTRAINT plan_policy_prices_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.plan_policy_prices
    ADD CONSTRAINT plan_policy_prices_plan_id_policy_unique UNIQUE (plan_id, policy);

ALTER TABLE ONLY public.plan_price_locks
    ADD CONSTRAINT plan_price_locks_business_id_plan_id_unique UNIQUE (business_id, plan_id);

ALTER TABLE ONLY public.plan_price_locks
    ADD CONSTRAINT plan_price_locks_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.plans
    ADD CONSTRAINT plans_code_unique UNIQUE (code);

ALTER TABLE ONLY public.plans
    ADD CONSTRAINT plans_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.platform_attachments
    ADD CONSTRAINT platform_attachments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.platform_document_template_versions
    ADD CONSTRAINT platform_document_template_versions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.platform_document_template_versions
    ADD CONSTRAINT platform_document_template_versions_template_id_version_unique UNIQUE (template_id, version);

ALTER TABLE ONLY public.platform_document_templates
    ADD CONSTRAINT platform_document_templates_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.platform_document_templates
    ADD CONSTRAINT platform_document_templates_seed_key_unique UNIQUE (seed_key);

ALTER TABLE ONLY public.platform_document_templates
    ADD CONSTRAINT platform_document_templates_service_code_unique UNIQUE (service_code);

ALTER TABLE ONLY public.platform_documents
    ADD CONSTRAINT platform_documents_number_unique UNIQUE (number);

ALTER TABLE ONLY public.platform_documents
    ADD CONSTRAINT platform_documents_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.platform_documents
    ADD CONSTRAINT platform_documents_token_hash_unique UNIQUE (token_hash);

ALTER TABLE ONLY public.platform_documents
    ADD CONSTRAINT platform_documents_token_unique UNIQUE (token);

ALTER TABLE ONLY public.platform_invoice_sends
    ADD CONSTRAINT platform_invoice_sends_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.point_transactions
    ADD CONSTRAINT point_transactions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.point_transactions
    ADD CONSTRAINT point_transactions_source_key_unique UNIQUE (source_key);

ALTER TABLE ONLY public.pos_devices
    ADD CONSTRAINT pos_devices_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.pos_devices
    ADD CONSTRAINT pos_devices_token_hash_unique UNIQUE (token_hash);

ALTER TABLE ONLY public.pos_peripherals
    ADD CONSTRAINT pos_peripherals_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.pos_till_tickets
    ADD CONSTRAINT pos_till_tickets_nonce_unique UNIQUE (nonce);

ALTER TABLE ONLY public.pos_till_tickets
    ADD CONSTRAINT pos_till_tickets_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.print_jobs
    ADD CONSTRAINT print_jobs_dedupe_key_unique UNIQUE (dedupe_key);

ALTER TABLE ONLY public.print_jobs
    ADD CONSTRAINT print_jobs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.product_addons
    ADD CONSTRAINT product_addons_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.product_addons
    ADD CONSTRAINT product_addons_product_id_addon_id_unique UNIQUE (product_id, addon_id);

ALTER TABLE ONLY public.product_images
    ADD CONSTRAINT product_images_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.product_variants
    ADD CONSTRAINT product_variants_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_business_id_number_unique UNIQUE (business_id, number);

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.purchase_order_items
    ADD CONSTRAINT purchase_order_items_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_business_id_form_token_unique UNIQUE (business_id, form_token);

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.quotation_items
    ADD CONSTRAINT quotation_items_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.quotations
    ADD CONSTRAINT quotations_business_id_number_unique UNIQUE (business_id, number);

ALTER TABLE ONLY public.quotations
    ADD CONSTRAINT quotations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.recipe_items
    ADD CONSTRAINT recipe_items_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_order_item_id_unique UNIQUE (order_item_id);

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.season_product
    ADD CONSTRAINT season_product_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.season_product
    ADD CONSTRAINT season_product_season_id_product_id_unique UNIQUE (season_id, product_id);

ALTER TABLE ONLY public.season_reminders
    ADD CONSTRAINT season_reminders_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.seasons
    ADD CONSTRAINT seasons_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.sectors
    ADD CONSTRAINT sectors_code_unique UNIQUE (code);

ALTER TABLE ONLY public.sectors
    ADD CONSTRAINT sectors_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.settings
    ADD CONSTRAINT settings_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.shift_movements
    ADD CONSTRAINT shift_movements_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.shifts
    ADD CONSTRAINT shifts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.signup_request_documents
    ADD CONSTRAINT signup_request_documents_number_unique UNIQUE (number);

ALTER TABLE ONLY public.signup_request_documents
    ADD CONSTRAINT signup_request_documents_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.signup_request_documents
    ADD CONSTRAINT signup_request_documents_signup_request_id_revision_unique UNIQUE (signup_request_id, revision);

ALTER TABLE ONLY public.signup_request_documents
    ADD CONSTRAINT signup_request_documents_token_hash_unique UNIQUE (token_hash);

ALTER TABLE ONLY public.signup_request_sends
    ADD CONSTRAINT signup_request_sends_idempotency_key_unique UNIQUE (idempotency_key);

ALTER TABLE ONLY public.signup_request_sends
    ADD CONSTRAINT signup_request_sends_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.signup_requests
    ADD CONSTRAINT signup_requests_business_id_unique UNIQUE (business_id);

ALTER TABLE ONLY public.signup_requests
    ADD CONSTRAINT signup_requests_client_key_unique UNIQUE (client_key);

ALTER TABLE ONLY public.signup_requests
    ADD CONSTRAINT signup_requests_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.signup_requests
    ADD CONSTRAINT signup_requests_ref_unique UNIQUE (ref);

ALTER TABLE ONLY public.social_protection_rates
    ADD CONSTRAINT social_protection_rates_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.stock_adjustments
    ADD CONSTRAINT stock_adjustments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.stock_count_covered_invoices
    ADD CONSTRAINT stock_count_covered_invoices_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.stock_count_covered_invoices
    ADD CONSTRAINT stock_count_covered_once UNIQUE (stock_count_id, customer_invoice_id, product_id);

ALTER TABLE ONLY public.stock_count_lines
    ADD CONSTRAINT stock_count_lines_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.stock_count_lines
    ADD CONSTRAINT stock_count_lines_stock_count_id_product_id_unique UNIQUE (stock_count_id, product_id);

ALTER TABLE ONLY public.stock_counts
    ADD CONSTRAINT stock_counts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.stock_transfers
    ADD CONSTRAINT stock_transfers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.store_legal_versions
    ADD CONSTRAINT store_legal_versions_business_id_kind_version_unique UNIQUE (business_id, kind, version);

ALTER TABLE ONLY public.store_legal_versions
    ADD CONSTRAINT store_legal_versions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.store_payment_intents
    ADD CONSTRAINT store_payment_intents_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.store_payment_intents
    ADD CONSTRAINT store_payment_intents_provider_refund_id_unique UNIQUE (provider_refund_id);

ALTER TABLE ONLY public.store_payment_intents
    ADD CONSTRAINT store_payment_intents_provider_transaction_id_unique UNIQUE (provider_transaction_id);

ALTER TABLE ONLY public.store_payment_intents
    ADD CONSTRAINT store_payment_intents_reference_unique UNIQUE (reference);

ALTER TABLE ONLY public.store_sites
    ADD CONSTRAINT store_sites_business_id_unique UNIQUE (business_id);

ALTER TABLE ONLY public.store_sites
    ADD CONSTRAINT store_sites_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.store_terms_versions
    ADD CONSTRAINT store_terms_versions_business_id_version_unique UNIQUE (business_id, version);

ALTER TABLE ONLY public.store_terms_versions
    ADD CONSTRAINT store_terms_versions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.subscription_addon_plans
    ADD CONSTRAINT subscription_addon_plans_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.subscription_addon_plans
    ADD CONSTRAINT subscription_addon_plans_subscription_addon_id_plan_id_unique UNIQUE (subscription_addon_id, plan_id);

ALTER TABLE ONLY public.subscription_addon_sectors
    ADD CONSTRAINT subscription_addon_sectors_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.subscription_addons
    ADD CONSTRAINT subscription_addons_code_unique UNIQUE (code);

ALTER TABLE ONLY public.subscription_addons
    ADD CONSTRAINT subscription_addons_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.subscription_agreement_versions
    ADD CONSTRAINT subscription_agreement_versions_agreement_id_version_unique UNIQUE (agreement_id, version);

ALTER TABLE ONLY public.subscription_agreement_versions
    ADD CONSTRAINT subscription_agreement_versions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.subscription_agreements
    ADD CONSTRAINT subscription_agreements_business_id_unique UNIQUE (business_id);

ALTER TABLE ONLY public.subscription_agreements
    ADD CONSTRAINT subscription_agreements_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_invoice_id_unique UNIQUE (invoice_id);

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.supplier_invoices
    ADD CONSTRAINT supplier_invoices_business_id_supplier_id_supplier_ref_unique UNIQUE (business_id, supplier_id, supplier_ref);

ALTER TABLE ONLY public.supplier_invoices
    ADD CONSTRAINT supplier_invoices_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.supplier_settlement_payment_lines
    ADD CONSTRAINT supplier_settlement_payment_lines_journal_entry_id_unique UNIQUE (journal_entry_id);

ALTER TABLE ONLY public.supplier_settlement_payment_lines
    ADD CONSTRAINT supplier_settlement_payment_lines_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.supplier_settlement_payments
    ADD CONSTRAINT supplier_settlement_payments_business_id_request_key_unique UNIQUE (business_id, request_key);

ALTER TABLE ONLY public.supplier_settlement_payments
    ADD CONSTRAINT supplier_settlement_payments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.supplier_settlements
    ADD CONSTRAINT supplier_settlements_business_id_month_sequence_unique UNIQUE (business_id, month, sequence);

ALTER TABLE ONLY public.supplier_settlements
    ADD CONSTRAINT supplier_settlements_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.suppliers
    ADD CONSTRAINT suppliers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.support_attachments
    ADD CONSTRAINT support_attachments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.support_conversations
    ADD CONSTRAINT support_conversations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.support_conversations
    ADD CONSTRAINT support_conversations_reference_unique UNIQUE (reference);

ALTER TABLE ONLY public.support_messages
    ADD CONSTRAINT support_messages_external_message_id_unique UNIQUE (external_message_id);

ALTER TABLE ONLY public.support_messages
    ADD CONSTRAINT support_messages_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.support_reads
    ADD CONSTRAINT support_reads_conversation_id_user_id_unique UNIQUE (conversation_id, user_id);

ALTER TABLE ONLY public.support_reads
    ADD CONSTRAINT support_reads_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_customer_payment_unique UNIQUE (customer_payment_id);

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_unique UNIQUE (email);

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_template_mappings
    ADD CONSTRAINT wa_template_scope_unique UNIQUE (scope_type, business_id, event_type);

ALTER TABLE ONLY public.whatsapp_usage_periods
    ADD CONSTRAINT wa_usage_period_unique UNIQUE (business_id, period_year, period_month);

ALTER TABLE ONLY public.website_domains
    ADD CONSTRAINT website_domains_normalized_hostname_unique UNIQUE (normalized_hostname);

ALTER TABLE ONLY public.website_domains
    ADD CONSTRAINT website_domains_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.website_pages
    ADD CONSTRAINT website_pages_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.website_pages
    ADD CONSTRAINT website_pages_website_id_slug_unique UNIQUE (website_id, slug);

ALTER TABLE ONLY public.website_sections
    ADD CONSTRAINT website_sections_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.website_versions
    ADD CONSTRAINT website_versions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.website_versions
    ADD CONSTRAINT website_versions_website_id_number_unique UNIQUE (website_id, number);

ALTER TABLE ONLY public.websites
    ADD CONSTRAINT websites_business_id_unique UNIQUE (business_id);

ALTER TABLE ONLY public.websites
    ADD CONSTRAINT websites_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_billing_events
    ADD CONSTRAINT whatsapp_billing_events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_billing_trials
    ADD CONSTRAINT whatsapp_billing_trials_open_slot_unique UNIQUE (open_slot);

ALTER TABLE ONLY public.whatsapp_billing_trials
    ADD CONSTRAINT whatsapp_billing_trials_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_billings
    ADD CONSTRAINT whatsapp_billings_business_id_waba_id_unique UNIQUE (business_id, waba_id);

ALTER TABLE ONLY public.whatsapp_billings
    ADD CONSTRAINT whatsapp_billings_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_campaign_recipients
    ADD CONSTRAINT whatsapp_campaign_recipients_campaign_id_phone_unique UNIQUE (campaign_id, phone);

ALTER TABLE ONLY public.whatsapp_campaign_recipients
    ADD CONSTRAINT whatsapp_campaign_recipients_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_campaign_templates
    ADD CONSTRAINT whatsapp_campaign_templates_name_unique UNIQUE (business_id, waba_id, meta_name, language);

ALTER TABLE ONLY public.whatsapp_campaign_templates
    ADD CONSTRAINT whatsapp_campaign_templates_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_campaigns
    ADD CONSTRAINT whatsapp_campaigns_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_chat_attachments
    ADD CONSTRAINT whatsapp_chat_attachments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_chat_messages
    ADD CONSTRAINT whatsapp_chat_messages_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_chat_messages
    ADD CONSTRAINT whatsapp_chat_messages_wamid_unique UNIQUE (wamid);

ALTER TABLE ONLY public.whatsapp_chat_reads
    ADD CONSTRAINT whatsapp_chat_reads_chat_id_user_id_unique UNIQUE (chat_id, user_id);

ALTER TABLE ONLY public.whatsapp_chat_reads
    ADD CONSTRAINT whatsapp_chat_reads_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_chats
    ADD CONSTRAINT whatsapp_chats_business_id_phone_number_id_customer_phone_uniqu UNIQUE (business_id, phone_number_id, customer_phone);

ALTER TABLE ONLY public.whatsapp_chats
    ADD CONSTRAINT whatsapp_chats_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_client_links
    ADD CONSTRAINT whatsapp_client_links_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_client_links
    ADD CONSTRAINT whatsapp_client_links_token_hash_unique UNIQUE (token_hash);

ALTER TABLE ONLY public.whatsapp_connections
    ADD CONSTRAINT whatsapp_connections_phone_number_id_unique UNIQUE (phone_number_id);

ALTER TABLE ONLY public.whatsapp_connections
    ADD CONSTRAINT whatsapp_connections_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_connections
    ADD CONSTRAINT whatsapp_connections_webhook_key_unique UNIQUE (webhook_key);

ALTER TABLE ONLY public.whatsapp_contacts
    ADD CONSTRAINT whatsapp_contacts_business_id_user_id_unique UNIQUE (business_id, user_id);

ALTER TABLE ONLY public.whatsapp_contacts
    ADD CONSTRAINT whatsapp_contacts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_flow_marks
    ADD CONSTRAINT whatsapp_flow_marks_pkey PRIMARY KEY (business_id, kind, subject_id);

ALTER TABLE ONLY public.whatsapp_flow_runs
    ADD CONSTRAINT whatsapp_flow_runs_once UNIQUE (flow_id, source_key);

ALTER TABLE ONLY public.whatsapp_flow_runs
    ADD CONSTRAINT whatsapp_flow_runs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_flows
    ADD CONSTRAINT whatsapp_flows_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_inbound_messages
    ADD CONSTRAINT whatsapp_inbound_messages_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_inbound_messages
    ADD CONSTRAINT whatsapp_inbound_messages_wamid_unique UNIQUE (wamid);

ALTER TABLE ONLY public.whatsapp_message_packs
    ADD CONSTRAINT whatsapp_message_packs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_message_prices
    ADD CONSTRAINT whatsapp_message_prices_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_message_prices
    ADD CONSTRAINT whatsapp_message_prices_wamid_unique UNIQUE (wamid);

ALTER TABLE ONLY public.whatsapp_messages
    ADD CONSTRAINT whatsapp_messages_dedupe_key_unique UNIQUE (dedupe_key);

ALTER TABLE ONLY public.whatsapp_messages
    ADD CONSTRAINT whatsapp_messages_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_optouts
    ADD CONSTRAINT whatsapp_optouts_business_id_phone_unique UNIQUE (business_id, phone);

ALTER TABLE ONLY public.whatsapp_optouts
    ADD CONSTRAINT whatsapp_optouts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_order_sessions
    ADD CONSTRAINT whatsapp_order_sessions_open_key_unique UNIQUE (open_key);

ALTER TABLE ONLY public.whatsapp_order_sessions
    ADD CONSTRAINT whatsapp_order_sessions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_sender_adoptions
    ADD CONSTRAINT whatsapp_sender_adoptions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_template_mappings
    ADD CONSTRAINT whatsapp_template_mappings_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.whatsapp_usage_periods
    ADD CONSTRAINT whatsapp_usage_periods_pkey PRIMARY KEY (id);

CREATE INDEX accounts_business_id_system_key_index ON public.accounts USING btree (business_id, system_key);

CREATE INDEX accounts_business_id_type_index ON public.accounts USING btree (business_id, type);

CREATE INDEX accounts_parent_id_index ON public.accounts USING btree (parent_id);

CREATE INDEX activity_logs_business_id_impersonator_id_index ON public.activity_logs USING btree (business_id, impersonator_id);

CREATE INDEX activity_logs_business_id_index ON public.activity_logs USING btree (business_id);

CREATE INDEX addon_orders_business_addon_id_index ON public.addon_orders USING btree (business_addon_id);

CREATE INDEX addon_orders_business_id_status_index ON public.addon_orders USING btree (business_id, status);

CREATE INDEX addon_orders_invoice_id_index ON public.addon_orders USING btree (invoice_id);

CREATE INDEX addon_orders_requested_by_index ON public.addon_orders USING btree (requested_by);

CREATE INDEX addon_orders_subscription_addon_id_index ON public.addon_orders USING btree (subscription_addon_id);

CREATE INDEX addons_business_id_product_id_index ON public.addons USING btree (business_id, product_id);

CREATE INDEX addons_inventory_product_id_index ON public.addons USING btree (inventory_product_id);

CREATE INDEX addons_product_id_index ON public.addons USING btree (product_id);

CREATE INDEX bank_accounts_account_id_index ON public.bank_accounts USING btree (account_id);

CREATE INDEX bank_accounts_business_id_index ON public.bank_accounts USING btree (business_id);

CREATE INDEX bank_statement_lines_bank_account_id_index ON public.bank_statement_lines USING btree (bank_account_id);

CREATE INDEX bank_statement_lines_business_id_index ON public.bank_statement_lines USING btree (business_id);

CREATE INDEX bank_statement_lines_transaction_id_index ON public.bank_statement_lines USING btree (transaction_id);

CREATE INDEX bio_handles_business_id_index ON public.bio_handles USING btree (business_id);

CREATE INDEX bio_pages_published_version_id_index ON public.bio_pages USING btree (published_version_id);

CREATE INDEX bio_versions_business_id_index ON public.bio_versions USING btree (business_id);

CREATE INDEX bio_versions_created_by_index ON public.bio_versions USING btree (created_by);

CREATE INDEX boutique_classifications_boutique_id_effective_from_id_index ON public.boutique_classifications USING btree (boutique_id, effective_from, id);

CREATE INDEX boutique_classifications_business_id_index ON public.boutique_classifications USING btree (business_id);

CREATE INDEX boutique_component_dues_boutique_id_period_at_index ON public.boutique_component_dues USING btree (boutique_id, period_at);

CREATE INDEX boutique_component_dues_boutique_settlement_id_index ON public.boutique_component_dues USING btree (boutique_settlement_id);

CREATE INDEX boutique_component_dues_business_id_boutique_id_index ON public.boutique_component_dues USING btree (business_id, boutique_id);

CREATE INDEX boutique_component_dues_order_id_index ON public.boutique_component_dues USING btree (order_id);

CREATE INDEX boutique_component_dues_order_item_addon_id_index ON public.boutique_component_dues USING btree (order_item_addon_id);

CREATE INDEX boutique_component_dues_order_item_id_index ON public.boutique_component_dues USING btree (order_item_id);

CREATE INDEX boutique_credit_offsets_boutique_settlement_id_index ON public.boutique_credit_offsets USING btree (boutique_settlement_id);

CREATE INDEX boutique_credit_offsets_business_id_boutique_id_index ON public.boutique_credit_offsets USING btree (business_id, boutique_id);

CREATE INDEX boutique_invoice_lines_boutique_settlement_id_index ON public.boutique_invoice_lines USING btree (boutique_settlement_id);

CREATE INDEX boutique_invoice_lines_business_id_boutique_id_collected_at_ind ON public.boutique_invoice_lines USING btree (business_id, boutique_id, collected_at);

CREATE INDEX boutique_invoice_lines_customer_invoice_id_index ON public.boutique_invoice_lines USING btree (customer_invoice_id);

CREATE INDEX boutique_invoice_lines_price_agreement_id_index ON public.boutique_invoice_lines USING btree (price_agreement_id);

CREATE INDEX boutique_invoice_returns_boutique_invoice_line_id_index ON public.boutique_invoice_returns USING btree (boutique_invoice_line_id);

CREATE INDEX boutique_invoice_returns_business_id_index ON public.boutique_invoice_returns USING btree (business_id);

CREATE INDEX boutique_piece_checks_business_id_boutique_id_condition_index ON public.boutique_piece_checks USING btree (business_id, boutique_id, condition);

CREATE INDEX boutique_piece_checks_business_id_order_id_index ON public.boutique_piece_checks USING btree (business_id, order_id);

CREATE INDEX boutique_price_agreement_endings_business_id_boutique_id_index ON public.boutique_price_agreement_endings USING btree (business_id, boutique_id);

CREATE INDEX boutique_price_agreements_business_id_product_id_starts_on_inde ON public.boutique_price_agreements USING btree (business_id, product_id, starts_on);

CREATE INDEX boutique_return_nettings_boutique_settlement_id_index ON public.boutique_return_nettings USING btree (boutique_settlement_id);

CREATE INDEX boutique_return_nettings_business_id_boutique_id_index ON public.boutique_return_nettings USING btree (business_id, boutique_id);

CREATE INDEX boutique_return_nettings_business_id_index ON public.boutique_return_nettings USING btree (business_id);

CREATE INDEX boutique_return_nettings_customer_credit_note_id_index ON public.boutique_return_nettings USING btree (customer_credit_note_id);

CREATE INDEX boutique_return_nettings_order_item_id_index ON public.boutique_return_nettings USING btree (order_item_id);

CREATE INDEX boutique_return_recoveries_boutique_settlement_id_index ON public.boutique_return_recoveries USING btree (boutique_settlement_id);

CREATE INDEX boutique_return_recoveries_business_id_boutique_id_index ON public.boutique_return_recoveries USING btree (business_id, boutique_id);

CREATE INDEX boutique_returns_boutique_settlement_id_index ON public.boutique_returns USING btree (boutique_settlement_id);

CREATE INDEX boutique_returns_business_id_boutique_id_status_index ON public.boutique_returns USING btree (business_id, boutique_id, status);

CREATE INDEX boutique_returns_customer_credit_note_id_index ON public.boutique_returns USING btree (customer_credit_note_id);

CREATE INDEX boutique_returns_order_id_index ON public.boutique_returns USING btree (order_id);

CREATE INDEX boutique_settlements_boutique_id_index ON public.boutique_settlements USING btree (boutique_id);

CREATE INDEX boutique_settlements_business_id_index ON public.boutique_settlements USING btree (business_id);

CREATE INDEX boutique_settlements_expense_id_index ON public.boutique_settlements USING btree (expense_id);

CREATE INDEX boutique_sheet_holds_boutique_invoice_line_id_index ON public.boutique_sheet_holds USING btree (boutique_invoice_line_id);

CREATE INDEX boutique_sheet_holds_boutique_settlement_id_index ON public.boutique_sheet_holds USING btree (boutique_settlement_id);

CREATE INDEX boutique_sheet_holds_business_id_boutique_id_index ON public.boutique_sheet_holds USING btree (business_id, boutique_id);

CREATE INDEX boutique_sheet_holds_customer_invoice_id_index ON public.boutique_sheet_holds USING btree (customer_invoice_id);

CREATE INDEX boutique_sheet_holds_order_item_id_index ON public.boutique_sheet_holds USING btree (order_item_id);

CREATE INDEX boutique_sheet_payments_boutique_settlement_id_index ON public.boutique_sheet_payments USING btree (boutique_settlement_id);

CREATE INDEX boutique_sheet_payments_business_id_index ON public.boutique_sheet_payments USING btree (business_id);

CREATE INDEX boutiques_business_id_active_index ON public.boutiques USING btree (business_id, active);

CREATE INDEX branch_google_places_linked_by_index ON public.branch_google_places USING btree (linked_by);

CREATE INDEX branch_google_places_unlinked_at_index ON public.branch_google_places USING btree (unlinked_at);

CREATE INDEX branch_operation_events_business_id_created_at_index ON public.branch_operation_events USING btree (business_id, created_at);

CREATE INDEX branch_operation_events_subject_type_subject_id_index ON public.branch_operation_events USING btree (subject_type, subject_id);

CREATE INDEX branch_operation_events_user_id_index ON public.branch_operation_events USING btree (user_id);

CREATE INDEX branch_stocks_business_id_product_id_index ON public.branch_stocks USING btree (business_id, product_id);

CREATE INDEX branch_supply_request_lines_branch_supply_request_id_index ON public.branch_supply_request_lines USING btree (branch_supply_request_id);

CREATE INDEX branch_supply_request_lines_business_id_index ON public.branch_supply_request_lines USING btree (business_id);

CREATE INDEX branch_supply_request_lines_product_id_index ON public.branch_supply_request_lines USING btree (product_id);

CREATE INDEX branch_supply_request_lines_source_branch_id_index ON public.branch_supply_request_lines USING btree (source_branch_id);

CREATE INDEX branch_supply_requests_branch_id_index ON public.branch_supply_requests USING btree (branch_id);

CREATE INDEX branch_supply_requests_business_id_status_index ON public.branch_supply_requests USING btree (business_id, status);

CREATE INDEX branch_supply_requests_decided_by_index ON public.branch_supply_requests USING btree (decided_by);

CREATE INDEX branch_supply_requests_requested_by_index ON public.branch_supply_requests USING btree (requested_by);

CREATE INDEX branch_transfer_lines_branch_transfer_id_index ON public.branch_transfer_lines USING btree (branch_transfer_id);

CREATE INDEX branch_transfer_lines_business_id_index ON public.branch_transfer_lines USING btree (business_id);

CREATE INDEX branch_transfer_lines_product_id_index ON public.branch_transfer_lines USING btree (product_id);

CREATE INDEX branch_transfers_approved_by_index ON public.branch_transfers USING btree (approved_by);

CREATE INDEX branch_transfers_branch_supply_request_id_index ON public.branch_transfers USING btree (branch_supply_request_id);

CREATE INDEX branch_transfers_business_id_created_at_index ON public.branch_transfers USING btree (business_id, created_at);

CREATE INDEX branch_transfers_business_id_status_index ON public.branch_transfers USING btree (business_id, status);

CREATE INDEX branch_transfers_dispatched_by_index ON public.branch_transfers USING btree (dispatched_by);

CREATE INDEX branch_transfers_from_branch_id_index ON public.branch_transfers USING btree (from_branch_id);

CREATE INDEX branch_transfers_prepared_by_index ON public.branch_transfers USING btree (prepared_by);

CREATE INDEX branch_transfers_received_by_index ON public.branch_transfers USING btree (received_by);

CREATE INDEX branch_transfers_requested_by_index ON public.branch_transfers USING btree (requested_by);

CREATE INDEX branch_transfers_responsible_user_id_index ON public.branch_transfers USING btree (responsible_user_id);

CREATE INDEX branch_transfers_to_branch_id_index ON public.branch_transfers USING btree (to_branch_id);

CREATE INDEX branch_user_branch_id_index ON public.branch_user USING btree (branch_id);

CREATE INDEX branches_business_id_index ON public.branches USING btree (business_id);

CREATE INDEX business_addons_business_id_subscription_addon_id_index ON public.business_addons USING btree (business_id, subscription_addon_id);

CREATE INDEX business_addons_created_by_index ON public.business_addons USING btree (created_by);

CREATE INDEX business_addons_subscription_addon_id_index ON public.business_addons USING btree (subscription_addon_id);

CREATE INDEX business_archives_business_id_archive_type_period_start_index ON public.business_archives USING btree (business_id, archive_type, period_start);

CREATE INDEX business_archives_generated_by_index ON public.business_archives USING btree (generated_by);

CREATE INDEX business_purges_requested_by_index ON public.business_purges USING btree (requested_by);

CREATE INDEX business_purges_status_created_at_index ON public.business_purges USING btree (status, created_at);

CREATE INDEX business_sectors_sector_id_index ON public.business_sectors USING btree (sector_id);

CREATE INDEX businesses_is_demo_index ON public.businesses USING btree (is_demo);

CREATE INDEX businesses_plan_id_index ON public.businesses USING btree (plan_id);

CREATE INDEX businesses_pricing_policy_index ON public.businesses USING btree (pricing_policy);

CREATE INDEX businesses_registration_source_index ON public.businesses USING btree (registration_source);

CREATE INDEX businesses_sector_id_index ON public.businesses USING btree (sector_id);

CREATE INDEX cache_expiration_index ON public.cache USING btree (expiration);

CREATE INDEX cache_locks_expiration_index ON public.cache_locks USING btree (expiration);

CREATE INDEX categories_business_id_index ON public.categories USING btree (business_id);

CREATE INDEX channel_automation_runs_automation_id_index ON public.channel_automation_runs USING btree (automation_id);

CREATE INDEX channel_automation_runs_business_id_recipient_automation_id_ind ON public.channel_automation_runs USING btree (business_id, recipient, automation_id);

CREATE INDEX channel_automations_business_id_channel_status_index ON public.channel_automations USING btree (business_id, channel, status);

CREATE INDEX channel_automations_created_by_index ON public.channel_automations USING btree (created_by);

CREATE INDEX channel_automations_product_id_index ON public.channel_automations USING btree (product_id);

CREATE INDEX cip_activated_by_idx ON public.customer_invoice_preparations USING btree (activated_by);

CREATE INDEX cip_branch_idx ON public.customer_invoice_preparations USING btree (branch_id);

CREATE INDEX cip_business_board_idx ON public.customer_invoice_preparations USING btree (business_id, activated_at, status);

CREATE INDEX cip_business_scheduled_idx ON public.customer_invoice_preparations USING btree (business_id, scheduled_for);

CREATE INDEX cip_created_by_idx ON public.customer_invoice_preparations USING btree (created_by);

CREATE INDEX cip_payment_idx ON public.customer_invoice_preparations USING btree (activation_payment_id);

CREATE INDEX coupon_redemptions_business_id_coupon_id_customer_id_index ON public.coupon_redemptions USING btree (business_id, coupon_id, customer_id);

CREATE INDEX coupon_redemptions_business_id_coupon_id_customer_key_index ON public.coupon_redemptions USING btree (business_id, coupon_id, customer_key);

CREATE INDEX coupon_redemptions_coupon_id_index ON public.coupon_redemptions USING btree (coupon_id);

CREATE INDEX coupon_redemptions_reserved_until_index ON public.coupon_redemptions USING btree (reserved_until);

CREATE INDEX coupons_business_id_code_index ON public.coupons USING btree (business_id, code);

CREATE INDEX cp_cheque_watch ON public.customer_payments USING btree (business_id, cheque_status, cheque_due_at);

CREATE INDEX crm_ai_feedback_lead_id_index ON public.crm_ai_feedback USING btree (lead_id);

CREATE INDEX crm_ai_feedback_user_id_index ON public.crm_ai_feedback USING btree (user_id);

CREATE INDEX crm_ai_feedback_verdict_created_at_index ON public.crm_ai_feedback USING btree (verdict, created_at);

CREATE INDEX crm_attachments_message_id_index ON public.crm_attachments USING btree (message_id);

CREATE INDEX crm_leads_assigned_by_index ON public.crm_leads USING btree (assigned_by);

CREATE INDEX crm_leads_assigned_to_status_index ON public.crm_leads USING btree (assigned_to, status);

CREATE INDEX crm_leads_converted_business_id_index ON public.crm_leads USING btree (converted_business_id);

CREATE INDEX crm_leads_interested_plan_id_index ON public.crm_leads USING btree (interested_plan_id);

CREATE INDEX crm_leads_last_contact_at_index ON public.crm_leads USING btree (last_contact_at);

CREATE INDEX crm_leads_next_follow_up_at_index ON public.crm_leads USING btree (next_follow_up_at);

CREATE INDEX crm_leads_status_stage_index ON public.crm_leads USING btree (status, stage);

CREATE INDEX crm_messages_lead_id_id_index ON public.crm_messages USING btree (lead_id, id);

CREATE INDEX crm_messages_sender_id_index ON public.crm_messages USING btree (sender_id);

CREATE INDEX crm_notes_author_id_index ON public.crm_notes USING btree (user_id, user_name, id);

CREATE INDEX crm_notes_lead_id_id_index ON public.crm_notes USING btree (lead_id, id);

CREATE INDEX crm_notes_user_id_index ON public.crm_notes USING btree (user_id);

CREATE INDEX crm_reads_user_id_index ON public.crm_reads USING btree (user_id);

CREATE INDEX crm_stage_events_lead_id_id_index ON public.crm_stage_events USING btree (lead_id, id);

CREATE INDEX crm_stage_events_to_stage_created_at_index ON public.crm_stage_events USING btree (to_stage, created_at);

CREATE INDEX crm_stage_events_user_id_index ON public.crm_stage_events USING btree (user_id);

CREATE INDEX crm_tasks_assigned_to_status_due_at_index ON public.crm_tasks USING btree (assigned_to, status, due_at);

CREATE INDEX crm_tasks_completed_by_index ON public.crm_tasks USING btree (completed_by);

CREATE INDEX crm_tasks_created_by_index ON public.crm_tasks USING btree (created_by);

CREATE INDEX crm_tasks_lead_id_status_index ON public.crm_tasks USING btree (lead_id, status);

CREATE INDEX crm_tasks_status_due_at_index ON public.crm_tasks USING btree (status, due_at);

CREATE INDEX crm_website_inquiry_reads_lead_id_index ON public.crm_website_inquiry_reads USING btree (lead_id);

CREATE INDEX currencies_business_id_index ON public.currencies USING btree (business_id);

CREATE INDEX custom_alerts_business_id_active_index ON public.custom_alerts USING btree (business_id, active);

CREATE INDEX custom_alerts_created_by_index ON public.custom_alerts USING btree (created_by);

CREATE INDEX custom_order_field_options_field_id_active_sort_order_index ON public.custom_order_field_options USING btree (field_id, active, sort_order);

CREATE INDEX custom_order_fields_template_id_active_sort_order_index ON public.custom_order_fields USING btree (template_id, active, sort_order);

CREATE INDEX custom_order_templates_business_id_active_sort_order_index ON public.custom_order_templates USING btree (business_id, active, sort_order);

CREATE INDEX customer_addresses_customer_id_is_default_index ON public.customer_addresses USING btree (customer_id, is_default);

CREATE INDEX customer_credit_note_orders_business_id_index ON public.customer_credit_note_orders USING btree (business_id);

CREATE INDEX customer_credit_note_orders_customer_invoice_id_index ON public.customer_credit_note_orders USING btree (customer_invoice_id);

CREATE INDEX customer_credit_note_orders_linked_by_index ON public.customer_credit_note_orders USING btree (linked_by);

CREATE INDEX customer_credit_note_orders_order_id_index ON public.customer_credit_note_orders USING btree (order_id);

CREATE INDEX customer_credit_notes_created_by_index ON public.customer_credit_notes USING btree (created_by);

CREATE INDEX customer_credit_notes_customer_invoice_id_index ON public.customer_credit_notes USING btree (customer_invoice_id);

CREATE INDEX customer_credit_notes_order_id_index ON public.customer_credit_notes USING btree (order_id);

CREATE INDEX customer_credit_notes_revision_id_index ON public.customer_credit_notes USING btree (revision_id);

CREATE INDEX customer_debit_notes_created_by_index ON public.customer_debit_notes USING btree (created_by);

CREATE INDEX customer_debit_notes_customer_invoice_id_index ON public.customer_debit_notes USING btree (customer_invoice_id);

CREATE INDEX customer_debit_notes_revision_id_index ON public.customer_debit_notes USING btree (revision_id);

CREATE INDEX customer_invoice_attachments_business_id_customer_invoice_id_in ON public.customer_invoice_attachments USING btree (business_id, customer_invoice_id);

CREATE INDEX customer_invoice_attachments_customer_invoice_id_index ON public.customer_invoice_attachments USING btree (customer_invoice_id);

CREATE INDEX customer_invoice_attachments_uploaded_by_index ON public.customer_invoice_attachments USING btree (uploaded_by);

CREATE INDEX customer_invoice_items_addon_id_index ON public.customer_invoice_items USING btree (addon_id);

CREATE INDEX customer_invoice_items_customer_invoice_id_index ON public.customer_invoice_items USING btree (customer_invoice_id);

CREATE INDEX customer_invoice_items_order_item_id_index ON public.customer_invoice_items USING btree (order_item_id);

CREATE INDEX customer_invoice_items_parent_item_id_index ON public.customer_invoice_items USING btree (parent_item_id);

CREATE INDEX customer_invoice_items_product_id_index ON public.customer_invoice_items USING btree (product_id);

CREATE INDEX customer_invoice_orders_order_id_index ON public.customer_invoice_orders USING btree (order_id);

CREATE INDEX customer_invoice_revisions_business_id_index ON public.customer_invoice_revisions USING btree (business_id);

CREATE INDEX customer_invoice_revisions_created_by_index ON public.customer_invoice_revisions USING btree (created_by);

CREATE INDEX customer_invoice_stock_exemptions_business_id_index ON public.customer_invoice_stock_exemptions USING btree (business_id);

CREATE INDEX customer_invoice_stock_exemptions_stock_count_line_id_index ON public.customer_invoice_stock_exemptions USING btree (stock_count_line_id);

CREATE INDEX customer_invoices_branch_id_index ON public.customer_invoices USING btree (branch_id);

CREATE INDEX customer_invoices_business_id_customer_id_index ON public.customer_invoices USING btree (business_id, customer_id);

CREATE INDEX customer_invoices_business_id_due_at_index ON public.customer_invoices USING btree (business_id, due_at);

CREATE INDEX customer_invoices_business_id_issued_at_index ON public.customer_invoices USING btree (business_id, issued_at);

CREATE INDEX customer_invoices_business_id_status_index ON public.customer_invoices USING btree (business_id, status);

CREATE INDEX customer_invoices_cancelled_by_index ON public.customer_invoices USING btree (cancelled_by);

CREATE INDEX customer_invoices_created_by_index ON public.customer_invoices USING btree (created_by);

CREATE INDEX customer_invoices_customer_id_index ON public.customer_invoices USING btree (customer_id);

CREATE INDEX customer_invoices_project_id_index ON public.customer_invoices USING btree (project_id);

CREATE INDEX customer_invoices_replaces_invoice_id_index ON public.customer_invoices USING btree (replaces_invoice_id);

CREATE INDEX customer_payment_allocations_customer_invoice_id_index ON public.customer_payment_allocations USING btree (customer_invoice_id);

CREATE INDEX customer_payment_links_business_id_customer_id_index ON public.customer_payment_links USING btree (business_id, customer_id);

CREATE INDEX customer_payment_links_business_id_customer_invoice_id_index ON public.customer_payment_links USING btree (business_id, customer_invoice_id);

CREATE INDEX customer_payment_links_business_id_status_index ON public.customer_payment_links USING btree (business_id, status);

CREATE INDEX customer_payment_links_cancelled_by_index ON public.customer_payment_links USING btree (cancelled_by);

CREATE INDEX customer_payment_links_created_by_index ON public.customer_payment_links USING btree (created_by);

CREATE INDEX customer_payment_links_customer_id_index ON public.customer_payment_links USING btree (customer_id);

CREATE INDEX customer_payment_links_customer_invoice_id_index ON public.customer_payment_links USING btree (customer_invoice_id);

CREATE INDEX customer_payment_links_provider_link_id_index ON public.customer_payment_links USING btree (provider_link_id);

CREATE INDEX customer_payment_links_provider_order_id_index ON public.customer_payment_links USING btree (provider_order_id);

CREATE INDEX customer_payments_bank_account_id_index ON public.customer_payments USING btree (bank_account_id);

CREATE INDEX customer_payments_business_id_customer_id_index ON public.customer_payments USING btree (business_id, customer_id);

CREATE INDEX customer_payments_business_id_occurred_at_index ON public.customer_payments USING btree (business_id, occurred_at);

CREATE INDEX customer_payments_cancelled_by_index ON public.customer_payments USING btree (cancelled_by);

CREATE INDEX customer_payments_created_by_index ON public.customer_payments USING btree (created_by);

CREATE INDEX customer_payments_customer_id_index ON public.customer_payments USING btree (customer_id);

CREATE INDEX customer_portal_links_business_id_customer_id_index ON public.customer_portal_links USING btree (business_id, customer_id);

CREATE INDEX customer_portal_links_created_by_index ON public.customer_portal_links USING btree (created_by);

CREATE UNIQUE INDEX customer_portal_links_one_live ON public.customer_portal_links USING btree (customer_id) WHERE (revoked_at IS NULL);

CREATE INDEX customer_portal_links_revoked_by_index ON public.customer_portal_links USING btree (revoked_by);

CREATE INDEX customer_portal_requests_approved_by_index ON public.customer_portal_requests USING btree (approved_by);

CREATE INDEX customer_portal_requests_business_id_expires_at_index ON public.customer_portal_requests USING btree (business_id, expires_at);

CREATE INDEX customer_portal_requests_business_id_phone_hash_index ON public.customer_portal_requests USING btree (business_id, phone_hash);

CREATE INDEX customer_portal_requests_customer_id_index ON public.customer_portal_requests USING btree (customer_id);

CREATE INDEX customer_portal_sessions_business_id_expires_at_index ON public.customer_portal_sessions USING btree (business_id, expires_at);

CREATE INDEX customer_portal_sessions_customer_id_index ON public.customer_portal_sessions USING btree (customer_id);

CREATE INDEX customer_portal_sessions_link_id_revoked_at_index ON public.customer_portal_sessions USING btree (link_id, revoked_at);

CREATE INDEX customers_branch_id_index ON public.customers USING btree (branch_id);

CREATE INDEX customers_business_id_index ON public.customers USING btree (business_id);

CREATE INDEX delivery_note_items_customer_invoice_item_id_index ON public.delivery_note_items USING btree (customer_invoice_item_id);

CREATE INDEX delivery_note_items_delivery_note_id_index ON public.delivery_note_items USING btree (delivery_note_id);

CREATE INDEX delivery_note_items_product_id_index ON public.delivery_note_items USING btree (product_id);

CREATE INDEX delivery_notes_branch_id_index ON public.delivery_notes USING btree (branch_id);

CREATE INDEX delivery_notes_business_id_status_index ON public.delivery_notes USING btree (business_id, status);

CREATE INDEX delivery_notes_created_by_index ON public.delivery_notes USING btree (created_by);

CREATE INDEX delivery_notes_customer_id_index ON public.delivery_notes USING btree (customer_id);

CREATE INDEX delivery_notes_customer_invoice_id_index ON public.delivery_notes USING btree (customer_invoice_id);

CREATE INDEX delivery_notes_order_id_index ON public.delivery_notes USING btree (order_id);

CREATE INDEX delivery_notes_project_id_index ON public.delivery_notes USING btree (project_id);

CREATE INDEX document_links_business_id_index ON public.document_links USING btree (business_id);

CREATE INDEX document_links_linkable_type_linkable_id_index ON public.document_links USING btree (linkable_type, linkable_id);

CREATE INDEX employee_advances_business_id_user_id_index ON public.employee_advances USING btree (business_id, user_id);

CREATE INDEX employee_advances_user_id_index ON public.employee_advances USING btree (user_id);

CREATE INDEX eosb_settlements_business_id_index ON public.eosb_settlements USING btree (business_id);

CREATE INDEX eosb_settlements_created_by_index ON public.eosb_settlements USING btree (created_by);

CREATE INDEX eosb_settlements_user_id_index ON public.eosb_settlements USING btree (user_id);

CREATE INDEX expense_branch_allocations_branch_id_index ON public.expense_branch_allocations USING btree (branch_id);

CREATE INDEX expense_prepaid_releases_business_id_index ON public.expense_prepaid_releases USING btree (business_id);

CREATE INDEX expense_prepaid_releases_journal_entry_id_index ON public.expense_prepaid_releases USING btree (journal_entry_id);

CREATE INDEX expenses_bank_account_id_index ON public.expenses USING btree (bank_account_id);

CREATE INDEX expenses_branch_id_index ON public.expenses USING btree (branch_id);

CREATE INDEX expenses_business_id_index ON public.expenses USING btree (business_id);

CREATE INDEX expenses_payroll_line_id_index ON public.expenses USING btree (payroll_line_id);

CREATE INDEX expenses_payroll_run_id_index ON public.expenses USING btree (payroll_run_id);

CREATE INDEX expenses_payroll_user_id_index ON public.expenses USING btree (payroll_user_id);

CREATE INDEX expenses_transaction_id_index ON public.expenses USING btree (transaction_id);

CREATE INDEX failed_jobs_connection_queue_failed_at_index ON public.failed_jobs USING btree (connection, queue, failed_at);

CREATE INDEX fc_business_status_index ON public.financial_corrections USING btree (business_id, status);

CREATE UNIQUE INDEX fc_one_pending_per_invoice ON public.financial_corrections USING btree (customer_invoice_id) WHERE ((status)::text = 'pending'::text);

CREATE INDEX financial_corrections_business_id_index ON public.financial_corrections USING btree (business_id);

CREATE INDEX financial_corrections_customer_credit_note_id_index ON public.financial_corrections USING btree (customer_credit_note_id);

CREATE INDEX financial_corrections_customer_invoice_id_index ON public.financial_corrections USING btree (customer_invoice_id);

CREATE INDEX financial_corrections_customer_invoice_revision_id_index ON public.financial_corrections USING btree (customer_invoice_revision_id);

CREATE INDEX financial_corrections_decided_by_index ON public.financial_corrections USING btree (decided_by);

CREATE INDEX financial_corrections_replacement_invoice_id_index ON public.financial_corrections USING btree (replacement_invoice_id);

CREATE INDEX financial_corrections_requested_by_index ON public.financial_corrections USING btree (requested_by);

CREATE INDEX fixed_assets_branch_id_index ON public.fixed_assets USING btree (branch_id);

CREATE INDEX fixed_assets_business_id_status_index ON public.fixed_assets USING btree (business_id, status);

CREATE INDEX goods_receipt_note_items_goods_receipt_note_id_index ON public.goods_receipt_note_items USING btree (goods_receipt_note_id);

CREATE INDEX goods_receipt_note_items_product_id_index ON public.goods_receipt_note_items USING btree (product_id);

CREATE INDEX goods_receipt_note_items_purchase_order_item_id_index ON public.goods_receipt_note_items USING btree (purchase_order_item_id);

CREATE INDEX goods_receipt_notes_approved_by_index ON public.goods_receipt_notes USING btree (approved_by);

CREATE INDEX goods_receipt_notes_branch_id_index ON public.goods_receipt_notes USING btree (branch_id);

CREATE INDEX goods_receipt_notes_business_id_purchase_order_id_index ON public.goods_receipt_notes USING btree (business_id, purchase_order_id);

CREATE INDEX goods_receipt_notes_business_id_status_index ON public.goods_receipt_notes USING btree (business_id, status);

CREATE INDEX goods_receipt_notes_covered_by_journal_entry_id_index ON public.goods_receipt_notes USING btree (covered_by_journal_entry_id);

CREATE INDEX goods_receipt_notes_purchase_order_id_index ON public.goods_receipt_notes USING btree (purchase_order_id);

CREATE INDEX goods_receipt_notes_rejected_by_index ON public.goods_receipt_notes USING btree (rejected_by);

CREATE INDEX goods_receipt_notes_submitted_by_index ON public.goods_receipt_notes USING btree (submitted_by);

CREATE INDEX goods_receipt_notes_supplier_id_index ON public.goods_receipt_notes USING btree (supplier_id);

CREATE INDEX google_business_accounts_linked_by_index ON public.google_business_accounts USING btree (linked_by);

CREATE INDEX google_business_reviews_branch_id_rating_index ON public.google_business_reviews USING btree (branch_id, rating);

CREATE INDEX google_business_reviews_branch_id_reviewed_at_index ON public.google_business_reviews USING btree (branch_id, reviewed_at);

CREATE INDEX import_batches_business_id_index ON public.import_batches USING btree (business_id);

CREATE INDEX import_batches_business_id_type_undone_at_index ON public.import_batches USING btree (business_id, type, undone_at);

CREATE INDEX instagram_connections_connected_by_index ON public.instagram_connections USING btree (connected_by);

CREATE INDEX instagram_connections_ig_scoped_id_index ON public.instagram_connections USING btree (ig_scoped_id);

CREATE INDEX instagram_data_deletions_meta_user_id_index ON public.instagram_data_deletions USING btree (meta_user_id);

CREATE INDEX instagram_events_business_id_processed_at_index ON public.instagram_events USING btree (business_id, processed_at);

CREATE INDEX instagram_events_counterpart_index ON public.instagram_events USING btree (business_id, counterpart, field);

CREATE INDEX instagram_events_instagram_connection_id_index ON public.instagram_events USING btree (instagram_connection_id);

CREATE INDEX instagram_events_pending_index ON public.instagram_events USING btree (processed_at, received_at);

CREATE INDEX instagram_events_received_at_index ON public.instagram_events USING btree (received_at);

CREATE INDEX inventory_movements_branch_id_index ON public.inventory_movements USING btree (branch_id);

CREATE INDEX inventory_movements_business_id_index ON public.inventory_movements USING btree (business_id);

CREATE UNIQUE INDEX inventory_movements_source_once ON public.inventory_movements USING btree (business_id, source_type, source_id, source_event, product_id, type) WHERE (source_type IS NOT NULL);

CREATE INDEX invoices_agreement_document_id_index ON public.invoices USING btree (agreement_document_id);

CREATE INDEX invoices_business_id_index ON public.invoices USING btree (business_id);

CREATE INDEX invoices_number_index ON public.invoices USING btree (number);

CREATE INDEX invoices_plan_id_index ON public.invoices USING btree (plan_id);

CREATE INDEX invoices_signup_document_id_index ON public.invoices USING btree (signup_document_id);

CREATE INDEX job_titles_business_id_index ON public.job_titles USING btree (business_id);

CREATE INDEX jobs_queue_index ON public.jobs USING btree (queue);

CREATE INDEX journal_entries_branch_id_index ON public.journal_entries USING btree (branch_id);

CREATE INDEX journal_entries_business_id_entry_date_index ON public.journal_entries USING btree (business_id, entry_date);

CREATE INDEX journal_entries_created_by_index ON public.journal_entries USING btree (created_by);

CREATE INDEX journal_entries_reverses_id_index ON public.journal_entries USING btree (reverses_id);

CREATE INDEX journal_entries_sourceable_type_sourceable_id_index ON public.journal_entries USING btree (sourceable_type, sourceable_id);

CREATE INDEX journal_lines_account_id_index ON public.journal_lines USING btree (account_id);

CREATE INDEX journal_lines_journal_entry_id_index ON public.journal_lines USING btree (journal_entry_id);

CREATE INDEX notification_states_user_id_business_id_resolved_at_index ON public.notification_states USING btree (user_id, business_id, resolved_at);

CREATE INDEX notification_states_user_id_business_id_updated_at_index ON public.notification_states USING btree (user_id, business_id, updated_at);

CREATE INDEX order_edits_boutique_id_index ON public.order_edits USING btree (boutique_id);

CREATE INDEX order_edits_business_id_order_id_index ON public.order_edits USING btree (business_id, order_id);

CREATE INDEX order_edits_order_id_index ON public.order_edits USING btree (order_id);

CREATE INDEX order_item_addons_addon_id_index ON public.order_item_addons USING btree (addon_id);

CREATE INDEX order_item_addons_inventory_product_id_index ON public.order_item_addons USING btree (inventory_product_id);

CREATE INDEX order_item_addons_order_item_id_index ON public.order_item_addons USING btree (order_item_id);

CREATE INDEX order_item_components_order_item_id_index ON public.order_item_components USING btree (order_item_id);

CREATE INDEX order_item_components_product_id_index ON public.order_item_components USING btree (product_id);

CREATE INDEX order_items_boutique_accrual_entry_id_index ON public.order_items USING btree (boutique_accrual_entry_id);

CREATE INDEX order_items_boutique_id_index ON public.order_items USING btree (boutique_id);

CREATE INDEX order_items_boutique_price_agreement_id_index ON public.order_items USING btree (boutique_price_agreement_id);

CREATE INDEX order_items_boutique_settlement_id_index ON public.order_items USING btree (boutique_settlement_id);

CREATE INDEX order_items_order_id_index ON public.order_items USING btree (order_id);

CREATE INDEX order_items_season_id_index ON public.order_items USING btree (season_id);

CREATE INDEX order_items_standalone_addon_id_index ON public.order_items USING btree (standalone_addon_id);

CREATE INDEX order_items_variant_id_index ON public.order_items USING btree (variant_id);

CREATE INDEX order_line_removal_links_order_line_removal_id_index ON public.order_line_removal_links USING btree (order_line_removal_id);

CREATE INDEX order_line_removal_links_table_name_row_id_index ON public.order_line_removal_links USING btree (table_name, row_id);

CREATE INDEX order_line_removals_business_id_index ON public.order_line_removals USING btree (business_id);

CREATE INDEX order_line_removals_order_edit_id_index ON public.order_line_removals USING btree (order_edit_id);

CREATE INDEX order_line_removals_order_id_index ON public.order_line_removals USING btree (order_id);

CREATE INDEX order_prep_checks_business_id_index ON public.order_prep_checks USING btree (business_id);

CREATE INDEX order_prep_checks_business_id_order_id_index ON public.order_prep_checks USING btree (business_id, order_id);

CREATE INDEX orders_bank_account_id_index ON public.orders USING btree (bank_account_id);

CREATE INDEX orders_branch_id_index ON public.orders USING btree (branch_id);

CREATE INDEX orders_business_id_client_uuid_index ON public.orders USING btree (business_id, client_uuid);

CREATE INDEX orders_business_scheduled_idx ON public.orders USING btree (business_id, scheduled_for);

CREATE INDEX orders_business_status_idx ON public.orders USING btree (business_id, status);

CREATE INDEX orders_confirmed_by_index ON public.orders USING btree (confirmed_by);

CREATE INDEX orders_customer_id_index ON public.orders USING btree (customer_id);

CREATE INDEX orders_number_index ON public.orders USING btree (number);

CREATE INDEX orders_pos_device_id_index ON public.orders USING btree (pos_device_id);

CREATE INDEX orders_shift_id_index ON public.orders USING btree (shift_id);

CREATE INDEX orders_terms_version_id_index ON public.orders USING btree (terms_version_id);

CREATE INDEX password_recovery_challenges_business_id_index ON public.password_recovery_challenges USING btree (business_id);

CREATE INDEX password_recovery_challenges_expires_at_index ON public.password_recovery_challenges USING btree (expires_at);

CREATE INDEX password_recovery_challenges_user_id_state_index ON public.password_recovery_challenges USING btree (user_id, state);

CREATE INDEX password_recovery_otps_challenge_id_purpose_index ON public.password_recovery_otps USING btree (challenge_id, purpose);

CREATE INDEX paymob_settlement_items_account_id_index ON public.paymob_settlement_items USING btree (account_id);

CREATE INDEX paymob_settlement_items_business_id_paymob_settlement_id_index ON public.paymob_settlement_items USING btree (business_id, paymob_settlement_id);

CREATE INDEX paymob_settlement_items_decided_by_index ON public.paymob_settlement_items USING btree (decided_by);

CREATE INDEX paymob_settlement_items_paymob_settlement_id_index ON public.paymob_settlement_items USING btree (paymob_settlement_id);

CREATE INDEX paymob_settlements_bank_account_id_index ON public.paymob_settlements USING btree (bank_account_id);

CREATE INDEX paymob_settlements_business_id_settled_on_index ON public.paymob_settlements USING btree (business_id, settled_on);

CREATE INDEX paymob_settlements_created_by_index ON public.paymob_settlements USING btree (created_by);

CREATE INDEX paymob_settlements_journal_entry_id_index ON public.paymob_settlements USING btree (journal_entry_id);

CREATE INDEX payroll_deductions_business_id_index ON public.payroll_deductions USING btree (business_id);

CREATE INDEX payroll_deductions_employee_advance_id_index ON public.payroll_deductions USING btree (employee_advance_id);

CREATE INDEX payroll_deductions_payroll_line_id_index ON public.payroll_deductions USING btree (payroll_line_id);

CREATE INDEX payroll_lines_user_id_index ON public.payroll_lines USING btree (user_id);

CREATE INDEX payroll_payments_bank_account_id_index ON public.payroll_payments USING btree (bank_account_id);

CREATE INDEX payroll_payments_business_id_index ON public.payroll_payments USING btree (business_id);

CREATE INDEX payroll_payments_created_by_index ON public.payroll_payments USING btree (created_by);

CREATE INDEX payroll_payments_journal_entry_id_index ON public.payroll_payments USING btree (journal_entry_id);

CREATE INDEX payroll_payments_payroll_line_id_index ON public.payroll_payments USING btree (payroll_line_id);

CREATE INDEX payroll_payments_payroll_run_id_index ON public.payroll_payments USING btree (payroll_run_id);

CREATE INDEX payroll_runs_created_by_index ON public.payroll_runs USING btree (created_by);

CREATE INDEX plan_price_locks_plan_id_index ON public.plan_price_locks USING btree (plan_id);

CREATE INDEX plans_sector_id_index ON public.plans USING btree (sector_id);

CREATE INDEX platform_attachments_business_id_index ON public.platform_attachments USING btree (business_id);

CREATE INDEX platform_attachments_business_id_kind_ref_index ON public.platform_attachments USING btree (business_id, kind, ref);

CREATE INDEX platform_attachments_signup_request_id_index ON public.platform_attachments USING btree (signup_request_id);

CREATE INDEX platform_attachments_uploaded_by_index ON public.platform_attachments USING btree (uploaded_by);

CREATE INDEX platform_document_template_versions_published_by_index ON public.platform_document_template_versions USING btree (published_by);

CREATE INDEX platform_document_template_versions_saved_by_index ON public.platform_document_template_versions USING btree (saved_by);

CREATE INDEX platform_document_templates_legal_approved_by_index ON public.platform_document_templates USING btree (legal_approved_by);

CREATE INDEX platform_documents_client_business_id_index ON public.platform_documents USING btree (client_business_id);

CREATE INDEX platform_documents_client_label_index ON public.platform_documents USING btree (client_label);

CREATE INDEX platform_documents_created_by_index ON public.platform_documents USING btree (created_by);

CREATE INDEX platform_documents_invoice_id_index ON public.platform_documents USING btree (invoice_id);

CREATE INDEX platform_documents_kind_index ON public.platform_documents USING btree (kind);

CREATE UNIQUE INDEX platform_documents_one_live_per_signup_document ON public.platform_documents USING btree (signup_document_id, kind) WHERE ((signup_document_id IS NOT NULL) AND ((status)::text <> 'cancelled'::text));

CREATE INDEX platform_documents_parent_document_id_index ON public.platform_documents USING btree (parent_document_id);

CREATE INDEX platform_documents_renews_document_id_index ON public.platform_documents USING btree (renews_document_id);

CREATE INDEX platform_documents_signup_document_id_index ON public.platform_documents USING btree (signup_document_id);

CREATE INDEX platform_documents_signup_request_id_index ON public.platform_documents USING btree (signup_request_id);

CREATE INDEX platform_documents_status_index ON public.platform_documents USING btree (status);

CREATE INDEX platform_documents_template_id_index ON public.platform_documents USING btree (template_id);

CREATE INDEX platform_invoice_sends_business_id_index ON public.platform_invoice_sends USING btree (business_id);

CREATE INDEX platform_invoice_sends_invoice_id_index ON public.platform_invoice_sends USING btree (invoice_id);

CREATE INDEX platform_invoice_sends_provider_message_id_index ON public.platform_invoice_sends USING btree (provider_message_id);

CREATE INDEX point_transactions_business_id_index ON public.point_transactions USING btree (business_id);

CREATE INDEX point_transactions_customer_id_index ON public.point_transactions USING btree (customer_id);

CREATE INDEX point_transactions_customer_invoice_id_index ON public.point_transactions USING btree (customer_invoice_id);

CREATE INDEX point_transactions_customer_payment_id_index ON public.point_transactions USING btree (customer_payment_id);

CREATE INDEX point_transactions_order_id_index ON public.point_transactions USING btree (order_id);

CREATE INDEX pos_devices_activated_by_index ON public.pos_devices USING btree (activated_by);

CREATE INDEX pos_devices_bank_account_id_index ON public.pos_devices USING btree (bank_account_id);

CREATE INDEX pos_devices_branch_id_index ON public.pos_devices USING btree (branch_id);

CREATE INDEX pos_devices_business_id_branch_id_index ON public.pos_devices USING btree (business_id, branch_id);

CREATE INDEX pos_devices_business_id_status_index ON public.pos_devices USING btree (business_id, status);

CREATE INDEX pos_peripherals_business_id_pos_device_id_index ON public.pos_peripherals USING btree (business_id, pos_device_id);

CREATE UNIQUE INDEX pos_peripherals_one_receipt_printer ON public.pos_peripherals USING btree (pos_device_id) WHERE is_receipt_printer;

CREATE INDEX pos_peripherals_pos_device_id_index ON public.pos_peripherals USING btree (pos_device_id);

CREATE INDEX pos_till_tickets_business_id_index ON public.pos_till_tickets USING btree (business_id);

CREATE INDEX pos_till_tickets_cashier_id_index ON public.pos_till_tickets USING btree (cashier_id);

CREATE INDEX pos_till_tickets_session_hash_index ON public.pos_till_tickets USING btree (session_hash);

CREATE INDEX pos_till_tickets_user_id_index ON public.pos_till_tickets USING btree (user_id);

CREATE INDEX print_jobs_branch_idx ON public.print_jobs USING btree (branch_id);

CREATE INDEX print_jobs_business_status_idx ON public.print_jobs USING btree (business_id, status);

CREATE INDEX print_jobs_claimed_by_idx ON public.print_jobs USING btree (claimed_by_device_id);

CREATE INDEX print_jobs_confirmed_by_idx ON public.print_jobs USING btree (confirmed_by);

CREATE INDEX print_jobs_device_idx ON public.print_jobs USING btree (pos_device_id);

CREATE INDEX print_jobs_requeued_by_idx ON public.print_jobs USING btree (requeued_by);

CREATE INDEX print_jobs_subject_idx ON public.print_jobs USING btree (subject_type, subject_id);

CREATE INDEX product_addons_addon_id_index ON public.product_addons USING btree (addon_id);

CREATE INDEX product_addons_business_id_index ON public.product_addons USING btree (business_id);

CREATE INDEX product_images_business_id_index ON public.product_images USING btree (business_id);

CREATE INDEX product_images_product_id_sort_order_index ON public.product_images USING btree (product_id, sort_order);

CREATE INDEX product_variants_business_id_barcode_index ON public.product_variants USING btree (business_id, barcode);

CREATE INDEX product_variants_business_id_product_id_index ON public.product_variants USING btree (business_id, product_id);

CREATE INDEX product_variants_business_id_sku_index ON public.product_variants USING btree (business_id, sku);

CREATE INDEX product_variants_product_id_index ON public.product_variants USING btree (product_id);

CREATE INDEX products_boutique_id_index ON public.products USING btree (boutique_id);

CREATE INDEX products_business_id_index ON public.products USING btree (business_id);

CREATE INDEX products_category_id_index ON public.products USING btree (category_id);

CREATE INDEX projects_business_id_status_index ON public.projects USING btree (business_id, status);

CREATE INDEX projects_created_by_index ON public.projects USING btree (created_by);

CREATE INDEX projects_customer_id_index ON public.projects USING btree (customer_id);

CREATE INDEX purchase_order_items_purchase_order_id_index ON public.purchase_order_items USING btree (purchase_order_id);

CREATE INDEX purchase_orders_branch_id_index ON public.purchase_orders USING btree (branch_id);

CREATE INDEX purchase_orders_number_index ON public.purchase_orders USING btree (number);

CREATE INDEX purchase_orders_supplier_id_index ON public.purchase_orders USING btree (supplier_id);

CREATE INDEX quotation_items_product_id_index ON public.quotation_items USING btree (product_id);

CREATE INDEX quotation_items_quotation_id_index ON public.quotation_items USING btree (quotation_id);

CREATE INDEX quotations_business_id_status_index ON public.quotations USING btree (business_id, status);

CREATE INDEX quotations_created_by_index ON public.quotations USING btree (created_by);

CREATE INDEX quotations_customer_id_index ON public.quotations USING btree (customer_id);

CREATE INDEX quotations_customer_invoice_id_index ON public.quotations USING btree (customer_invoice_id);

CREATE INDEX quotations_project_id_index ON public.quotations USING btree (project_id);

CREATE INDEX recipe_items_component_product_id_index ON public.recipe_items USING btree (component_product_id);

CREATE INDEX recipe_items_owner_index ON public.recipe_items USING btree (business_id, product_id, variant_id);

CREATE INDEX recipe_items_product_id_index ON public.recipe_items USING btree (product_id);

CREATE INDEX recipe_items_variant_id_index ON public.recipe_items USING btree (variant_id);

CREATE INDEX reviews_business_id_status_index ON public.reviews USING btree (business_id, status);

CREATE INDEX reviews_customer_id_index ON public.reviews USING btree (customer_id);

CREATE UNIQUE INDEX reviews_one_order_review_unique ON public.reviews USING btree (order_id) WHERE ((type)::text = 'order'::text);

CREATE INDEX reviews_product_id_index ON public.reviews USING btree (product_id);

CREATE INDEX reviews_product_page_index ON public.reviews USING btree (business_id, product_id, type, status);

CREATE INDEX season_product_product_id_index ON public.season_product USING btree (product_id);

CREATE INDEX season_reminders_business_id_active_index ON public.season_reminders USING btree (business_id, active);

CREATE INDEX season_reminders_season_id_index ON public.season_reminders USING btree (season_id);

CREATE INDEX seasons_business_id_active_starts_at_ends_at_index ON public.seasons USING btree (business_id, active, starts_at, ends_at);

CREATE INDEX seasons_created_by_index ON public.seasons USING btree (created_by);

CREATE INDEX sessions_last_activity_index ON public.sessions USING btree (last_activity);

CREATE INDEX sessions_user_id_index ON public.sessions USING btree (user_id);

CREATE INDEX settings_business_id_index ON public.settings USING btree (business_id);

CREATE INDEX shift_movements_business_id_index ON public.shift_movements USING btree (business_id);

CREATE INDEX shift_movements_shift_id_type_index ON public.shift_movements USING btree (shift_id, type);

CREATE INDEX shifts_business_id_branch_id_status_index ON public.shifts USING btree (business_id, branch_id, status);

CREATE INDEX shifts_pos_device_id_index ON public.shifts USING btree (pos_device_id);

CREATE INDEX signup_request_documents_invoice_id_index ON public.signup_request_documents USING btree (invoice_id);

CREATE INDEX signup_request_documents_issued_by_index ON public.signup_request_documents USING btree (issued_by);

CREATE INDEX signup_request_sends_document_id_index ON public.signup_request_sends USING btree (document_id);

CREATE INDEX signup_request_sends_provider_message_id_index ON public.signup_request_sends USING btree (provider_message_id);

CREATE INDEX signup_request_sends_requested_by_index ON public.signup_request_sends USING btree (requested_by);

CREATE INDEX signup_request_sends_signup_request_id_index ON public.signup_request_sends USING btree (signup_request_id);

CREATE INDEX signup_requests_approved_by_index ON public.signup_requests USING btree (approved_by);

CREATE INDEX signup_requests_approved_document_id_index ON public.signup_requests USING btree (approved_document_id);

CREATE INDEX signup_requests_assigned_to_index ON public.signup_requests USING btree (assigned_to);

CREATE INDEX signup_requests_converts_business_id_index ON public.signup_requests USING btree (converts_business_id);

CREATE INDEX signup_requests_created_by_index ON public.signup_requests USING btree (created_by);

CREATE INDEX signup_requests_crm_lead_id_index ON public.signup_requests USING btree (crm_lead_id);

CREATE INDEX signup_requests_paid_by_index ON public.signup_requests USING btree (paid_by);

CREATE INDEX signup_requests_phone_index ON public.signup_requests USING btree (phone);

CREATE INDEX signup_requests_plan_id_index ON public.signup_requests USING btree (plan_id);

CREATE INDEX signup_requests_settled_by_index ON public.signup_requests USING btree (settled_by);

CREATE INDEX signup_requests_status_updated_at_index ON public.signup_requests USING btree (status, updated_at);

CREATE INDEX social_protection_rates_business_id_branch_code_party_index ON public.social_protection_rates USING btree (business_id, branch_code, party);

CREATE INDEX stock_adjustments_branch_id_index ON public.stock_adjustments USING btree (branch_id);

CREATE INDEX stock_adjustments_business_id_adjusted_at_index ON public.stock_adjustments USING btree (business_id, adjusted_at);

CREATE INDEX stock_adjustments_created_by_index ON public.stock_adjustments USING btree (created_by);

CREATE INDEX stock_adjustments_product_id_index ON public.stock_adjustments USING btree (product_id);

CREATE INDEX stock_count_covered_invoices_business_id_index ON public.stock_count_covered_invoices USING btree (business_id);

CREATE INDEX stock_count_covered_invoices_customer_invoice_id_index ON public.stock_count_covered_invoices USING btree (customer_invoice_id);

CREATE INDEX stock_counts_business_id_branch_id_status_index ON public.stock_counts USING btree (business_id, branch_id, status);

CREATE INDEX stock_transfers_business_id_transferred_at_index ON public.stock_transfers USING btree (business_id, transferred_at);

CREATE INDEX stock_transfers_created_by_index ON public.stock_transfers USING btree (created_by);

CREATE INDEX stock_transfers_from_branch_id_index ON public.stock_transfers USING btree (from_branch_id);

CREATE INDEX stock_transfers_product_id_index ON public.stock_transfers USING btree (product_id);

CREATE INDEX stock_transfers_to_branch_id_index ON public.stock_transfers USING btree (to_branch_id);

CREATE INDEX store_legal_versions_created_by_index ON public.store_legal_versions USING btree (created_by);

CREATE INDEX store_payment_intents_business_id_status_index ON public.store_payment_intents USING btree (business_id, status);

CREATE INDEX store_payment_intents_order_id_index ON public.store_payment_intents USING btree (order_id);

CREATE INDEX store_sites_draft_saved_by_index ON public.store_sites USING btree (draft_saved_by);

CREATE INDEX store_sites_published_version_id_index ON public.store_sites USING btree (published_version_id);

CREATE INDEX store_terms_versions_created_by_index ON public.store_terms_versions USING btree (created_by);

CREATE INDEX subscription_addon_plans_plan_id_index ON public.subscription_addon_plans USING btree (plan_id);

CREATE INDEX subscription_addon_sectors_sector_id_index ON public.subscription_addon_sectors USING btree (sector_id);

CREATE INDEX subscription_addons_kind_index ON public.subscription_addons USING btree (kind);

CREATE INDEX subscription_agreement_versions_business_id_index ON public.subscription_agreement_versions USING btree (business_id);

CREATE INDEX subscription_agreement_versions_changed_by_index ON public.subscription_agreement_versions USING btree (changed_by);

CREATE INDEX subscription_agreements_created_by_index ON public.subscription_agreements USING btree (created_by);

CREATE INDEX subscription_agreements_reference_plan_id_index ON public.subscription_agreements USING btree (reference_plan_id);

CREATE INDEX subscription_agreements_signup_request_id_index ON public.subscription_agreements USING btree (signup_request_id);

CREATE INDEX subscription_agreements_updated_by_index ON public.subscription_agreements USING btree (updated_by);

CREATE INDEX subscriptions_business_id_index ON public.subscriptions USING btree (business_id);

CREATE INDEX subscriptions_from_plan_id_index ON public.subscriptions USING btree (from_plan_id);

CREATE INDEX subscriptions_plan_id_index ON public.subscriptions USING btree (plan_id);

CREATE INDEX supplier_invoices_approved_by_index ON public.supplier_invoices USING btree (approved_by);

CREATE INDEX supplier_invoices_bank_account_id_index ON public.supplier_invoices USING btree (bank_account_id);

CREATE INDEX supplier_invoices_branch_id_index ON public.supplier_invoices USING btree (branch_id);

CREATE INDEX supplier_invoices_business_id_approval_status_index ON public.supplier_invoices USING btree (business_id, approval_status);

CREATE INDEX supplier_invoices_business_id_status_index ON public.supplier_invoices USING btree (business_id, status);

CREATE INDEX supplier_invoices_override_by_index ON public.supplier_invoices USING btree (override_by);

CREATE INDEX supplier_invoices_product_id_index ON public.supplier_invoices USING btree (product_id);

CREATE INDEX supplier_invoices_purchase_order_id_index ON public.supplier_invoices USING btree (purchase_order_id);

CREATE INDEX supplier_invoices_rejected_by_index ON public.supplier_invoices USING btree (rejected_by);

CREATE INDEX supplier_invoices_settlement_id_index ON public.supplier_invoices USING btree (settlement_id);

CREATE INDEX supplier_invoices_submitted_by_index ON public.supplier_invoices USING btree (submitted_by);

CREATE INDEX supplier_invoices_supplier_id_index ON public.supplier_invoices USING btree (supplier_id);

CREATE INDEX supplier_settlement_payment_lines_payment_id_index ON public.supplier_settlement_payment_lines USING btree (payment_id);

CREATE INDEX supplier_settlement_payment_lines_supplier_invoice_id_index ON public.supplier_settlement_payment_lines USING btree (supplier_invoice_id);

CREATE INDEX supplier_settlement_payments_bank_account_id_index ON public.supplier_settlement_payments USING btree (bank_account_id);

CREATE INDEX supplier_settlement_payments_paid_by_index ON public.supplier_settlement_payments USING btree (paid_by);

CREATE INDEX supplier_settlement_payments_reversed_by_index ON public.supplier_settlement_payments USING btree (reversed_by);

CREATE INDEX supplier_settlement_payments_settlement_id_index ON public.supplier_settlement_payments USING btree (settlement_id);

CREATE INDEX supplier_settlements_approved_by_index ON public.supplier_settlements USING btree (approved_by);

CREATE INDEX suppliers_business_id_index ON public.suppliers USING btree (business_id);

CREATE INDEX support_attachments_message_id_index ON public.support_attachments USING btree (message_id);

CREATE INDEX support_conversations_assigned_by_index ON public.support_conversations USING btree (assigned_by);

CREATE INDEX support_conversations_assigned_to_status_index ON public.support_conversations USING btree (assigned_to, status);

CREATE INDEX support_conversations_business_id_last_message_at_index ON public.support_conversations USING btree (business_id, last_message_at);

CREATE INDEX support_conversations_channel_index ON public.support_conversations USING btree (channel);

CREATE INDEX support_conversations_opened_by_index ON public.support_conversations USING btree (opened_by);

CREATE INDEX support_conversations_status_last_message_at_index ON public.support_conversations USING btree (status, last_message_at);

CREATE INDEX support_messages_conversation_id_id_index ON public.support_messages USING btree (conversation_id, id);

CREATE INDEX support_messages_sender_id_index ON public.support_messages USING btree (sender_id);

CREATE INDEX support_reads_user_id_index ON public.support_reads USING btree (user_id);

CREATE INDEX transactions_bank_account_id_index ON public.transactions USING btree (bank_account_id);

CREATE INDEX transactions_branch_id_index ON public.transactions USING btree (branch_id);

CREATE INDEX transactions_business_id_client_uuid_index ON public.transactions USING btree (business_id, client_uuid);

CREATE INDEX transactions_business_id_kind_index ON public.transactions USING btree (business_id, kind);

CREATE INDEX transactions_business_id_order_id_index ON public.transactions USING btree (business_id, order_id);

CREATE INDEX transactions_journal_entry_id_index ON public.transactions USING btree (journal_entry_id);

CREATE INDEX transactions_reference_index ON public.transactions USING btree (reference);

CREATE INDEX users_business_id_index ON public.users USING btree (business_id);

CREATE INDEX wa_inbound_recent_reply ON public.whatsapp_inbound_messages USING btree (business_id, from_phone, replied_at);

CREATE INDEX website_domains_business_id_type_index ON public.website_domains USING btree (business_id, type);

CREATE INDEX website_domains_status_last_checked_at_index ON public.website_domains USING btree (status, last_checked_at);

CREATE INDEX website_domains_website_id_is_primary_index ON public.website_domains USING btree (website_id, is_primary);

CREATE INDEX website_pages_business_id_website_id_index ON public.website_pages USING btree (business_id, website_id);

CREATE INDEX website_sections_business_id_index ON public.website_sections USING btree (business_id);

CREATE INDEX website_sections_page_id_index ON public.website_sections USING btree (page_id);

CREATE INDEX website_sections_website_id_page_id_position_index ON public.website_sections USING btree (website_id, page_id, "position");

CREATE INDEX website_sections_website_id_slot_index ON public.website_sections USING btree (website_id, slot);

CREATE INDEX website_versions_created_by_index ON public.website_versions USING btree (created_by);

CREATE INDEX website_versions_store_number ON public.website_versions USING btree (business_id, kind, number);

CREATE INDEX websites_created_by_index ON public.websites USING btree (created_by);

CREATE INDEX websites_published_version_id_index ON public.websites USING btree (published_version_id);

CREATE INDEX whatsapp_billing_events_business_id_id_index ON public.whatsapp_billing_events USING btree (business_id, id);

CREATE INDEX whatsapp_billing_events_by_id_index ON public.whatsapp_billing_events USING btree (by_id);

CREATE INDEX whatsapp_billing_events_trial_id_index ON public.whatsapp_billing_events USING btree (trial_id);

CREATE INDEX whatsapp_billing_trials_business_id_index ON public.whatsapp_billing_trials USING btree (business_id);

CREATE INDEX whatsapp_billing_trials_opened_by_index ON public.whatsapp_billing_trials USING btree (opened_by);

CREATE INDEX whatsapp_billing_trials_state_index ON public.whatsapp_billing_trials USING btree (state);

CREATE INDEX whatsapp_billings_state_index ON public.whatsapp_billings USING btree (state);

CREATE INDEX whatsapp_billings_waba_id_index ON public.whatsapp_billings USING btree (waba_id);

CREATE INDEX whatsapp_campaign_recipients_business_id_phone_sent_at_index ON public.whatsapp_campaign_recipients USING btree (business_id, phone, sent_at);

CREATE INDEX whatsapp_campaign_recipients_campaign_id_status_index ON public.whatsapp_campaign_recipients USING btree (campaign_id, status);

CREATE INDEX whatsapp_campaign_recipients_customer_id_index ON public.whatsapp_campaign_recipients USING btree (customer_id);

CREATE INDEX whatsapp_campaign_recipients_wamid_index ON public.whatsapp_campaign_recipients USING btree (wamid);

CREATE INDEX whatsapp_campaign_templates_created_by_index ON public.whatsapp_campaign_templates USING btree (created_by);

CREATE INDEX whatsapp_campaign_templates_waba_id_meta_name_index ON public.whatsapp_campaign_templates USING btree (waba_id, meta_name);

CREATE INDEX whatsapp_campaigns_business_id_created_at_index ON public.whatsapp_campaigns USING btree (business_id, created_at);

CREATE INDEX whatsapp_campaigns_created_by_index ON public.whatsapp_campaigns USING btree (created_by);

CREATE INDEX whatsapp_campaigns_status_scheduled_at_index ON public.whatsapp_campaigns USING btree (status, scheduled_at);

CREATE INDEX whatsapp_campaigns_template_id_index ON public.whatsapp_campaigns USING btree (template_id);

CREATE INDEX whatsapp_campaigns_whatsapp_connection_id_index ON public.whatsapp_campaigns USING btree (whatsapp_connection_id);

CREATE INDEX whatsapp_chat_attachments_business_id_index ON public.whatsapp_chat_attachments USING btree (business_id);

CREATE INDEX whatsapp_chat_attachments_message_id_index ON public.whatsapp_chat_attachments USING btree (message_id);

CREATE INDEX whatsapp_chat_messages_business_id_direction_id_index ON public.whatsapp_chat_messages USING btree (business_id, direction, id);

CREATE INDEX whatsapp_chat_messages_chat_id_id_index ON public.whatsapp_chat_messages USING btree (chat_id, id);

CREATE INDEX whatsapp_chat_messages_sender_user_id_index ON public.whatsapp_chat_messages USING btree (sender_user_id);

CREATE INDEX whatsapp_chat_messages_whatsapp_connection_id_index ON public.whatsapp_chat_messages USING btree (whatsapp_connection_id);

CREATE INDEX whatsapp_chat_reads_business_id_index ON public.whatsapp_chat_reads USING btree (business_id);

CREATE INDEX whatsapp_chat_reads_user_id_index ON public.whatsapp_chat_reads USING btree (user_id);

CREATE INDEX whatsapp_chats_business_id_last_message_at_index ON public.whatsapp_chats USING btree (business_id, last_message_at);

CREATE INDEX whatsapp_chats_customer_id_index ON public.whatsapp_chats USING btree (customer_id);

CREATE INDEX whatsapp_chats_whatsapp_connection_id_index ON public.whatsapp_chats USING btree (whatsapp_connection_id);

CREATE INDEX whatsapp_client_links_business_id_id_index ON public.whatsapp_client_links USING btree (business_id, id);

CREATE INDEX whatsapp_client_links_connected_at_index ON public.whatsapp_client_links USING btree (connected_at);

CREATE INDEX whatsapp_client_links_created_by_index ON public.whatsapp_client_links USING btree (created_by);

CREATE INDEX whatsapp_client_links_whatsapp_connection_id_index ON public.whatsapp_client_links USING btree (whatsapp_connection_id);

CREATE INDEX whatsapp_connections_business_id_status_index ON public.whatsapp_connections USING btree (business_id, status);

CREATE INDEX whatsapp_connections_connected_by_user_id_index ON public.whatsapp_connections USING btree (connected_by_user_id);

CREATE INDEX whatsapp_connections_owner_type_status_index ON public.whatsapp_connections USING btree (owner_type, status);

CREATE INDEX whatsapp_contacts_business_id_phone_index ON public.whatsapp_contacts USING btree (business_id, phone);

CREATE INDEX whatsapp_contacts_whatsapp_connection_id_index ON public.whatsapp_contacts USING btree (whatsapp_connection_id);

CREATE INDEX whatsapp_flow_runs_due_index ON public.whatsapp_flow_runs USING btree (due_at) WHERE ((status)::text = ANY ((ARRAY['waiting'::character varying, 'sending'::character varying])::text[]));

CREATE INDEX whatsapp_flow_runs_log_index ON public.whatsapp_flow_runs USING btree (business_id, id);

CREATE INDEX whatsapp_flow_runs_phone_index ON public.whatsapp_flow_runs USING btree (business_id, recipient_phone);

CREATE INDEX whatsapp_flow_runs_wamid_index ON public.whatsapp_flow_runs USING btree (wamid) WHERE (wamid IS NOT NULL);

CREATE INDEX whatsapp_flows_business_id_index ON public.whatsapp_flows USING btree (business_id);

CREATE INDEX whatsapp_flows_created_by_index ON public.whatsapp_flows USING btree (created_by);

CREATE INDEX whatsapp_flows_published_index ON public.whatsapp_flows USING btree (business_id, event) WHERE ((status)::text = 'published'::text);

CREATE INDEX whatsapp_inbound_messages_whatsapp_connection_id_index ON public.whatsapp_inbound_messages USING btree (whatsapp_connection_id);

CREATE INDEX whatsapp_message_packs_business_id_status_index ON public.whatsapp_message_packs USING btree (business_id, status);

CREATE INDEX whatsapp_message_packs_invoice_id_index ON public.whatsapp_message_packs USING btree (invoice_id);

CREATE INDEX whatsapp_message_prices_business_id_created_at_index ON public.whatsapp_message_prices USING btree (business_id, created_at);

CREATE INDEX whatsapp_message_prices_owner_type_created_at_index ON public.whatsapp_message_prices USING btree (owner_type, created_at);

CREATE INDEX whatsapp_message_prices_waba_id_delivered_at_index ON public.whatsapp_message_prices USING btree (waba_id, delivered_at);

CREATE INDEX whatsapp_message_prices_whatsapp_connection_id_index ON public.whatsapp_message_prices USING btree (whatsapp_connection_id);

CREATE INDEX whatsapp_messages_business_id_created_at_index ON public.whatsapp_messages USING btree (business_id, created_at);

CREATE INDEX whatsapp_messages_business_id_quota_consumed_created_at_index ON public.whatsapp_messages USING btree (business_id, quota_consumed, created_at);

CREATE INDEX whatsapp_messages_customer_id_index ON public.whatsapp_messages USING btree (customer_id);

CREATE INDEX whatsapp_messages_customer_invoice_id_index ON public.whatsapp_messages USING btree (customer_invoice_id);

CREATE INDEX whatsapp_messages_order_id_event_type_index ON public.whatsapp_messages USING btree (order_id, event_type);

CREATE INDEX whatsapp_messages_provider_message_id_index ON public.whatsapp_messages USING btree (provider_message_id);

CREATE INDEX whatsapp_messages_whatsapp_connection_id_index ON public.whatsapp_messages USING btree (whatsapp_connection_id);

CREATE INDEX whatsapp_order_sessions_business_id_state_index ON public.whatsapp_order_sessions USING btree (business_id, state);

CREATE INDEX whatsapp_order_sessions_chat_id_index ON public.whatsapp_order_sessions USING btree (chat_id);

CREATE INDEX whatsapp_order_sessions_customer_id_index ON public.whatsapp_order_sessions USING btree (customer_id);

CREATE INDEX whatsapp_order_sessions_customer_invoice_id_index ON public.whatsapp_order_sessions USING btree (customer_invoice_id);

CREATE INDEX whatsapp_order_sessions_payment_link_id_index ON public.whatsapp_order_sessions USING btree (payment_link_id);

CREATE INDEX whatsapp_sender_adoptions_adopted_at_index ON public.whatsapp_sender_adoptions USING btree (adopted_at);

CREATE INDEX whatsapp_sender_adoptions_business_id_id_index ON public.whatsapp_sender_adoptions USING btree (business_id, id);

CREATE INDEX whatsapp_sender_adoptions_started_by_index ON public.whatsapp_sender_adoptions USING btree (started_by);

CREATE INDEX whatsapp_sender_adoptions_state_next_check_at_index ON public.whatsapp_sender_adoptions USING btree (state, next_check_at);

CREATE INDEX whatsapp_sender_adoptions_whatsapp_connection_id_index ON public.whatsapp_sender_adoptions USING btree (whatsapp_connection_id);

CREATE INDEX whatsapp_template_mappings_business_id_index ON public.whatsapp_template_mappings USING btree (business_id);

CREATE TRIGGER boutique_policy_lines_read_collection BEFORE UPDATE OF boutique_settlement_id ON public.order_items FOR EACH ROW WHEN (((new.boutique_policy IS NOT NULL) AND (new.boutique_settlement_id IS DISTINCT FROM old.boutique_settlement_id))) EXECUTE FUNCTION public.boutique_policy_line_is_carried_by_code_that_reads_collection();

CREATE TRIGGER boutique_policy_pieces_read_collection BEFORE UPDATE OF boutique_settlement_id ON public.boutique_component_dues FOR EACH ROW WHEN ((new.waits AND (new.boutique_settlement_id IS DISTINCT FROM old.boutique_settlement_id))) EXECUTE FUNCTION public.boutique_policy_line_is_carried_by_code_that_reads_collection();

CREATE TRIGGER boutique_policy_sheet_holds_are_read BEFORE UPDATE OF status ON public.expenses FOR EACH ROW WHEN ((((new.status)::text = 'مدفوع'::text) AND ((old.status)::text IS DISTINCT FROM (new.status)::text))) EXECUTE FUNCTION public.boutique_policy_sheet_is_paid_by_code_that_read_its_holds();

CREATE TRIGGER boutique_sheet_holds_are_read BEFORE UPDATE OF status ON public.expenses FOR EACH ROW WHEN ((((new.status)::text = 'مدفوع'::text) AND ((old.status)::text IS DISTINCT FROM (new.status)::text))) EXECUTE FUNCTION public.boutique_sheet_is_paid_by_code_that_read_its_holds();

CREATE TRIGGER boutique_sheet_pieces_holds_are_read BEFORE UPDATE OF components_paid_at ON public.boutique_settlements FOR EACH ROW WHEN (((new.components_paid_at IS NOT NULL) AND (old.components_paid_at IS NULL))) EXECUTE FUNCTION public.boutique_sheet_pieces_are_paid_by_code_that_read_their_holds();

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_parent_id_foreign FOREIGN KEY (parent_id) REFERENCES public.accounts(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.addon_orders
    ADD CONSTRAINT addon_orders_business_addon_id_foreign FOREIGN KEY (business_addon_id) REFERENCES public.business_addons(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.addon_orders
    ADD CONSTRAINT addon_orders_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.addon_orders
    ADD CONSTRAINT addon_orders_invoice_id_foreign FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.addon_orders
    ADD CONSTRAINT addon_orders_requested_by_foreign FOREIGN KEY (requested_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.addon_orders
    ADD CONSTRAINT addon_orders_subscription_addon_id_foreign FOREIGN KEY (subscription_addon_id) REFERENCES public.subscription_addons(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.addons
    ADD CONSTRAINT addons_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.addons
    ADD CONSTRAINT addons_inventory_product_id_foreign FOREIGN KEY (inventory_product_id) REFERENCES public.products(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.addons
    ADD CONSTRAINT addons_product_id_foreign FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.bank_accounts
    ADD CONSTRAINT bank_accounts_account_id_foreign FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.bank_accounts
    ADD CONSTRAINT bank_accounts_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.bank_statement_lines
    ADD CONSTRAINT bank_statement_lines_bank_account_id_foreign FOREIGN KEY (bank_account_id) REFERENCES public.bank_accounts(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.bank_statement_lines
    ADD CONSTRAINT bank_statement_lines_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.bio_handles
    ADD CONSTRAINT bio_handles_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.bio_pages
    ADD CONSTRAINT bio_pages_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.bio_pages
    ADD CONSTRAINT bio_pages_published_version_id_foreign FOREIGN KEY (published_version_id) REFERENCES public.bio_versions(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.bio_versions
    ADD CONSTRAINT bio_versions_bio_page_id_foreign FOREIGN KEY (bio_page_id) REFERENCES public.bio_pages(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.bio_versions
    ADD CONSTRAINT bio_versions_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.bio_versions
    ADD CONSTRAINT bio_versions_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.bio_visits
    ADD CONSTRAINT bio_visits_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_classifications
    ADD CONSTRAINT boutique_classifications_boutique_id_foreign FOREIGN KEY (boutique_id) REFERENCES public.boutiques(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_classifications
    ADD CONSTRAINT boutique_classifications_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_component_dues
    ADD CONSTRAINT boutique_component_dues_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_component_dues
    ADD CONSTRAINT boutique_component_dues_order_id_foreign FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_component_dues
    ADD CONSTRAINT boutique_component_dues_order_item_addon_id_foreign FOREIGN KEY (order_item_addon_id) REFERENCES public.order_item_addons(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.boutique_component_dues
    ADD CONSTRAINT boutique_component_dues_order_item_id_foreign FOREIGN KEY (order_item_id) REFERENCES public.order_items(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.boutique_credit_offsets
    ADD CONSTRAINT boutique_credit_offsets_boutique_settlement_id_foreign FOREIGN KEY (boutique_settlement_id) REFERENCES public.boutique_settlements(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_credit_offsets
    ADD CONSTRAINT boutique_credit_offsets_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_credit_offsets
    ADD CONSTRAINT boutique_credit_offsets_credit_id_foreign FOREIGN KEY (credit_id) REFERENCES public.boutique_component_dues(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_invoice_lines
    ADD CONSTRAINT boutique_invoice_lines_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_invoice_lines
    ADD CONSTRAINT boutique_invoice_lines_customer_invoice_id_foreign FOREIGN KEY (customer_invoice_id) REFERENCES public.customer_invoices(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_invoice_lines
    ADD CONSTRAINT boutique_invoice_lines_customer_invoice_item_id_foreign FOREIGN KEY (customer_invoice_item_id) REFERENCES public.customer_invoice_items(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_invoice_returns
    ADD CONSTRAINT boutique_invoice_returns_boutique_invoice_line_id_foreign FOREIGN KEY (boutique_invoice_line_id) REFERENCES public.boutique_invoice_lines(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_invoice_returns
    ADD CONSTRAINT boutique_invoice_returns_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_invoice_returns
    ADD CONSTRAINT boutique_invoice_returns_customer_credit_note_id_foreign FOREIGN KEY (customer_credit_note_id) REFERENCES public.customer_credit_notes(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.boutique_piece_checks
    ADD CONSTRAINT boutique_piece_checks_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_price_agreement_endings
    ADD CONSTRAINT boutique_price_agreement_endings_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_price_agreements
    ADD CONSTRAINT boutique_price_agreements_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_return_recoveries
    ADD CONSTRAINT boutique_return_recoveries_boutique_return_id_foreign FOREIGN KEY (boutique_return_id) REFERENCES public.boutique_returns(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_return_recoveries
    ADD CONSTRAINT boutique_return_recoveries_boutique_settlement_id_foreign FOREIGN KEY (boutique_settlement_id) REFERENCES public.boutique_settlements(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_return_recoveries
    ADD CONSTRAINT boutique_return_recoveries_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_returns
    ADD CONSTRAINT boutique_returns_boutique_settlement_id_foreign FOREIGN KEY (boutique_settlement_id) REFERENCES public.boutique_settlements(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_returns
    ADD CONSTRAINT boutique_returns_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_settlements
    ADD CONSTRAINT boutique_settlements_boutique_id_foreign FOREIGN KEY (boutique_id) REFERENCES public.boutiques(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_settlements
    ADD CONSTRAINT boutique_settlements_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_settlements
    ADD CONSTRAINT boutique_settlements_expense_id_foreign FOREIGN KEY (expense_id) REFERENCES public.expenses(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.boutique_sheet_holds
    ADD CONSTRAINT boutique_sheet_holds_boutique_invoice_line_id_foreign FOREIGN KEY (boutique_invoice_line_id) REFERENCES public.boutique_invoice_lines(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_sheet_holds
    ADD CONSTRAINT boutique_sheet_holds_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutique_sheet_payments
    ADD CONSTRAINT boutique_sheet_payments_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.boutiques
    ADD CONSTRAINT boutiques_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.branch_google_places
    ADD CONSTRAINT branch_google_places_branch_id_foreign FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.branch_google_places
    ADD CONSTRAINT branch_google_places_linked_by_foreign FOREIGN KEY (linked_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.branch_operation_events
    ADD CONSTRAINT branch_operation_events_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.branch_operation_events
    ADD CONSTRAINT branch_operation_events_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.branch_supply_request_lines
    ADD CONSTRAINT branch_supply_request_lines_branch_supply_request_id_foreign FOREIGN KEY (branch_supply_request_id) REFERENCES public.branch_supply_requests(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.branch_supply_request_lines
    ADD CONSTRAINT branch_supply_request_lines_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.branch_supply_request_lines
    ADD CONSTRAINT branch_supply_request_lines_product_id_foreign FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.branch_supply_request_lines
    ADD CONSTRAINT branch_supply_request_lines_source_branch_id_foreign FOREIGN KEY (source_branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.branch_supply_requests
    ADD CONSTRAINT branch_supply_requests_branch_id_foreign FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.branch_supply_requests
    ADD CONSTRAINT branch_supply_requests_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.branch_supply_requests
    ADD CONSTRAINT branch_supply_requests_decided_by_foreign FOREIGN KEY (decided_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.branch_supply_requests
    ADD CONSTRAINT branch_supply_requests_requested_by_foreign FOREIGN KEY (requested_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.branch_transfer_lines
    ADD CONSTRAINT branch_transfer_lines_branch_transfer_id_foreign FOREIGN KEY (branch_transfer_id) REFERENCES public.branch_transfers(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.branch_transfer_lines
    ADD CONSTRAINT branch_transfer_lines_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.branch_transfer_lines
    ADD CONSTRAINT branch_transfer_lines_product_id_foreign FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.branch_transfers
    ADD CONSTRAINT branch_transfers_approved_by_foreign FOREIGN KEY (approved_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.branch_transfers
    ADD CONSTRAINT branch_transfers_branch_supply_request_id_foreign FOREIGN KEY (branch_supply_request_id) REFERENCES public.branch_supply_requests(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.branch_transfers
    ADD CONSTRAINT branch_transfers_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.branch_transfers
    ADD CONSTRAINT branch_transfers_dispatched_by_foreign FOREIGN KEY (dispatched_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.branch_transfers
    ADD CONSTRAINT branch_transfers_from_branch_id_foreign FOREIGN KEY (from_branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.branch_transfers
    ADD CONSTRAINT branch_transfers_prepared_by_foreign FOREIGN KEY (prepared_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.branch_transfers
    ADD CONSTRAINT branch_transfers_received_by_foreign FOREIGN KEY (received_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.branch_transfers
    ADD CONSTRAINT branch_transfers_requested_by_foreign FOREIGN KEY (requested_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.branch_transfers
    ADD CONSTRAINT branch_transfers_responsible_user_id_foreign FOREIGN KEY (responsible_user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.branch_transfers
    ADD CONSTRAINT branch_transfers_to_branch_id_foreign FOREIGN KEY (to_branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.branch_user
    ADD CONSTRAINT branch_user_branch_id_foreign FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.branch_user
    ADD CONSTRAINT branch_user_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.branches
    ADD CONSTRAINT branches_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.business_addons
    ADD CONSTRAINT business_addons_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.business_addons
    ADD CONSTRAINT business_addons_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.business_addons
    ADD CONSTRAINT business_addons_subscription_addon_id_foreign FOREIGN KEY (subscription_addon_id) REFERENCES public.subscription_addons(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.business_archives
    ADD CONSTRAINT business_archives_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.business_archives
    ADD CONSTRAINT business_archives_generated_by_foreign FOREIGN KEY (generated_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.business_purges
    ADD CONSTRAINT business_purges_requested_by_foreign FOREIGN KEY (requested_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.business_sectors
    ADD CONSTRAINT business_sectors_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.business_sectors
    ADD CONSTRAINT business_sectors_sector_id_foreign FOREIGN KEY (sector_id) REFERENCES public.sectors(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.businesses
    ADD CONSTRAINT businesses_plan_id_foreign FOREIGN KEY (plan_id) REFERENCES public.plans(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.businesses
    ADD CONSTRAINT businesses_sector_id_foreign FOREIGN KEY (sector_id) REFERENCES public.sectors(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.channel_automation_runs
    ADD CONSTRAINT channel_automation_runs_automation_id_foreign FOREIGN KEY (automation_id) REFERENCES public.channel_automations(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.channel_automation_runs
    ADD CONSTRAINT channel_automation_runs_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.channel_automations
    ADD CONSTRAINT channel_automations_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.channel_automations
    ADD CONSTRAINT channel_automations_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.channel_automations
    ADD CONSTRAINT channel_automations_product_id_foreign FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.coupon_redemptions
    ADD CONSTRAINT coupon_redemptions_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.coupon_redemptions
    ADD CONSTRAINT coupon_redemptions_coupon_id_foreign FOREIGN KEY (coupon_id) REFERENCES public.coupons(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.coupon_redemptions
    ADD CONSTRAINT coupon_redemptions_order_id_foreign FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.coupon_redemptions
    ADD CONSTRAINT coupon_redemptions_store_payment_intent_id_foreign FOREIGN KEY (store_payment_intent_id) REFERENCES public.store_payment_intents(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.coupons
    ADD CONSTRAINT coupons_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.crm_ai_feedback
    ADD CONSTRAINT crm_ai_feedback_lead_id_foreign FOREIGN KEY (lead_id) REFERENCES public.crm_leads(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.crm_ai_feedback
    ADD CONSTRAINT crm_ai_feedback_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.crm_attachments
    ADD CONSTRAINT crm_attachments_message_id_foreign FOREIGN KEY (message_id) REFERENCES public.crm_messages(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.crm_leads
    ADD CONSTRAINT crm_leads_assigned_by_foreign FOREIGN KEY (assigned_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.crm_leads
    ADD CONSTRAINT crm_leads_assigned_to_foreign FOREIGN KEY (assigned_to) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.crm_leads
    ADD CONSTRAINT crm_leads_converted_business_id_foreign FOREIGN KEY (converted_business_id) REFERENCES public.businesses(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.crm_leads
    ADD CONSTRAINT crm_leads_interested_plan_id_foreign FOREIGN KEY (interested_plan_id) REFERENCES public.plans(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.crm_messages
    ADD CONSTRAINT crm_messages_lead_id_foreign FOREIGN KEY (lead_id) REFERENCES public.crm_leads(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.crm_messages
    ADD CONSTRAINT crm_messages_sender_id_foreign FOREIGN KEY (sender_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.crm_notes
    ADD CONSTRAINT crm_notes_lead_id_foreign FOREIGN KEY (lead_id) REFERENCES public.crm_leads(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.crm_notes
    ADD CONSTRAINT crm_notes_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.crm_reads
    ADD CONSTRAINT crm_reads_lead_id_foreign FOREIGN KEY (lead_id) REFERENCES public.crm_leads(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.crm_reads
    ADD CONSTRAINT crm_reads_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.crm_stage_events
    ADD CONSTRAINT crm_stage_events_lead_id_foreign FOREIGN KEY (lead_id) REFERENCES public.crm_leads(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.crm_stage_events
    ADD CONSTRAINT crm_stage_events_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.crm_tasks
    ADD CONSTRAINT crm_tasks_assigned_to_foreign FOREIGN KEY (assigned_to) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.crm_tasks
    ADD CONSTRAINT crm_tasks_completed_by_foreign FOREIGN KEY (completed_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.crm_tasks
    ADD CONSTRAINT crm_tasks_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.crm_tasks
    ADD CONSTRAINT crm_tasks_lead_id_foreign FOREIGN KEY (lead_id) REFERENCES public.crm_leads(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.crm_website_inquiry_reads
    ADD CONSTRAINT crm_website_inquiry_reads_lead_id_foreign FOREIGN KEY (lead_id) REFERENCES public.crm_leads(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.crm_website_inquiry_reads
    ADD CONSTRAINT crm_website_inquiry_reads_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.currencies
    ADD CONSTRAINT currencies_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.custom_alerts
    ADD CONSTRAINT custom_alerts_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.custom_alerts
    ADD CONSTRAINT custom_alerts_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.custom_order_field_options
    ADD CONSTRAINT custom_order_field_options_field_id_foreign FOREIGN KEY (field_id) REFERENCES public.custom_order_fields(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.custom_order_fields
    ADD CONSTRAINT custom_order_fields_template_id_foreign FOREIGN KEY (template_id) REFERENCES public.custom_order_templates(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.custom_order_templates
    ADD CONSTRAINT custom_order_templates_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_addresses
    ADD CONSTRAINT customer_addresses_customer_id_foreign FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_credit_note_orders
    ADD CONSTRAINT customer_credit_note_orders_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_credit_note_orders
    ADD CONSTRAINT customer_credit_note_orders_customer_credit_note_id_foreign FOREIGN KEY (customer_credit_note_id) REFERENCES public.customer_credit_notes(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_credit_note_orders
    ADD CONSTRAINT customer_credit_note_orders_customer_invoice_id_foreign FOREIGN KEY (customer_invoice_id) REFERENCES public.customer_invoices(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_credit_note_orders
    ADD CONSTRAINT customer_credit_note_orders_linked_by_foreign FOREIGN KEY (linked_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_credit_note_orders
    ADD CONSTRAINT customer_credit_note_orders_order_id_foreign FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_credit_notes
    ADD CONSTRAINT customer_credit_notes_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_credit_notes
    ADD CONSTRAINT customer_credit_notes_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_credit_notes
    ADD CONSTRAINT customer_credit_notes_customer_invoice_id_foreign FOREIGN KEY (customer_invoice_id) REFERENCES public.customer_invoices(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_credit_notes
    ADD CONSTRAINT customer_credit_notes_order_id_foreign FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_credit_notes
    ADD CONSTRAINT customer_credit_notes_revision_id_foreign FOREIGN KEY (revision_id) REFERENCES public.customer_invoice_revisions(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_debit_notes
    ADD CONSTRAINT customer_debit_notes_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_debit_notes
    ADD CONSTRAINT customer_debit_notes_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_debit_notes
    ADD CONSTRAINT customer_debit_notes_customer_invoice_id_foreign FOREIGN KEY (customer_invoice_id) REFERENCES public.customer_invoices(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_debit_notes
    ADD CONSTRAINT customer_debit_notes_revision_id_foreign FOREIGN KEY (revision_id) REFERENCES public.customer_invoice_revisions(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_invoice_attachments
    ADD CONSTRAINT customer_invoice_attachments_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_invoice_attachments
    ADD CONSTRAINT customer_invoice_attachments_customer_invoice_id_foreign FOREIGN KEY (customer_invoice_id) REFERENCES public.customer_invoices(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_invoice_attachments
    ADD CONSTRAINT customer_invoice_attachments_uploaded_by_foreign FOREIGN KEY (uploaded_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_invoice_items
    ADD CONSTRAINT customer_invoice_items_addon_id_foreign FOREIGN KEY (addon_id) REFERENCES public.addons(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_invoice_items
    ADD CONSTRAINT customer_invoice_items_customer_invoice_id_foreign FOREIGN KEY (customer_invoice_id) REFERENCES public.customer_invoices(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_invoice_items
    ADD CONSTRAINT customer_invoice_items_order_item_id_foreign FOREIGN KEY (order_item_id) REFERENCES public.order_items(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_invoice_items
    ADD CONSTRAINT customer_invoice_items_parent_item_id_foreign FOREIGN KEY (parent_item_id) REFERENCES public.customer_invoice_items(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_invoice_items
    ADD CONSTRAINT customer_invoice_items_product_id_foreign FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_invoice_orders
    ADD CONSTRAINT customer_invoice_orders_customer_invoice_id_foreign FOREIGN KEY (customer_invoice_id) REFERENCES public.customer_invoices(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_invoice_orders
    ADD CONSTRAINT customer_invoice_orders_order_id_foreign FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_invoice_preparations
    ADD CONSTRAINT customer_invoice_preparations_activated_by_foreign FOREIGN KEY (activated_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_invoice_preparations
    ADD CONSTRAINT customer_invoice_preparations_activation_payment_id_foreign FOREIGN KEY (activation_payment_id) REFERENCES public.customer_payments(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_invoice_preparations
    ADD CONSTRAINT customer_invoice_preparations_branch_id_foreign FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_invoice_preparations
    ADD CONSTRAINT customer_invoice_preparations_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_invoice_preparations
    ADD CONSTRAINT customer_invoice_preparations_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_invoice_preparations
    ADD CONSTRAINT customer_invoice_preparations_customer_invoice_id_foreign FOREIGN KEY (customer_invoice_id) REFERENCES public.customer_invoices(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_invoice_revisions
    ADD CONSTRAINT customer_invoice_revisions_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_invoice_revisions
    ADD CONSTRAINT customer_invoice_revisions_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_invoice_revisions
    ADD CONSTRAINT customer_invoice_revisions_customer_invoice_id_foreign FOREIGN KEY (customer_invoice_id) REFERENCES public.customer_invoices(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_invoice_stock_exemptions
    ADD CONSTRAINT customer_invoice_stock_exemptions_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_invoices
    ADD CONSTRAINT customer_invoices_branch_id_foreign FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_invoices
    ADD CONSTRAINT customer_invoices_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_invoices
    ADD CONSTRAINT customer_invoices_cancelled_by_foreign FOREIGN KEY (cancelled_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_invoices
    ADD CONSTRAINT customer_invoices_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_invoices
    ADD CONSTRAINT customer_invoices_customer_id_foreign FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.customer_invoices
    ADD CONSTRAINT customer_invoices_project_id_foreign FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_invoices
    ADD CONSTRAINT customer_invoices_replaces_invoice_id_foreign FOREIGN KEY (replaces_invoice_id) REFERENCES public.customer_invoices(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_payment_allocations
    ADD CONSTRAINT customer_payment_allocations_customer_invoice_id_foreign FOREIGN KEY (customer_invoice_id) REFERENCES public.customer_invoices(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_payment_allocations
    ADD CONSTRAINT customer_payment_allocations_customer_payment_id_foreign FOREIGN KEY (customer_payment_id) REFERENCES public.customer_payments(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_payment_links
    ADD CONSTRAINT customer_payment_links_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_payment_links
    ADD CONSTRAINT customer_payment_links_cancelled_by_foreign FOREIGN KEY (cancelled_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_payment_links
    ADD CONSTRAINT customer_payment_links_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_payment_links
    ADD CONSTRAINT customer_payment_links_customer_id_foreign FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.customer_payment_links
    ADD CONSTRAINT customer_payment_links_customer_invoice_id_foreign FOREIGN KEY (customer_invoice_id) REFERENCES public.customer_invoices(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_payment_links
    ADD CONSTRAINT customer_payment_links_customer_payment_id_foreign FOREIGN KEY (customer_payment_id) REFERENCES public.customer_payments(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_payments
    ADD CONSTRAINT customer_payments_bank_account_id_foreign FOREIGN KEY (bank_account_id) REFERENCES public.bank_accounts(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_payments
    ADD CONSTRAINT customer_payments_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_payments
    ADD CONSTRAINT customer_payments_cancelled_by_foreign FOREIGN KEY (cancelled_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_payments
    ADD CONSTRAINT customer_payments_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_payments
    ADD CONSTRAINT customer_payments_customer_id_foreign FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.customer_portal_links
    ADD CONSTRAINT customer_portal_links_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_portal_links
    ADD CONSTRAINT customer_portal_links_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_portal_links
    ADD CONSTRAINT customer_portal_links_customer_id_foreign FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_portal_links
    ADD CONSTRAINT customer_portal_links_revoked_by_foreign FOREIGN KEY (revoked_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_portal_requests
    ADD CONSTRAINT customer_portal_requests_approved_by_foreign FOREIGN KEY (approved_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customer_portal_requests
    ADD CONSTRAINT customer_portal_requests_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_portal_requests
    ADD CONSTRAINT customer_portal_requests_customer_id_foreign FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_portal_sessions
    ADD CONSTRAINT customer_portal_sessions_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_portal_sessions
    ADD CONSTRAINT customer_portal_sessions_customer_id_foreign FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_portal_sessions
    ADD CONSTRAINT customer_portal_sessions_link_id_foreign FOREIGN KEY (link_id) REFERENCES public.customer_portal_links(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT customers_branch_id_foreign FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT customers_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.delivery_note_items
    ADD CONSTRAINT delivery_note_items_customer_invoice_item_id_foreign FOREIGN KEY (customer_invoice_item_id) REFERENCES public.customer_invoice_items(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.delivery_note_items
    ADD CONSTRAINT delivery_note_items_delivery_note_id_foreign FOREIGN KEY (delivery_note_id) REFERENCES public.delivery_notes(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.delivery_note_items
    ADD CONSTRAINT delivery_note_items_product_id_foreign FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.delivery_notes
    ADD CONSTRAINT delivery_notes_branch_id_foreign FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.delivery_notes
    ADD CONSTRAINT delivery_notes_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.delivery_notes
    ADD CONSTRAINT delivery_notes_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.delivery_notes
    ADD CONSTRAINT delivery_notes_customer_id_foreign FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.delivery_notes
    ADD CONSTRAINT delivery_notes_customer_invoice_id_foreign FOREIGN KEY (customer_invoice_id) REFERENCES public.customer_invoices(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.delivery_notes
    ADD CONSTRAINT delivery_notes_order_id_foreign FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.delivery_notes
    ADD CONSTRAINT delivery_notes_project_id_foreign FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.document_links
    ADD CONSTRAINT document_links_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.employee_advances
    ADD CONSTRAINT employee_advances_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.employee_advances
    ADD CONSTRAINT employee_advances_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.eosb_settlements
    ADD CONSTRAINT eosb_settlements_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.eosb_settlements
    ADD CONSTRAINT eosb_settlements_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.eosb_settlements
    ADD CONSTRAINT eosb_settlements_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.expense_branch_allocations
    ADD CONSTRAINT expense_branch_allocations_expense_id_foreign FOREIGN KEY (expense_id) REFERENCES public.expenses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.expense_prepaid_releases
    ADD CONSTRAINT expense_prepaid_releases_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.expense_prepaid_releases
    ADD CONSTRAINT expense_prepaid_releases_expense_id_foreign FOREIGN KEY (expense_id) REFERENCES public.expenses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.expense_prepaid_releases
    ADD CONSTRAINT expense_prepaid_releases_journal_entry_id_foreign FOREIGN KEY (journal_entry_id) REFERENCES public.journal_entries(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.expense_types
    ADD CONSTRAINT expense_types_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_transaction_id_foreign FOREIGN KEY (transaction_id) REFERENCES public.transactions(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.financial_corrections
    ADD CONSTRAINT financial_corrections_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.financial_corrections
    ADD CONSTRAINT financial_corrections_customer_credit_note_id_foreign FOREIGN KEY (customer_credit_note_id) REFERENCES public.customer_credit_notes(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.financial_corrections
    ADD CONSTRAINT financial_corrections_customer_invoice_id_foreign FOREIGN KEY (customer_invoice_id) REFERENCES public.customer_invoices(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.financial_corrections
    ADD CONSTRAINT financial_corrections_customer_invoice_revision_id_foreign FOREIGN KEY (customer_invoice_revision_id) REFERENCES public.customer_invoice_revisions(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.financial_corrections
    ADD CONSTRAINT financial_corrections_decided_by_foreign FOREIGN KEY (decided_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.financial_corrections
    ADD CONSTRAINT financial_corrections_replacement_invoice_id_foreign FOREIGN KEY (replacement_invoice_id) REFERENCES public.customer_invoices(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.financial_corrections
    ADD CONSTRAINT financial_corrections_requested_by_foreign FOREIGN KEY (requested_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.fixed_assets
    ADD CONSTRAINT fixed_assets_branch_id_foreign FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.fixed_assets
    ADD CONSTRAINT fixed_assets_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.goods_receipt_note_items
    ADD CONSTRAINT goods_receipt_note_items_goods_receipt_note_id_foreign FOREIGN KEY (goods_receipt_note_id) REFERENCES public.goods_receipt_notes(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.goods_receipt_note_items
    ADD CONSTRAINT goods_receipt_note_items_product_id_foreign FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.goods_receipt_note_items
    ADD CONSTRAINT goods_receipt_note_items_purchase_order_item_id_foreign FOREIGN KEY (purchase_order_item_id) REFERENCES public.purchase_order_items(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.goods_receipt_notes
    ADD CONSTRAINT goods_receipt_notes_approved_by_foreign FOREIGN KEY (approved_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.goods_receipt_notes
    ADD CONSTRAINT goods_receipt_notes_branch_id_foreign FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.goods_receipt_notes
    ADD CONSTRAINT goods_receipt_notes_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.goods_receipt_notes
    ADD CONSTRAINT goods_receipt_notes_covered_by_journal_entry_id_foreign FOREIGN KEY (covered_by_journal_entry_id) REFERENCES public.journal_entries(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.goods_receipt_notes
    ADD CONSTRAINT goods_receipt_notes_purchase_order_id_foreign FOREIGN KEY (purchase_order_id) REFERENCES public.purchase_orders(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.goods_receipt_notes
    ADD CONSTRAINT goods_receipt_notes_rejected_by_foreign FOREIGN KEY (rejected_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.goods_receipt_notes
    ADD CONSTRAINT goods_receipt_notes_submitted_by_foreign FOREIGN KEY (submitted_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.goods_receipt_notes
    ADD CONSTRAINT goods_receipt_notes_supplier_id_foreign FOREIGN KEY (supplier_id) REFERENCES public.suppliers(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.google_business_accounts
    ADD CONSTRAINT google_business_accounts_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.google_business_accounts
    ADD CONSTRAINT google_business_accounts_linked_by_foreign FOREIGN KEY (linked_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.google_business_reviews
    ADD CONSTRAINT google_business_reviews_branch_id_foreign FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.instagram_connections
    ADD CONSTRAINT instagram_connections_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.instagram_connections
    ADD CONSTRAINT instagram_connections_connected_by_foreign FOREIGN KEY (connected_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.instagram_events
    ADD CONSTRAINT instagram_events_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.instagram_events
    ADD CONSTRAINT instagram_events_instagram_connection_id_foreign FOREIGN KEY (instagram_connection_id) REFERENCES public.instagram_connections(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.inventory_movements
    ADD CONSTRAINT inventory_movements_branch_id_foreign FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.inventory_movements
    ADD CONSTRAINT inventory_movements_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_plan_id_foreign FOREIGN KEY (plan_id) REFERENCES public.plans(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_signup_document_id_foreign FOREIGN KEY (signup_document_id) REFERENCES public.signup_request_documents(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.job_titles
    ADD CONSTRAINT job_titles_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.journal_entries
    ADD CONSTRAINT journal_entries_branch_id_foreign FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.journal_entries
    ADD CONSTRAINT journal_entries_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.journal_entries
    ADD CONSTRAINT journal_entries_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.journal_entries
    ADD CONSTRAINT journal_entries_reverses_id_foreign FOREIGN KEY (reverses_id) REFERENCES public.journal_entries(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.journal_lines
    ADD CONSTRAINT journal_lines_account_id_foreign FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.journal_lines
    ADD CONSTRAINT journal_lines_journal_entry_id_foreign FOREIGN KEY (journal_entry_id) REFERENCES public.journal_entries(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.order_edits
    ADD CONSTRAINT order_edits_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.order_edits
    ADD CONSTRAINT order_edits_order_id_foreign FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.order_item_addons
    ADD CONSTRAINT order_item_addons_addon_id_foreign FOREIGN KEY (addon_id) REFERENCES public.addons(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.order_item_addons
    ADD CONSTRAINT order_item_addons_inventory_product_id_foreign FOREIGN KEY (inventory_product_id) REFERENCES public.products(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.order_item_addons
    ADD CONSTRAINT order_item_addons_order_item_id_foreign FOREIGN KEY (order_item_id) REFERENCES public.order_items(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.order_item_components
    ADD CONSTRAINT order_item_components_order_item_id_foreign FOREIGN KEY (order_item_id) REFERENCES public.order_items(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.order_item_components
    ADD CONSTRAINT order_item_components_product_id_foreign FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_order_id_foreign FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_standalone_addon_id_foreign FOREIGN KEY (standalone_addon_id) REFERENCES public.addons(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_variant_id_foreign FOREIGN KEY (variant_id) REFERENCES public.product_variants(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.order_line_removal_links
    ADD CONSTRAINT order_line_removal_links_order_line_removal_id_foreign FOREIGN KEY (order_line_removal_id) REFERENCES public.order_line_removals(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.order_line_removals
    ADD CONSTRAINT order_line_removals_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.order_line_removals
    ADD CONSTRAINT order_line_removals_order_id_foreign FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_bank_account_id_foreign FOREIGN KEY (bank_account_id) REFERENCES public.bank_accounts(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_confirmed_by_foreign FOREIGN KEY (confirmed_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_customer_id_foreign FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pos_device_id_foreign FOREIGN KEY (pos_device_id) REFERENCES public.pos_devices(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_terms_version_id_foreign FOREIGN KEY (terms_version_id) REFERENCES public.store_terms_versions(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.password_recovery_challenges
    ADD CONSTRAINT password_recovery_challenges_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.password_recovery_challenges
    ADD CONSTRAINT password_recovery_challenges_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.password_recovery_otps
    ADD CONSTRAINT password_recovery_otps_challenge_id_foreign FOREIGN KEY (challenge_id) REFERENCES public.password_recovery_challenges(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.payment_gateways
    ADD CONSTRAINT payment_gateways_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.paymob_settlement_items
    ADD CONSTRAINT paymob_settlement_items_account_id_foreign FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.paymob_settlement_items
    ADD CONSTRAINT paymob_settlement_items_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.paymob_settlement_items
    ADD CONSTRAINT paymob_settlement_items_customer_payment_link_id_foreign FOREIGN KEY (customer_payment_link_id) REFERENCES public.customer_payment_links(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.paymob_settlement_items
    ADD CONSTRAINT paymob_settlement_items_decided_by_foreign FOREIGN KEY (decided_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.paymob_settlement_items
    ADD CONSTRAINT paymob_settlement_items_paymob_settlement_id_foreign FOREIGN KEY (paymob_settlement_id) REFERENCES public.paymob_settlements(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.paymob_settlement_items
    ADD CONSTRAINT paymob_settlement_items_store_payment_intent_id_foreign FOREIGN KEY (store_payment_intent_id) REFERENCES public.store_payment_intents(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.paymob_settlements
    ADD CONSTRAINT paymob_settlements_bank_account_id_foreign FOREIGN KEY (bank_account_id) REFERENCES public.bank_accounts(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.paymob_settlements
    ADD CONSTRAINT paymob_settlements_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.paymob_settlements
    ADD CONSTRAINT paymob_settlements_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.paymob_settlements
    ADD CONSTRAINT paymob_settlements_journal_entry_id_foreign FOREIGN KEY (journal_entry_id) REFERENCES public.journal_entries(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.payroll_deductions
    ADD CONSTRAINT payroll_deductions_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.payroll_deductions
    ADD CONSTRAINT payroll_deductions_employee_advance_id_foreign FOREIGN KEY (employee_advance_id) REFERENCES public.employee_advances(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.payroll_deductions
    ADD CONSTRAINT payroll_deductions_payroll_line_id_foreign FOREIGN KEY (payroll_line_id) REFERENCES public.payroll_lines(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.payroll_lines
    ADD CONSTRAINT payroll_lines_payroll_run_id_foreign FOREIGN KEY (payroll_run_id) REFERENCES public.payroll_runs(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.payroll_lines
    ADD CONSTRAINT payroll_lines_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.payroll_payments
    ADD CONSTRAINT payroll_payments_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.payroll_payments
    ADD CONSTRAINT payroll_payments_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.payroll_payments
    ADD CONSTRAINT payroll_payments_journal_entry_id_foreign FOREIGN KEY (journal_entry_id) REFERENCES public.journal_entries(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.payroll_payments
    ADD CONSTRAINT payroll_payments_payroll_line_id_foreign FOREIGN KEY (payroll_line_id) REFERENCES public.payroll_lines(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.payroll_payments
    ADD CONSTRAINT payroll_payments_payroll_run_id_foreign FOREIGN KEY (payroll_run_id) REFERENCES public.payroll_runs(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.payroll_runs
    ADD CONSTRAINT payroll_runs_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.payroll_runs
    ADD CONSTRAINT payroll_runs_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.plan_policy_prices
    ADD CONSTRAINT plan_policy_prices_plan_id_foreign FOREIGN KEY (plan_id) REFERENCES public.plans(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.plan_price_locks
    ADD CONSTRAINT plan_price_locks_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.plan_price_locks
    ADD CONSTRAINT plan_price_locks_plan_id_foreign FOREIGN KEY (plan_id) REFERENCES public.plans(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.plans
    ADD CONSTRAINT plans_sector_id_foreign FOREIGN KEY (sector_id) REFERENCES public.sectors(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.platform_attachments
    ADD CONSTRAINT platform_attachments_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.platform_attachments
    ADD CONSTRAINT platform_attachments_signup_request_id_foreign FOREIGN KEY (signup_request_id) REFERENCES public.signup_requests(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.platform_attachments
    ADD CONSTRAINT platform_attachments_uploaded_by_foreign FOREIGN KEY (uploaded_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.platform_document_template_versions
    ADD CONSTRAINT platform_document_template_versions_published_by_foreign FOREIGN KEY (published_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.platform_document_template_versions
    ADD CONSTRAINT platform_document_template_versions_saved_by_foreign FOREIGN KEY (saved_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.platform_document_template_versions
    ADD CONSTRAINT platform_document_template_versions_template_id_foreign FOREIGN KEY (template_id) REFERENCES public.platform_document_templates(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.platform_document_templates
    ADD CONSTRAINT platform_document_templates_legal_approved_by_foreign FOREIGN KEY (legal_approved_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.platform_documents
    ADD CONSTRAINT platform_documents_client_business_id_foreign FOREIGN KEY (client_business_id) REFERENCES public.businesses(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.platform_documents
    ADD CONSTRAINT platform_documents_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.platform_documents
    ADD CONSTRAINT platform_documents_parent_document_id_foreign FOREIGN KEY (parent_document_id) REFERENCES public.platform_documents(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.platform_documents
    ADD CONSTRAINT platform_documents_renews_document_id_foreign FOREIGN KEY (renews_document_id) REFERENCES public.platform_documents(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.platform_documents
    ADD CONSTRAINT platform_documents_signup_document_id_foreign FOREIGN KEY (signup_document_id) REFERENCES public.signup_request_documents(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.platform_documents
    ADD CONSTRAINT platform_documents_signup_request_id_foreign FOREIGN KEY (signup_request_id) REFERENCES public.signup_requests(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.platform_documents
    ADD CONSTRAINT platform_documents_template_id_foreign FOREIGN KEY (template_id) REFERENCES public.platform_document_templates(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.point_transactions
    ADD CONSTRAINT point_transactions_customer_invoice_id_foreign FOREIGN KEY (customer_invoice_id) REFERENCES public.customer_invoices(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.point_transactions
    ADD CONSTRAINT point_transactions_customer_payment_id_foreign FOREIGN KEY (customer_payment_id) REFERENCES public.customer_payments(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.pos_devices
    ADD CONSTRAINT pos_devices_activated_by_foreign FOREIGN KEY (activated_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.pos_devices
    ADD CONSTRAINT pos_devices_bank_account_id_foreign FOREIGN KEY (bank_account_id) REFERENCES public.bank_accounts(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.pos_devices
    ADD CONSTRAINT pos_devices_branch_id_foreign FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.pos_devices
    ADD CONSTRAINT pos_devices_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.pos_peripherals
    ADD CONSTRAINT pos_peripherals_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.pos_peripherals
    ADD CONSTRAINT pos_peripherals_pos_device_id_foreign FOREIGN KEY (pos_device_id) REFERENCES public.pos_devices(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.print_jobs
    ADD CONSTRAINT print_jobs_branch_id_foreign FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.print_jobs
    ADD CONSTRAINT print_jobs_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.print_jobs
    ADD CONSTRAINT print_jobs_claimed_by_device_id_foreign FOREIGN KEY (claimed_by_device_id) REFERENCES public.pos_devices(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.print_jobs
    ADD CONSTRAINT print_jobs_confirmed_by_foreign FOREIGN KEY (confirmed_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.print_jobs
    ADD CONSTRAINT print_jobs_pos_device_id_foreign FOREIGN KEY (pos_device_id) REFERENCES public.pos_devices(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.print_jobs
    ADD CONSTRAINT print_jobs_requeued_by_foreign FOREIGN KEY (requeued_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.product_addons
    ADD CONSTRAINT product_addons_addon_id_foreign FOREIGN KEY (addon_id) REFERENCES public.addons(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.product_addons
    ADD CONSTRAINT product_addons_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.product_addons
    ADD CONSTRAINT product_addons_product_id_foreign FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.product_images
    ADD CONSTRAINT product_images_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.product_images
    ADD CONSTRAINT product_images_product_id_foreign FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.product_variants
    ADD CONSTRAINT product_variants_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.product_variants
    ADD CONSTRAINT product_variants_product_id_foreign FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_boutique_id_foreign FOREIGN KEY (boutique_id) REFERENCES public.boutiques(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_category_id_foreign FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_customer_id_foreign FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.purchase_order_items
    ADD CONSTRAINT purchase_order_items_purchase_order_id_foreign FOREIGN KEY (purchase_order_id) REFERENCES public.purchase_orders(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_branch_id_foreign FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_supplier_id_foreign FOREIGN KEY (supplier_id) REFERENCES public.suppliers(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.quotation_items
    ADD CONSTRAINT quotation_items_product_id_foreign FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.quotation_items
    ADD CONSTRAINT quotation_items_quotation_id_foreign FOREIGN KEY (quotation_id) REFERENCES public.quotations(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.quotations
    ADD CONSTRAINT quotations_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.quotations
    ADD CONSTRAINT quotations_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.quotations
    ADD CONSTRAINT quotations_customer_id_foreign FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.quotations
    ADD CONSTRAINT quotations_customer_invoice_id_foreign FOREIGN KEY (customer_invoice_id) REFERENCES public.customer_invoices(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.quotations
    ADD CONSTRAINT quotations_project_id_foreign FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.recipe_items
    ADD CONSTRAINT recipe_items_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.recipe_items
    ADD CONSTRAINT recipe_items_component_product_id_foreign FOREIGN KEY (component_product_id) REFERENCES public.products(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.recipe_items
    ADD CONSTRAINT recipe_items_product_id_foreign FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.recipe_items
    ADD CONSTRAINT recipe_items_variant_id_foreign FOREIGN KEY (variant_id) REFERENCES public.product_variants(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_customer_id_foreign FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_order_id_foreign FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_order_item_id_foreign FOREIGN KEY (order_item_id) REFERENCES public.order_items(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_product_id_foreign FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.season_product
    ADD CONSTRAINT season_product_product_id_foreign FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.season_product
    ADD CONSTRAINT season_product_season_id_foreign FOREIGN KEY (season_id) REFERENCES public.seasons(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.season_reminders
    ADD CONSTRAINT season_reminders_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.season_reminders
    ADD CONSTRAINT season_reminders_season_id_foreign FOREIGN KEY (season_id) REFERENCES public.seasons(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.seasons
    ADD CONSTRAINT seasons_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.seasons
    ADD CONSTRAINT seasons_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.shift_movements
    ADD CONSTRAINT shift_movements_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.shift_movements
    ADD CONSTRAINT shift_movements_shift_id_foreign FOREIGN KEY (shift_id) REFERENCES public.shifts(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.shifts
    ADD CONSTRAINT shifts_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.shifts
    ADD CONSTRAINT shifts_pos_device_id_foreign FOREIGN KEY (pos_device_id) REFERENCES public.pos_devices(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.signup_request_documents
    ADD CONSTRAINT signup_request_documents_invoice_id_foreign FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.signup_request_documents
    ADD CONSTRAINT signup_request_documents_issued_by_foreign FOREIGN KEY (issued_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.signup_request_documents
    ADD CONSTRAINT signup_request_documents_signup_request_id_foreign FOREIGN KEY (signup_request_id) REFERENCES public.signup_requests(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.signup_request_sends
    ADD CONSTRAINT signup_request_sends_document_id_foreign FOREIGN KEY (document_id) REFERENCES public.signup_request_documents(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.signup_request_sends
    ADD CONSTRAINT signup_request_sends_requested_by_foreign FOREIGN KEY (requested_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.signup_request_sends
    ADD CONSTRAINT signup_request_sends_signup_request_id_foreign FOREIGN KEY (signup_request_id) REFERENCES public.signup_requests(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.signup_requests
    ADD CONSTRAINT signup_requests_approved_by_foreign FOREIGN KEY (approved_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.signup_requests
    ADD CONSTRAINT signup_requests_approved_document_id_foreign FOREIGN KEY (approved_document_id) REFERENCES public.signup_request_documents(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.signup_requests
    ADD CONSTRAINT signup_requests_assigned_to_foreign FOREIGN KEY (assigned_to) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.signup_requests
    ADD CONSTRAINT signup_requests_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.signup_requests
    ADD CONSTRAINT signup_requests_converts_business_id_foreign FOREIGN KEY (converts_business_id) REFERENCES public.businesses(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.signup_requests
    ADD CONSTRAINT signup_requests_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.signup_requests
    ADD CONSTRAINT signup_requests_crm_lead_id_foreign FOREIGN KEY (crm_lead_id) REFERENCES public.crm_leads(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.signup_requests
    ADD CONSTRAINT signup_requests_paid_by_foreign FOREIGN KEY (paid_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.signup_requests
    ADD CONSTRAINT signup_requests_plan_id_foreign FOREIGN KEY (plan_id) REFERENCES public.plans(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.signup_requests
    ADD CONSTRAINT signup_requests_settled_by_foreign FOREIGN KEY (settled_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.social_protection_rates
    ADD CONSTRAINT social_protection_rates_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.stock_adjustments
    ADD CONSTRAINT stock_adjustments_branch_id_foreign FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.stock_adjustments
    ADD CONSTRAINT stock_adjustments_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.stock_adjustments
    ADD CONSTRAINT stock_adjustments_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.stock_adjustments
    ADD CONSTRAINT stock_adjustments_product_id_foreign FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.stock_count_covered_invoices
    ADD CONSTRAINT stock_count_covered_invoices_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.stock_count_lines
    ADD CONSTRAINT stock_count_lines_stock_count_id_foreign FOREIGN KEY (stock_count_id) REFERENCES public.stock_counts(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.stock_counts
    ADD CONSTRAINT stock_counts_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.stock_transfers
    ADD CONSTRAINT stock_transfers_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.stock_transfers
    ADD CONSTRAINT stock_transfers_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.stock_transfers
    ADD CONSTRAINT stock_transfers_from_branch_id_foreign FOREIGN KEY (from_branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.stock_transfers
    ADD CONSTRAINT stock_transfers_product_id_foreign FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.stock_transfers
    ADD CONSTRAINT stock_transfers_to_branch_id_foreign FOREIGN KEY (to_branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.store_legal_versions
    ADD CONSTRAINT store_legal_versions_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.store_legal_versions
    ADD CONSTRAINT store_legal_versions_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.store_payment_intents
    ADD CONSTRAINT store_payment_intents_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.store_payment_intents
    ADD CONSTRAINT store_payment_intents_order_id_foreign FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.store_sites
    ADD CONSTRAINT store_sites_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.store_sites
    ADD CONSTRAINT store_sites_draft_saved_by_foreign FOREIGN KEY (draft_saved_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.store_sites
    ADD CONSTRAINT store_sites_published_version_id_foreign FOREIGN KEY (published_version_id) REFERENCES public.website_versions(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.store_terms_versions
    ADD CONSTRAINT store_terms_versions_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.store_terms_versions
    ADD CONSTRAINT store_terms_versions_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.subscription_addon_plans
    ADD CONSTRAINT subscription_addon_plans_plan_id_foreign FOREIGN KEY (plan_id) REFERENCES public.plans(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.subscription_addon_plans
    ADD CONSTRAINT subscription_addon_plans_subscription_addon_id_foreign FOREIGN KEY (subscription_addon_id) REFERENCES public.subscription_addons(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.subscription_addon_sectors
    ADD CONSTRAINT subscription_addon_sectors_sector_id_foreign FOREIGN KEY (sector_id) REFERENCES public.sectors(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.subscription_addon_sectors
    ADD CONSTRAINT subscription_addon_sectors_subscription_addon_id_foreign FOREIGN KEY (subscription_addon_id) REFERENCES public.subscription_addons(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.subscription_agreement_versions
    ADD CONSTRAINT subscription_agreement_versions_agreement_id_foreign FOREIGN KEY (agreement_id) REFERENCES public.subscription_agreements(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.subscription_agreement_versions
    ADD CONSTRAINT subscription_agreement_versions_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.subscription_agreement_versions
    ADD CONSTRAINT subscription_agreement_versions_changed_by_foreign FOREIGN KEY (changed_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.subscription_agreements
    ADD CONSTRAINT subscription_agreements_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.subscription_agreements
    ADD CONSTRAINT subscription_agreements_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.subscription_agreements
    ADD CONSTRAINT subscription_agreements_reference_plan_id_foreign FOREIGN KEY (reference_plan_id) REFERENCES public.plans(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.subscription_agreements
    ADD CONSTRAINT subscription_agreements_updated_by_foreign FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_from_plan_id_foreign FOREIGN KEY (from_plan_id) REFERENCES public.plans(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_invoice_id_foreign FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_plan_id_foreign FOREIGN KEY (plan_id) REFERENCES public.plans(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.supplier_invoices
    ADD CONSTRAINT supplier_invoices_approved_by_foreign FOREIGN KEY (approved_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.supplier_invoices
    ADD CONSTRAINT supplier_invoices_bank_account_id_foreign FOREIGN KEY (bank_account_id) REFERENCES public.bank_accounts(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.supplier_invoices
    ADD CONSTRAINT supplier_invoices_branch_id_foreign FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.supplier_invoices
    ADD CONSTRAINT supplier_invoices_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.supplier_invoices
    ADD CONSTRAINT supplier_invoices_override_by_foreign FOREIGN KEY (override_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.supplier_invoices
    ADD CONSTRAINT supplier_invoices_product_id_foreign FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.supplier_invoices
    ADD CONSTRAINT supplier_invoices_purchase_order_id_foreign FOREIGN KEY (purchase_order_id) REFERENCES public.purchase_orders(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.supplier_invoices
    ADD CONSTRAINT supplier_invoices_rejected_by_foreign FOREIGN KEY (rejected_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.supplier_invoices
    ADD CONSTRAINT supplier_invoices_settlement_id_foreign FOREIGN KEY (settlement_id) REFERENCES public.supplier_settlements(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.supplier_invoices
    ADD CONSTRAINT supplier_invoices_submitted_by_foreign FOREIGN KEY (submitted_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.supplier_invoices
    ADD CONSTRAINT supplier_invoices_supplier_id_foreign FOREIGN KEY (supplier_id) REFERENCES public.suppliers(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.supplier_settlement_payment_lines
    ADD CONSTRAINT supplier_settlement_payment_lines_journal_entry_id_foreign FOREIGN KEY (journal_entry_id) REFERENCES public.journal_entries(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.supplier_settlement_payment_lines
    ADD CONSTRAINT supplier_settlement_payment_lines_payment_id_foreign FOREIGN KEY (payment_id) REFERENCES public.supplier_settlement_payments(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.supplier_settlement_payment_lines
    ADD CONSTRAINT supplier_settlement_payment_lines_supplier_invoice_id_foreign FOREIGN KEY (supplier_invoice_id) REFERENCES public.supplier_invoices(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.supplier_settlement_payments
    ADD CONSTRAINT supplier_settlement_payments_bank_account_id_foreign FOREIGN KEY (bank_account_id) REFERENCES public.bank_accounts(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.supplier_settlement_payments
    ADD CONSTRAINT supplier_settlement_payments_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.supplier_settlement_payments
    ADD CONSTRAINT supplier_settlement_payments_paid_by_foreign FOREIGN KEY (paid_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.supplier_settlement_payments
    ADD CONSTRAINT supplier_settlement_payments_reversed_by_foreign FOREIGN KEY (reversed_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.supplier_settlement_payments
    ADD CONSTRAINT supplier_settlement_payments_settlement_id_foreign FOREIGN KEY (settlement_id) REFERENCES public.supplier_settlements(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.supplier_settlements
    ADD CONSTRAINT supplier_settlements_approved_by_foreign FOREIGN KEY (approved_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.supplier_settlements
    ADD CONSTRAINT supplier_settlements_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.suppliers
    ADD CONSTRAINT suppliers_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.support_attachments
    ADD CONSTRAINT support_attachments_message_id_foreign FOREIGN KEY (message_id) REFERENCES public.support_messages(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.support_conversations
    ADD CONSTRAINT support_conversations_assigned_by_foreign FOREIGN KEY (assigned_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.support_conversations
    ADD CONSTRAINT support_conversations_assigned_to_foreign FOREIGN KEY (assigned_to) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.support_conversations
    ADD CONSTRAINT support_conversations_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.support_conversations
    ADD CONSTRAINT support_conversations_opened_by_foreign FOREIGN KEY (opened_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.support_messages
    ADD CONSTRAINT support_messages_conversation_id_foreign FOREIGN KEY (conversation_id) REFERENCES public.support_conversations(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.support_messages
    ADD CONSTRAINT support_messages_sender_id_foreign FOREIGN KEY (sender_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.support_reads
    ADD CONSTRAINT support_reads_conversation_id_foreign FOREIGN KEY (conversation_id) REFERENCES public.support_conversations(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.support_reads
    ADD CONSTRAINT support_reads_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_bank_account_id_foreign FOREIGN KEY (bank_account_id) REFERENCES public.bank_accounts(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_branch_id_foreign FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_journal_entry_id_foreign FOREIGN KEY (journal_entry_id) REFERENCES public.journal_entries(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.website_domains
    ADD CONSTRAINT website_domains_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.website_domains
    ADD CONSTRAINT website_domains_website_id_foreign FOREIGN KEY (website_id) REFERENCES public.websites(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.website_pages
    ADD CONSTRAINT website_pages_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.website_pages
    ADD CONSTRAINT website_pages_website_id_foreign FOREIGN KEY (website_id) REFERENCES public.websites(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.website_sections
    ADD CONSTRAINT website_sections_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.website_sections
    ADD CONSTRAINT website_sections_page_id_foreign FOREIGN KEY (page_id) REFERENCES public.website_pages(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.website_sections
    ADD CONSTRAINT website_sections_website_id_foreign FOREIGN KEY (website_id) REFERENCES public.websites(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.website_versions
    ADD CONSTRAINT website_versions_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.website_versions
    ADD CONSTRAINT website_versions_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.website_versions
    ADD CONSTRAINT website_versions_website_id_foreign FOREIGN KEY (website_id) REFERENCES public.websites(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.websites
    ADD CONSTRAINT websites_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.websites
    ADD CONSTRAINT websites_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.websites
    ADD CONSTRAINT websites_published_version_id_foreign FOREIGN KEY (published_version_id) REFERENCES public.website_versions(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_billing_events
    ADD CONSTRAINT whatsapp_billing_events_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_billing_events
    ADD CONSTRAINT whatsapp_billing_events_by_id_foreign FOREIGN KEY (by_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_billing_events
    ADD CONSTRAINT whatsapp_billing_events_trial_id_foreign FOREIGN KEY (trial_id) REFERENCES public.whatsapp_billing_trials(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_billing_trials
    ADD CONSTRAINT whatsapp_billing_trials_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_billing_trials
    ADD CONSTRAINT whatsapp_billing_trials_opened_by_foreign FOREIGN KEY (opened_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_billings
    ADD CONSTRAINT whatsapp_billings_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_campaign_recipients
    ADD CONSTRAINT whatsapp_campaign_recipients_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_campaign_recipients
    ADD CONSTRAINT whatsapp_campaign_recipients_campaign_id_foreign FOREIGN KEY (campaign_id) REFERENCES public.whatsapp_campaigns(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_campaign_recipients
    ADD CONSTRAINT whatsapp_campaign_recipients_customer_id_foreign FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_campaign_templates
    ADD CONSTRAINT whatsapp_campaign_templates_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_campaign_templates
    ADD CONSTRAINT whatsapp_campaign_templates_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_campaigns
    ADD CONSTRAINT whatsapp_campaigns_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_campaigns
    ADD CONSTRAINT whatsapp_campaigns_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_campaigns
    ADD CONSTRAINT whatsapp_campaigns_template_id_foreign FOREIGN KEY (template_id) REFERENCES public.whatsapp_campaign_templates(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_campaigns
    ADD CONSTRAINT whatsapp_campaigns_whatsapp_connection_id_foreign FOREIGN KEY (whatsapp_connection_id) REFERENCES public.whatsapp_connections(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_chat_attachments
    ADD CONSTRAINT whatsapp_chat_attachments_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_chat_attachments
    ADD CONSTRAINT whatsapp_chat_attachments_message_id_foreign FOREIGN KEY (message_id) REFERENCES public.whatsapp_chat_messages(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_chat_messages
    ADD CONSTRAINT whatsapp_chat_messages_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_chat_messages
    ADD CONSTRAINT whatsapp_chat_messages_chat_id_foreign FOREIGN KEY (chat_id) REFERENCES public.whatsapp_chats(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_chat_messages
    ADD CONSTRAINT whatsapp_chat_messages_sender_user_id_foreign FOREIGN KEY (sender_user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_chat_messages
    ADD CONSTRAINT whatsapp_chat_messages_whatsapp_connection_id_foreign FOREIGN KEY (whatsapp_connection_id) REFERENCES public.whatsapp_connections(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_chat_reads
    ADD CONSTRAINT whatsapp_chat_reads_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_chat_reads
    ADD CONSTRAINT whatsapp_chat_reads_chat_id_foreign FOREIGN KEY (chat_id) REFERENCES public.whatsapp_chats(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_chat_reads
    ADD CONSTRAINT whatsapp_chat_reads_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_chats
    ADD CONSTRAINT whatsapp_chats_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_chats
    ADD CONSTRAINT whatsapp_chats_customer_id_foreign FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_chats
    ADD CONSTRAINT whatsapp_chats_whatsapp_connection_id_foreign FOREIGN KEY (whatsapp_connection_id) REFERENCES public.whatsapp_connections(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_client_links
    ADD CONSTRAINT whatsapp_client_links_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_client_links
    ADD CONSTRAINT whatsapp_client_links_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_client_links
    ADD CONSTRAINT whatsapp_client_links_whatsapp_connection_id_foreign FOREIGN KEY (whatsapp_connection_id) REFERENCES public.whatsapp_connections(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_connections
    ADD CONSTRAINT whatsapp_connections_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_connections
    ADD CONSTRAINT whatsapp_connections_connected_by_user_id_foreign FOREIGN KEY (connected_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_contacts
    ADD CONSTRAINT whatsapp_contacts_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_contacts
    ADD CONSTRAINT whatsapp_contacts_whatsapp_connection_id_foreign FOREIGN KEY (whatsapp_connection_id) REFERENCES public.whatsapp_connections(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_flow_marks
    ADD CONSTRAINT whatsapp_flow_marks_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_flow_runs
    ADD CONSTRAINT whatsapp_flow_runs_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_flow_runs
    ADD CONSTRAINT whatsapp_flow_runs_flow_id_foreign FOREIGN KEY (flow_id) REFERENCES public.whatsapp_flows(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_flows
    ADD CONSTRAINT whatsapp_flows_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_flows
    ADD CONSTRAINT whatsapp_flows_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_inbound_messages
    ADD CONSTRAINT whatsapp_inbound_messages_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_inbound_messages
    ADD CONSTRAINT whatsapp_inbound_messages_whatsapp_connection_id_foreign FOREIGN KEY (whatsapp_connection_id) REFERENCES public.whatsapp_connections(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_message_packs
    ADD CONSTRAINT whatsapp_message_packs_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_message_packs
    ADD CONSTRAINT whatsapp_message_packs_invoice_id_foreign FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_message_prices
    ADD CONSTRAINT whatsapp_message_prices_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_message_prices
    ADD CONSTRAINT whatsapp_message_prices_whatsapp_connection_id_foreign FOREIGN KEY (whatsapp_connection_id) REFERENCES public.whatsapp_connections(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_messages
    ADD CONSTRAINT whatsapp_messages_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_messages
    ADD CONSTRAINT whatsapp_messages_customer_id_foreign FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_messages
    ADD CONSTRAINT whatsapp_messages_customer_invoice_id_foreign FOREIGN KEY (customer_invoice_id) REFERENCES public.customer_invoices(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_messages
    ADD CONSTRAINT whatsapp_messages_order_id_foreign FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_messages
    ADD CONSTRAINT whatsapp_messages_whatsapp_connection_id_foreign FOREIGN KEY (whatsapp_connection_id) REFERENCES public.whatsapp_connections(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_optouts
    ADD CONSTRAINT whatsapp_optouts_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_order_sessions
    ADD CONSTRAINT whatsapp_order_sessions_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_order_sessions
    ADD CONSTRAINT whatsapp_order_sessions_chat_id_foreign FOREIGN KEY (chat_id) REFERENCES public.whatsapp_chats(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_order_sessions
    ADD CONSTRAINT whatsapp_order_sessions_customer_id_foreign FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_order_sessions
    ADD CONSTRAINT whatsapp_order_sessions_customer_invoice_id_foreign FOREIGN KEY (customer_invoice_id) REFERENCES public.customer_invoices(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_order_sessions
    ADD CONSTRAINT whatsapp_order_sessions_payment_link_id_foreign FOREIGN KEY (payment_link_id) REFERENCES public.customer_payment_links(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_sender_adoptions
    ADD CONSTRAINT whatsapp_sender_adoptions_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_sender_adoptions
    ADD CONSTRAINT whatsapp_sender_adoptions_started_by_foreign FOREIGN KEY (started_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_sender_adoptions
    ADD CONSTRAINT whatsapp_sender_adoptions_whatsapp_connection_id_foreign FOREIGN KEY (whatsapp_connection_id) REFERENCES public.whatsapp_connections(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.whatsapp_template_mappings
    ADD CONSTRAINT whatsapp_template_mappings_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.whatsapp_usage_periods
    ADD CONSTRAINT whatsapp_usage_periods_business_id_foreign FOREIGN KEY (business_id) REFERENCES public.businesses(id) ON DELETE CASCADE;

