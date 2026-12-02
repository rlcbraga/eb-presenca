import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Guest, GuestDestination, GuestInput, StorageBackendMode } from '../types/guest';

function normalizeDestino(raw: unknown): GuestDestination {
  return String(raw ?? '').trim().toLowerCase() === 'gabinete' ? 'Gabinete' : 'Palanque';
}

function normalizeGuestRow(row: Partial<Guest>): Guest {
  return {
    id: String(row.id ?? ''),
    pg: String(row.pg ?? ''),
    nome_completo: String(row.nome_completo ?? ''),
    funcao: String(row.funcao ?? ''),
    destino: normalizeDestino(row.destino),
    confirmado: Boolean(row.confirmado),
    confirmado_em: row.confirmado_em ?? null,
    created_at: String(row.created_at ?? ''),
  };
}

const rawSupabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

function normalizeSupabaseOrigin(raw: string): string {
  if (!raw) return '';
  try {
    return new URL(raw).origin;
  } catch {
    return raw.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
  }
}

const supabaseUrl = normalizeSupabaseOrigin(rawSupabaseUrl);

const hasSupabaseConfig =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  !supabaseUrl.includes('seu-projeto.supabase.co') &&
  !supabaseAnonKey.includes('sua-chave-anon-publica');

let supabaseClient: SupabaseClient | null = null;
if (hasSupabaseConfig) {
  supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  });
}

const LOCAL_STORAGE_KEY = 'eb_presenca_convidados_v1';
const BROADCAST_CHANNEL_NAME = 'eb_presenca_sync';

let resolvedMode: StorageBackendMode | null = hasSupabaseConfig ? 'supabase' : null;

export async function detectBackendMode(): Promise<StorageBackendMode> {
  if (resolvedMode) return resolvedMode;

  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 1200);
    const res = await fetch('/api/health', { signal: controller.signal });
    window.clearTimeout(timeout);
    if (res.ok) {
      resolvedMode = 'sqlite';
      return 'sqlite';
    }
  } catch {
    // Sem servidor local disponível — usa fallback localStorage
  }

  resolvedMode = 'local';
  return 'local';
}

function readLocalGuests(): Guest[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((item) => normalizeGuestRow(item as Partial<Guest>))
      : [];
  } catch {
    return [];
  }
}

function writeLocalGuests(guests: Guest[]) {
  window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(guests));
  if ('BroadcastChannel' in window) {
    const ch = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    ch.postMessage({ type: 'change' });
    ch.close();
  }
}

export async function fetchGuests(): Promise<Guest[]> {
  const mode = await detectBackendMode();

  if (mode === 'supabase' && supabaseClient) {
    const { data, error } = await supabaseClient
      .from('convidados')
      .select('id, pg, nome_completo, funcao, destino, confirmado, confirmado_em, created_at')
      .order('created_at', { ascending: true });

    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => normalizeGuestRow(row as Partial<Guest>));
  }

  if (mode === 'sqlite') {
    const res = await fetch('/api/convidados');
    if (!res.ok) throw new Error('Falha ao carregar convidados do banco local.');
    const rows = (await res.json()) as Partial<Guest>[];
    return rows.map(normalizeGuestRow);
  }

  return readLocalGuests();
}

export async function createGuest(input: GuestInput): Promise<void> {
  const mode = await detectBackendMode();
  const payload = {
    pg: input.pg.trim(),
    nome_completo: input.nome_completo.trim(),
    funcao: input.funcao.trim(),
    destino: normalizeDestino(input.destino),
  };

  if (mode === 'supabase' && supabaseClient) {
    const { error } = await supabaseClient.from('convidados').insert(payload);
    if (error) throw new Error(error.message);
    return;
  }

  if (mode === 'sqlite') {
    const res = await fetch('/api/convidados', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Falha ao cadastrar convidado.');
    return;
  }

  const current = readLocalGuests();
  current.push({
    id: crypto.randomUUID(),
    ...payload,
    confirmado: false,
    confirmado_em: null,
    created_at: new Date().toISOString(),
  });
  writeLocalGuests(current);
}

export async function createGuestsBulk(items: GuestInput[]): Promise<number> {
  const cleaned = items
    .map((item) => ({
      pg: item.pg.trim(),
      nome_completo: item.nome_completo.trim(),
      funcao: item.funcao.trim(),
      destino: normalizeDestino(item.destino),
    }))
    .filter((item) => item.pg && item.nome_completo);

  if (cleaned.length === 0) return 0;

  const mode = await detectBackendMode();

  if (mode === 'supabase' && supabaseClient) {
    const { error } = await supabaseClient.from('convidados').insert(cleaned);
    if (error) throw new Error(error.message);
    return cleaned.length;
  }

  if (mode === 'sqlite') {
    const res = await fetch('/api/convidados', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: cleaned }),
    });
    if (!res.ok) throw new Error('Falha ao importar convidados.');
    return cleaned.length;
  }

  const current = readLocalGuests();
  const baseTime = Date.now();
  cleaned.forEach((item, index) => {
    current.push({
      id: crypto.randomUUID(),
      ...item,
      confirmado: false,
      confirmado_em: null,
      created_at: new Date(baseTime + index).toISOString(),
    });
  });
  writeLocalGuests(current);
  return cleaned.length;
}

