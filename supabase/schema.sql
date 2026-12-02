-- ============================================================================
-- EB Presença — Schema do Banco de Dados (Supabase / PostgreSQL)
-- Execute este script uma única vez no SQL Editor do seu projeto Supabase.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.convidados (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pg TEXT NOT NULL,
  nome_completo TEXT NOT NULL,
  funcao TEXT NOT NULL DEFAULT '',
  destino TEXT NOT NULL DEFAULT 'Palanque',
  confirmado BOOLEAN NOT NULL DEFAULT FALSE,
  confirmado_em TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.convidados
  ADD COLUMN IF NOT EXISTS destino TEXT NOT NULL DEFAULT 'Palanque';

CREATE INDEX IF NOT EXISTS idx_convidados_created_at
  ON public.convidados (created_at ASC);

-- Garante permissões SQL na tabela para a chave pública (anon / authenticated)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.convidados TO anon, authenticated;

-- Habilita Row Level Security (RLS) com acesso público (sistema sem senha,
-- conforme especificado para Administrador, Recepção e Cerimonial).
ALTER TABLE public.convidados ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir leitura pública de convidados" ON public.convidados;
CREATE POLICY "Permitir leitura pública de convidados"
  ON public.convidados
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Permitir inserção pública de convidados" ON public.convidados;
CREATE POLICY "Permitir inserção pública de convidados"
  ON public.convidados
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir atualização pública de convidados" ON public.convidados;
CREATE POLICY "Permitir atualização pública de convidados"
  ON public.convidados
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir exclusão pública de convidados" ON public.convidados;
CREATE POLICY "Permitir exclusão pública de convidados"
  ON public.convidados
  FOR DELETE
  TO anon, authenticated
  USING (true);

-- Habilita atualização em tempo real (Realtime) para que Recepção e Cerimonial
-- recebam mudanças instantaneamente sem precisar recarregar a página.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'convidados'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.convidados;
  END IF;
END $$;
