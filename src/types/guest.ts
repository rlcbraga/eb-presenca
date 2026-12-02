export type UserRole = 'administrador' | 'cerimonial' | 'recepcao';

export type GuestFilter = 'todos' | 'confirmados' | 'pendentes';

export type StorageBackendMode = 'supabase' | 'sqlite' | 'local';

export interface Guest {
  id: string;
  pg: string;
  nome_completo: string;
  funcao: string;
  confirmado: boolean;
  confirmado_em: string | null;
  created_at: string;
}

export interface GuestInput {
  pg: string;
  nome_completo: string;
  funcao: string;
}