export async function updateGuest(id: string, input: GuestInput): Promise<void> {
  const mode = await detectBackendMode();
  const payload = {
    pg: input.pg.trim(),
    nome_completo: input.nome_completo.trim(),
    funcao: input.funcao.trim(),
    destino: normalizeDestino(input.destino),
  };

  if (mode === 'supabase' && supabaseClient) {
    const { error } = await supabaseClient.from('convidados').update(payload).eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }

  if (mode === 'sqlite') {
    const res = await fetch(`/api/convidados/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Falha ao atualizar convidado.');
    return;
  }

  const updated = readLocalGuests().map((g) => (g.id === id ? { ...g, ...payload } : g));
  writeLocalGuests(updated);
}

export async function setGuestConfirmation(id: string, confirmado: boolean): Promise<void> {
  const mode = await detectBackendMode();
  const confirmado_em = confirmado ? new Date().toISOString() : null;

  if (mode === 'supabase' && supabaseClient) {
    const { error } = await supabaseClient
      .from('convidados')
      .update({ confirmado, confirmado_em })
      .eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }

  if (mode === 'sqlite') {
    const res = await fetch(`/api/convidados/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmado }),
    });
    if (!res.ok) throw new Error('Falha ao atualizar presença.');
    return;
  }

  const updated = readLocalGuests().map((g) =>
    g.id === id ? { ...g, confirmado, confirmado_em } : g
  );
  writeLocalGuests(updated);
}

export async function deleteGuest(id: string): Promise<void> {
  const mode = await detectBackendMode();

  if (mode === 'supabase' && supabaseClient) {
    const { error } = await supabaseClient.from('convidados').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }

  if (mode === 'sqlite') {
    const res = await fetch(`/api/convidados/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error('Falha ao excluir convidado.');
    return;
  }

  const filtered = readLocalGuests().filter((g) => g.id !== id);
  writeLocalGuests(filtered);
}

export async function clearAllGuests(): Promise<void> {
  const mode = await detectBackendMode();

  if (mode === 'supabase' && supabaseClient) {
    const { error } = await supabaseClient
      .from('convidados')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000');
    if (error) throw new Error(error.message);
    return;
  }

  if (mode === 'sqlite') {
    const res = await fetch('/api/convidados', { method: 'DELETE' });
    if (!res.ok) throw new Error('Falha ao limpar lista de convidados.');
    return;
  }

  writeLocalGuests([]);
}

export async function subscribeToGuestChanges(
  onChange: () => void,
  onStatus?: (connected: boolean) => void
): Promise<() => void> {
  const mode = await detectBackendMode();

  if (mode === 'supabase' && supabaseClient) {
    const channel = supabaseClient
      .channel('convidados-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'convidados' },
        () => {
          onChange();
        }
      )
      .subscribe((status) => {
        onStatus?.(status === 'SUBSCRIBED');
      });

    return () => {
      void supabaseClient?.removeChannel(channel);
    };
  }

  if (mode === 'sqlite') {
    const es = new EventSource('/api/events');
    es.onopen = () => onStatus?.(true);
    es.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data) as { type?: string };
        if (parsed.type === 'change') {
          onChange();
        }
      } catch {
        onChange();
      }
    };
    es.onerror = () => onStatus?.(false);

    return () => {
      es.close();
    };
  }

  const onStorage = (e: StorageEvent) => {
    if (e.key === LOCAL_STORAGE_KEY) onChange();
  };
  window.addEventListener('storage', onStorage);

  let bc: BroadcastChannel | null = null;
  if ('BroadcastChannel' in window) {
    bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    bc.onmessage = () => onChange();
  }
  onStatus?.(true);

  return () => {
    window.removeEventListener('storage', onStorage);
    bc?.close();
  };
}
