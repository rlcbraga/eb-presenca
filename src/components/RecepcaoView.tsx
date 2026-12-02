import { useMemo, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import type { Guest, GuestFilter } from '../types/guest';
import { filterGuests, StatsAndFilterBar } from './StatsAndFilterBar';

interface RecepcaoViewProps {
  guests: Guest[];
  counts: {
    total: number;
    confirmados: number;
    pendentes: number;
  };
  loading: boolean;
  onToggleConfirmation: (id: string, confirmado: boolean) => Promise<void>;
}

export function RecepcaoView({
  guests,
  counts,
  loading,
  onToggleConfirmation,
}: RecepcaoViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<GuestFilter>('todos');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const visibleGuests = useMemo(
    () => filterGuests(guests, search, filter),
    [guests, search, filter]
  );

  const handleToggle = async (guest: Guest, nextStatus: boolean) => {
    setActionError(null);
    setBusyId(guest.id);
    try {
      await onToggleConfirmation(guest.id, nextStatus);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Não foi possível atualizar a presença.'
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      {actionError && (
        <div className="alert alert-error" role="alert">
          <span>{actionError}</span>
        </div>
      )}

      <StatsAndFilterBar
        counts={counts}
        search={search}
        onSearchChange={setSearch}
        filter={filter}
        onFilterChange={setFilter}
      />

      <section className="sheet-container" aria-label="Planilha da Recepção">
        {loading ? (
          <div className="empty-state">Carregando lista de convidados...</div>
        ) : visibleGuests.length === 0 ? (
          <div className="empty-state">
            {guests.length === 0
              ? 'Aguardando o Administrador cadastrar os convidados.'
              : 'Nenhum convidado encontrado para o filtro selecionado.'}
          </div>
        ) : (
          <div className="sheet-scroll">
            <table className="guest-sheet">
              <thead>
                <tr>
                  <th>P/G</th>
                  <th>Nome completo</th>
                  <th>Função</th>
                  <th>Destino</th>
                  <th style={{ textAlign: 'right' }}>Presença</th>
                </tr>
              </thead>
              <tbody>
                {visibleGuests.map((guest) => {
                  const isBusy = busyId === guest.id;
                  return (
                    <tr key={guest.id}>
                      <td className="col-pg">{guest.pg}</td>
                      <td className="col-name">{guest.nome_completo}</td>
                      <td className="col-role">{guest.funcao || '—'}</td>
                      <td className="col-destino">
                        <span
                          className={`destino-badge ${
                            guest.destino === 'Gabinete' ? 'destino-gabinete' : 'destino-palanque'
                          }`}
                        >
                          {guest.destino}
                        </span>
                      </td>
                      <td className="col-action">
                        {!guest.confirmado ? (
                          <button
                            type="button"
                            className="btn-confirm-green"
                            disabled={isBusy}
                            onClick={() => void handleToggle(guest, true)}
                          >
                            <Check size={16} strokeWidth={2.8} />
                            <span>Confirmar</span>
                          </button>
                        ) : (
                          <div className="confirmed-cell-actions">
                            <span className="badge-confirmed">
                              <Check size={13} strokeWidth={2.8} />
                              Presente
                            </span>
                            <button
                              type="button"
                              className="btn-undo"
                              disabled={isBusy}
                              onClick={() => void handleToggle(guest, false)}
                              title="Desfazer confirmação"
                            >
                              <RotateCcw size={11} style={{ marginRight: 4, verticalAlign: '-1px' }} />
                              Desfazer
                            </button>
                          </div>
                        )}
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
