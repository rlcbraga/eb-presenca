import { ChevronRight, ClipboardCheck, ShieldCheck, UserPlus } from 'lucide-react';
import type { StorageBackendMode, UserRole } from '../types/guest';

interface RoleSelectorProps {
  totalGuests: number;
  confirmedGuests: number;
  backendMode: StorageBackendMode | null;
  onSelectRole: (role: UserRole) => void;
}

export function RoleSelector({
  totalGuests,
  confirmedGuests,
  backendMode,
  onSelectRole,
}: RoleSelectorProps) {
  const backendBadgeText =
    backendMode === 'supabase'
      ? 'Conectado ao banco na nuvem (Supabase)'
      : backendMode === 'sqlite'
        ? 'Conectado ao banco local (SQLite)'
        : 'Modo demonstração local (sem Supabase configurado)';

  return (
    <main className="role-screen">
      <div className="role-card-wrapper">
        <div className="role-hero">
          <div className="role-hero-badge">
            <svg width="38" height="38" viewBox="0 0 64 64" fill="none" aria-hidden="true">
              <path
                d="M32 8L52 16.5V31.5C52 44.2 43.5 55.2 32 58C20.5 55.2 12 44.2 12 31.5V16.5L32 8Z"
                stroke="#C8A960"
                strokeWidth="3.5"
              />
              <path
                d="M23.5 32.5L29.5 38.5L41.5 25"
                stroke="#F7F8F4"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <h1>EB Presença</h1>
          <p>Conferência de convidados do evento. Selecione seu perfil de acesso:</p>
        </div>

        <div className="role-list" role="list">
          <button
            type="button"
            className="role-option"
            onClick={() => onSelectRole('administrador')}
          >
            <div className="role-icon-box">
              <UserPlus size={22} />
            </div>
            <div className="role-option-body">
              <span className="role-option-title">Administrador</span>
              <span className="role-option-desc">
                Adicionar, editar, importar e organizar a lista de convidados.
              </span>
            </div>
            <ChevronRight className="role-chevron" size={20} />
          </button>

          <button
            type="button"
            className="role-option"
            onClick={() => onSelectRole('cerimonial')}
          >
            <div className="role-icon-box">
              <ShieldCheck size={22} />
            </div>
            <div className="role-option-body">
              <span className="role-option-title">Cerimonial</span>
              <span className="role-option-desc">
                Painel único em tempo real com convidados iluminados em verde ou vermelho.
              </span>
            </div>
            <ChevronRight className="role-chevron" size={20} />
          </button>

          <button
            type="button"
            className="role-option"
            onClick={() => onSelectRole('recepcao')}
          >
            <div className="role-icon-box">
              <ClipboardCheck size={22} />
            </div>
            <div className="role-option-body">
              <span className="role-option-title">Recepção</span>
              <span className="role-option-desc">
                Planilha de entrada com botão verde para confirmar presença.
              </span>
            </div>
            <ChevronRight className="role-chevron" size={20} />
          </button>
        </div>

        <div className="role-footer-info">
          <span className="backend-chip">{backendBadgeText}</span>
          <span>
            {totalGuests === 0
              ? 'Nenhum convidado cadastrado ainda.'
              : `${totalGuests} convidado(s) cadastrado(s) · ${confirmedGuests} confirmado(s)`}
          </span>
        </div>
      </div>
    </main>
  );
}
