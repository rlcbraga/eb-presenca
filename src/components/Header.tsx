import { ArrowLeftRight } from 'lucide-react';
import type { StorageBackendMode, UserRole } from '../types/guest';

interface HeaderProps {
  role: UserRole;
  backendMode: StorageBackendMode | null;
  realtimeOnline: boolean;
  onSwitchRole: () => void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  administrador: 'Administrador',
  cerimonial: 'Cerimonial',
  recepcao: 'Recepção',
};

export function Header({ role, backendMode, realtimeOnline, onSwitchRole }: HeaderProps) {
  const modeLabel =
    backendMode === 'supabase'
      ? realtimeOnline
        ? 'Nuvem · Ao vivo'
        : 'Nuvem · Sincronizando'
      : backendMode === 'sqlite'
        ? realtimeOnline
          ? 'Banco Local · Ao vivo'
          : 'Banco Local · Sincronizando'
        : 'Modo Demonstração (Navegador)';

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <div className="brand-group">
          <svg
            className="brand-emblem"
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
          >
            <rect width="64" height="64" rx="14" fill="#243019" />
            <path
              d="M32 10L50 17.5V31.5C50 43.2 42.3 53.3 32 56C21.7 53.3 14 43.2 14 31.5V17.5L32 10Z"
              stroke="#C8A960"
              strokeWidth="3"
            />
            <path
              d="M24 32L29.5 37.5L41 25"
              stroke="#F7F8F4"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <div className="brand-titles">
            <div className="brand-name">
              <span>EB Presença</span>
              <span className="role-pill">{ROLE_LABELS[role]}</span>
            </div>
            <div className="sync-status">
              <span className={`sync-dot ${realtimeOnline ? '' : 'offline'}`} />
              <span>{modeLabel}</span>
            </div>
          </div>
        </div>

        <button type="button" className="btn-switch-role" onClick={onSwitchRole}>
          <ArrowLeftRight size={15} />
          <span>Trocar perfil</span>
        </button>
      </div>
    </header>
  );
}
