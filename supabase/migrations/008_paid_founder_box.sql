-- 008 · 付費創始禮盒的訂單帳本（PAID_FOUNDER_BOX_20261221）
--
-- 綠界（ECPay）全方位金流。訂單只由 Edge Function（ecpay-checkout / ecpay-notify）
-- 以伺服器金鑰寫入；玩家只能讀自己的訂單、不能新增或修改。價格由伺服器決定。
-- 「刪除我的線上資料」不刪這張表：付款紀錄要留給帳務與退款。帳號本身被刪時 user_id 轉為 null。
--
-- 可重複執行（if not exists / drop policy if exists）。

create table if not exists public.purchase_orders (
  trade_no        text primary key check (trade_no ~ '^CP[0-9]{12}[0-9A-Z]{6}$'),
  user_id         uuid references auth.users (id) on delete set null,
  product_key     text not null check (product_key in ('founder:paid-v1', 'land:full-v1')),
  amount          integer not null check (amount between 1 and 100000),
  environment     text not null check (environment in ('stage', 'production')),
  -- created：已開單未付款；paid：綠界通知付款成功且驗證通過；failed：綠界通知失敗；
  -- duplicate：付款成功但此帳號已擁有此商品（需人工退款）。
  status          text not null default 'created' check (status in ('created', 'paid', 'failed', 'duplicate')),
  ecpay_trade_no  text check (ecpay_trade_no is null or char_length(ecpay_trade_no) <= 20),
  rtn_code        integer,
  payment_date    text check (payment_date is null or char_length(payment_date) <= 20),
  created_at      timestamptz not null default now(),
  paid_at         timestamptz,
  updated_at      timestamptz not null default now()
);

-- 一個帳號在同一環境只能擁有一份同商品（第二筆付款記為 duplicate，不會再發一次）。
create unique index if not exists purchase_orders_one_paid
  on public.purchase_orders (user_id, product_key, environment) where status = 'paid';
create index if not exists purchase_orders_by_user on public.purchase_orders (user_id, created_at desc);

drop trigger if exists purchase_orders_touch on public.purchase_orders;
create trigger purchase_orders_touch before update on public.purchase_orders
  for each row execute function public.championship_touch_updated_at();

alter table public.purchase_orders enable row level security;

drop policy if exists "purchase_orders: owner select" on public.purchase_orders;
create policy "purchase_orders: owner select" on public.purchase_orders
  for select to authenticated using ((select auth.uid()) = user_id);

-- Data API：登入玩家只讀自己的列、只讀這幾欄；不能寫。
revoke all on public.purchase_orders from public, anon, authenticated;
grant select (trade_no, product_key, amount, environment, status, created_at, paid_at)
  on public.purchase_orders to authenticated;
grant all on public.purchase_orders to service_role;
