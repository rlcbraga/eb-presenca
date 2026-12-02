import { useState } from 'react';
import { AdminView } from './components/AdminView';
import { CerimonialView } from './components/CerimonialView';
import { Header } from './components/Header';
import { RecepcaoView } from './components/RecepcaoView';
import { RoleSelector } from './components/RoleSelector';
import { useGuests } from './hooks/useGuests';
import type { UserRole } from './types/guest';

export function App() {
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const {
    guests,
    counts,
    loading,
    error,
    backendMode,
    realtimeOnline,
    addGuest,
    addGuestsBulk,
    editGuest,
    toggleConfirmation,
    removeGuest,
    removeAllGuests,
  } = useGuests();

  if (!selectedRole) {
    return (
      <RoleSelector
        totalGuests={counts.total}
        confirmedGuests={counts.confirmados}
        backendMode={backendMode}
        onSelectRole={setSelectedRole}
      />
    );
  }

  return (
    <div className="app-shell">
      <Header
        role={selectedRole}
        backendMode={backendMode}
        realtimeOnline={realtimeOnline}
        onSwitchRole={() => setSelectedRole(null)}
      />

      <main className="main-content">
        {backendMode === 'local' && (
          <div className="alert alert-info" role="note">
            <span>
              Executando em <strong>modo demonstração local</strong> neste navegador. Para
              sincronizar múltiplos celulares via 4G/5G, configure o Supabase conforme o guia{' '}
              <code>DEPLOY.md</code>.
            </span>
          </div>
        )}

        {error && (
          <div className="alert alert-error" role="alert">
            <span>Erro de conexão com o banco: {error}</span>
          </div>
        )}

        {selectedRole === 'administrador' && (
          <AdminView
            guests={guests}
            loading={loading}
            onAddGuest={addGuest}
            onAddGuestsBulk={addGuestsBulk}
            onEditGuest={editGuest}
            onDeleteGuest={removeGuest}
            onClearAll={removeAllGuests}
          />
        )}

        {selectedRole === 'recepcao' && (
          <RecepcaoView
            guests={guests}
            counts={counts}
            loading={loading}
            onToggleConfirmation={toggleConfirmation}
          />
        )}

        {selectedRole === 'cerimonial' && (
          <CerimonialView guests={guests} counts={counts} loading={loading} />
        )}
      </main>
    </div>
  );
}

export default App;
