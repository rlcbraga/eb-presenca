import { Search, X } from 'lucide-react';
import type { Guest, GuestFilter } from '../types/guest';

interface StatsAndFilterBarProps {
  counts: {
    total: number;
    confirmados: number;
    pendentes: number;
  };
  search: string;
  onSearchChange: (value: string) => void;
  filter: GuestFilter;
  onFilterChange: (value: GuestFilter) => void;
}

export function filterGuests(
  guests: Guest[],
  search: string,
  filter: GuestFilter
): Guest[] {
  const term = search.trim().toLowerCase();

  return guests.filter((guest) => {
    if (filter === 'confirmados' && !guest.confirmado) return false;
    if (filter === 'pendentes' && guest.confirmado) return false;

    if (!term) return true;

    return (
      guest.pg.toLowerCase().includes(term) ||
      guest.nome_completo.toLowerCase().includes(term) ||
      guest.funcao.toLowerCase().includes(term) ||
      guest.destino.toLowerCase().includes(term)
    );
  });
}

export function StatsAndFilterBar({
  counts,
  search,
  onSearchChange,
  filter,
  onFilterChange,
}: StatsAndFilterBarProps) {
  return (
    <>
      <section className="stats-grid" aria-label="Resumo de presença">
        <div className="stat-box">
          <span className="stat-value">{counts.total}</span>
          <span className="stat-label">Total</span>
        </div>
        <div className="stat-box stat-green">
          <span className="stat-value">{counts.confirmados}</span>
          <span className="stat-label">Confirmados</span>
        </div>
        <div className="stat-box stat-red">
          <span className="stat-value">{counts.pendentes}</span>
          <span className="stat-label">Pendentes</span>
        </div>
      </section>

      <div className="toolbar-controls">
        <div className="search-box">
          <Search size={16} className="search-icon" aria-hidden="true" />
          <input
            type="search"
            className="input-control search-input"
            placeholder="Buscar por P/G, nome, função ou destino..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Buscar convidados"
          />
          {search && (
            <button
              type="button"
              className="search-clear"
              onClick={() => onSearchChange('')}
              aria-label="Limpar busca"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="filter-tabs" role="tablist" aria-label="Filtro de presença">
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'todos'}
            className={`filter-tab ${filter === 'todos' ? 'active' : ''}`}
            onClick={() => onFilterChange('todos')}
          >
            Todos ({counts.total})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'confirmados'}
            className={`filter-tab ${filter === 'confirmados' ? 'active' : ''}`}
            onClick={() => onFilterChange('confirmados')}
          >
            Presentes ({counts.confirmados})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'pendentes'}
            className={`filter-tab ${filter === 'pendentes' ? 'active' : ''}`}
            onClick={() => onFilterChange('pendentes')}
          >
            Pendentes ({counts.pendentes})
          </button>
        </div>
      </div>
    </>
  );
}
