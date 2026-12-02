import { useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, CheckCircle2, Clock, X } from 'lucide-react';
import type { Guest, GuestFilter } from '../types/guest';
import { sortCerimonialGuests } from '../utils/militaryPrecedence';
import { filterGuests, StatsAndFilterBar } from './StatsAndFilterBar';

interface CerimonialViewProps {
  guests: Guest[];
  counts: {
    total: number;
    confirmados: number;
    pendentes: number;
  };
  loading: boolean;
}

interface ArrivalAlert {
  id: string;
  pg: string;
  nome_completo: string;
  funcao: string;
  destino: Guest['destino'];
  timeLabel: string;
}

function formatArrivalTime(iso: string | null): string {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function CerimonialView({ guests, counts, loading }: CerimonialViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<GuestFilter>('todos');
  const [arrivalAlerts, setArrivalAlerts] = useState<ArrivalAlert[]>([]);
  const [recentIds, setRecentIds] = useState<Set<string>>(() => new Set());

  const initializedRef = useRef(false);
  const prevConfirmedMapRef = useRef<Map<string, boolean>>(new Map());
  const highlightTimersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    if (loading) return;

    const currentMap = new Map<string, boolean>();
    for (const g of guests) {
      currentMap.set(g.id, g.confirmado);
    }

    if (!initializedRef.current) {
      initializedRef.current = true;
      prevConfirmedMapRef.current = currentMap;
      return;
    }

    const prevMap = prevConfirmedMapRef.current;
    const newlyConfirmed: Guest[] = [];
    const revertedIds: string[] = [];

    for (const g of guests) {
      const wasConfirmed = prevMap.get(g.id) ?? false;
      if (!wasConfirmed && g.confirmado) {
        newlyConfirmed.push(g);
      } else if (wasConfirmed && !g.confirmado) {
        revertedIds.push(g.id);
      }
    }

    prevConfirmedMapRef.current = currentMap;

    if (revertedIds.length > 0) {
      const revertedSet = new Set(revertedIds);
      setArrivalAlerts((prev) => prev.filter((item) => !revertedSet.has(item.id)));
      setRecentIds((prev) => {
        const next = new Set(prev);
        revertedIds.forEach((id) => next.delete(id));
        return next;
      });
    }

    if (newlyConfirmed.length > 0) {
      const newAlerts: ArrivalAlert[] = newlyConfirmed.map((g) => ({
        id: g.id,
        pg: g.pg,
        nome_completo: g.nome_completo,
        funcao: g.funcao,
        destino: g.destino,
        timeLabel: formatArrivalTime(g.confirmado_em),
      }));

      setArrivalAlerts((prev) => {
        const incomingIds = new Set(newAlerts.map((a) => a.id));
        const kept = prev.filter((item) => !incomingIds.has(item.id));
        return [...newAlerts, ...kept].slice(0, 5);
      });

      setRecentIds((prev) => {
        const next = new Set(prev);
        newlyConfirmed.forEach((g) => next.add(g.id));
        return next;
      });

      for (const g of newlyConfirmed) {
        const existingTimer = highlightTimersRef.current.get(g.id);
        if (existingTimer) window.clearTimeout(existingTimer);
        const timer = window.setTimeout(() => {
          setRecentIds((prev) => {
            const next = new Set(prev);
            next.delete(g.id);
            return next;
          });
          highlightTimersRef.current.delete(g.id);
        }, 20000);
        highlightTimersRef.current.set(g.id, timer);
      }

      try {
        if ('vibrate' in navigator) {
          navigator.vibrate([120, 60, 120]);
        }
      } catch {
        // Ignora caso o navegador bloqueie vibração
      }
    }
  }, [guests, loading]);

  useEffect(() => {
    const timers = highlightTimersRef.current;
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  const orderedGuests = useMemo(() => sortCerimonialGuests(guests), [guests]);

  const visibleGuests = useMemo(
    () => filterGuests(orderedGuests, search, filter),
    [orderedGuests, search, filter]
  );

  const dismissAlerts = () => setArrivalAlerts([]);
  const dismissOneAlert = (id: string) =>
    setArrivalAlerts((prev) => prev.filter((item) => item.id !== id));

  return (
    <div>
      {arrivalAlerts.length > 0 && (
        <aside
          className="cerimonial-alert-banner"
          role="status"
          aria-live="assertive"
          aria-label="Alerta de presença confirmada"
        >
          <div className="cerimonial-alert-header">
            <div className="cerimonial-alert-title">
              <BellRing size={17} />
              <span>
                {arrivalAlerts.length === 1
                  ? 'Presença confirmada agora'
                  : `${arrivalAlerts.length} presenças confirmadas`}
              </span>
            </div>
            <button
              type="button"
              className="cerimonial-alert-dismiss-all"
              onClick={dismissAlerts}
            >
              Limpar aviso
            </button>
          </div>

          <ul className="cerimonial-alert-list">
            {arrivalAlerts.slice(0, 3).map((item) => (
              <li key={item.id} className="cerimonial-alert-item">
                <div className="cerimonial-alert-item-text">
                  <strong>
                    {item.pg} {item.nome_completo}
                  </strong>
                  <span>
                    {item.funcao ? `${item.funcao} · ` : ''}
                    {item.destino}
                    {item.timeLabel ? ` · às ${item.timeLabel}` : ''}
                  </span>
                </div>
                <button
                  type="button"
                  className="cerimonial-alert-close"
                  onClick={() => dismissOneAlert(item.id)}
                  aria-label={`Dispensar aviso de ${item.nome_completo}`}
                >
                  <X size={15} />
                </button>
              </li>
            ))}
          </ul>
          {arrivalAlerts.length > 3 && (
            <div className="cerimonial-alert-more">
              + {arrivalAlerts.length - 3} outro(s) confirmado(s) recentemente
            </div>
          )}
        </aside>
      )}

      <StatsAndFilterBar
        counts={counts}
        search={search}
        onSearchChange={setSearch}
        filter={filter}
        onFilterChange={setFilter}
      />

      <section className="sheet-container" aria-label="Planilha do Cerimonial">
        {loading ? (
          <div className="empty-state">Carregando lista do Cerimonial...</div>
        ) : visibleGuests.length === 0 ? (
          <div className="empty-state">
            {guests.length === 0
              ? 'Nenhum convidado lançado pelo Administrador até o momento.'
              : 'Nenhum convidado encontrado para o filtro selecionado.'}
          </div>
        ) : (
          <div className="sheet-scroll">
            <table className="guest-sheet cerimonial-sheet">
              <thead>
                <tr>
                  <th>P/G</th>
                  <th>Nome completo</th>
                  <th>Função</th>
                  <th>Destino</th>
                  <th style={{ textAlign: 'right' }}>Situação</th>
                </tr>
              </thead>
              <tbody>
                {visibleGuests.map((guest) => {
                  const isFresh = guest.confirmado && recentIds.has(guest.id);
                  return (
                    <tr
                      key={guest.id}
                      className={`${guest.confirmado ? 'row-confirmed' : 'row-pending'}${
                        isFresh ? ' row-just-confirmed' : ''
                      }`}
                    >
                      <td className="col-pg">{guest.pg}</td>
                      <td className="col-name">
                        {guest.nome_completo}
                        {isFresh && <span className="badge-fresh">Novo</span>}
                      </td>
                      <td className="col-role">{guest.funcao || '—'}</td>
                      <td className="col-destino">
                        <span className="destino-badge-cerimonial">{guest.destino}</span>
                      </td>
                      <td className="col-action">
                        <span className="status-pill-cerimonial">
                          {guest.confirmado ? (
                            <>
                              <CheckCircle2 size={15} />
                              <span>Confirmado</span>
                            </>
                          ) : (
                            <>
                              <Clock size={15} />
                              <span>Pendente</span>
                            </>
                          )}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
