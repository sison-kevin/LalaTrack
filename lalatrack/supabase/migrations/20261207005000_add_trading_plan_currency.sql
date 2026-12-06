ALTER TABLE public.trading_plans
ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'PHP';
