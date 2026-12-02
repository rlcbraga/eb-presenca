import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  clearAllGuests,
  createGuest,
  createGuestsBulk,
  deleteGuest,
  detectBackendMode,
  fetchGuests,
  setGuestConfirmation,
  subscribeToGuestChanges,
  updateGuest,
} from '../lib/guestRepository';
import type { Guest, GuestInput, StorageBackendMode } from '../types/guest';
import { sortGuestsByPrecedence } from '../utils/militaryPrecedence';

export function useGuests() {
  const [rawGuests, setRawGuests] = useState<Guest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [backendMode, setBackendMode] = useState<StorageBackendMode | null>(null);
  const [realtimeOnline, setRealtimeOnline] = useState(false);

  const refresh = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await fetchGuests();
      setRawGuests(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao sincronizar convidados.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    const init = async () => {
      const mode = await detectBackendMode();
      if (!active) return;
      setBackendMode(mode);
      await refresh(false);
      if (!active) return;

      unsubscribe = await subscribeToGuestChanges(
        () => {
          void refresh(true);
        },
        (connected) => {
          if (active) setRealtimeOnline(connected);
        }
      );
    };

    void init();

    // Sincronização de segurança para celulares que retornam do bloqueio de tela ou oscilam no 4G/5G
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refresh(true);
      }
    }, 5000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refresh(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleVisibility);

    return () => {
      active = false;
      unsubscribe?.();
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleVisibility);
    };
  }, [refresh]);

  const guests = useMemo(() => sortGuestsByPrecedence(rawGuests), [rawGuests]);

  const counts = useMemo(() => {
    const total = guests.length;
    const confirmados = guests.filter((g) => g.confirmado).length;
    const pendentes = total - confirmados;
    return { total, confirmados, pendentes };
  }, [guests]);

  const addGuest = useCallback(
    async (input: GuestInput) => {
      await createGuest(input);
      await refresh(true);
    },
    [refresh]
  );

  const addGuestsBulk = useCallback(
    async (items: GuestInput[]) => {
      const count = await createGuestsBulk(items);
      await refresh(true);
      return count;
    },
    [refresh]
  );

  const editGuest = useCallback(
    async (id: string, input: GuestInput) => {
      await updateGuest(id, input);
      await refresh(true);
    },
    [refresh]
  );

  const toggleConfirmation = useCallback(
    async (id: string, confirmado: boolean) => {
      // Atualização otimista imediata no toque do celular
      setRawGuests((prev) =>
        prev.map((g) =>
          g.id === id
            ? { ...g, confirmado, confirmado_em: confirmado ? new Date().toISOString() : null }
            : g
        )
      );
      try {
        await setGuestConfirmation(id, confirmado);
        await refresh(true);
      } catch (err) {
        await refresh(true);
        throw err;
      }
    },
    [refresh]
  );

  const removeGuest = useCallback(
    async (id: string) => {
      setRawGuests((prev) => prev.filter((g) => g.id !== id));
      await deleteGuest(id);
      await refresh(true);
    },
    [refresh]
  );

  const removeAllGuests = useCallback(async () => {
    await clearAllGuests();
    setRawGuests([]);
    await refresh(true);
  }, [refresh]);

  return {
    guests,
    counts,
    loading,
    error,
    backendMode,
    realtimeOnline,
    refresh: () => refresh(false),
    addGuest,
    addGuestsBulk,
    editGuest,
    toggleConfirmation,
    removeGuest,
    removeAllGuests,
  };
}
