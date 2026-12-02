# EB Presença — Guia de Publicação em Nuvem (Vercel + Supabase)

Este guia explica como colocar o **EB Presença** no ar gratuitamente na nuvem para que vários celulares (Administrador, Recepção e Cerimonial) acessem o mesmo banco de dados em tempo real via 4G/5G ou Wi-Fi.

---

## Passo 1 — Criar o banco de dados no Supabase

1. Acesse [supabase.com](https://supabase.com) e crie uma conta gratuita (ou faça login).
2. Clique em **New Project**, escolha um nome (ex.: `eb-presenca`), defina uma senha para o banco e selecione a região **South America (São Paulo)** (`sa-east-1`).
3. Após o projeto iniciar, abra o menu **SQL Editor** na barra lateral esquerda e clique em **New query**.
4. Copie todo o conteúdo do arquivo [`supabase/schema.sql`](supabase/schema.sql), cole no editor e clique em **Run**.
   - Isso criará a tabela `convidados`, habilitará as permissões públicas (sistema sem senha) e ativará a atualização em tempo real (**Realtime**).
5. Vá em **Project Settings** (ícone de engrenagem) → **API** e copie dois valores:
   - **Project URL** (ex.: `https://abcdefgh.supabase.co`)
   - **anon public** key (chave pública)

---

## Passo 2 — Publicar na Vercel (para acesso pelos celulares)

1. Suba esta pasta do projeto para um repositório no **GitHub** (ou use a CLI da Vercel).
2. Acesse [vercel.com](https://vercel.com), clique em **Add New… → Project** e importe o repositório.
3. Antes de clicar em **Deploy**, abra a seção **Environment Variables** e adicione:
   - `VITE_SUPABASE_URL` = *(cole a Project URL do Supabase)*
   - `VITE_SUPABASE_ANON_KEY` = *(cole a chave anon public do Supabase)*
4. Clique em **Deploy**.
5. Em menos de 1 minuto, a Vercel fornecerá um link HTTPS (ex.: `https://eb-presenca.vercel.app`) pronto para ser aberto em qualquer celular!

---

## Passo 3 — Testar localmente (opcional)

### Testando com banco SQLite local (sem precisar de conta na nuvem)
```bash
npm install
npm run dev
```
O sistema detectará automaticamente que não há `.env` do Supabase configurado e iniciará um banco **SQLite local** (`data/eb-presenca.db`) com sincronização em tempo real (SSE) entre abas e celulares na mesma rede Wi-Fi (basta acessar pelo IP exibido no terminal `Network: http://192.168.x.x:5173`).

### Testando localmente já conectado ao Supabase
1. Copie `.env.example` para `.env`.
2. Preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
3. Execute `npm run dev`.
