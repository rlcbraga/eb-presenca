import type { Guest, GuestInput } from '../types/guest';

export interface PgOption {
  value: string;
  label: string;
  rank: number;
}

export const EB_PG_OPTIONS: PgOption[] = [
  { value: 'Gen Ex', label: 'Gen Ex — General de Exército', rank: 2 },
  { value: 'Gen Div', label: 'Gen Div — General de Divisão', rank: 3 },
  { value: 'Gen Bda', label: 'Gen Bda — General de Brigada', rank: 4 },
  { value: 'Cel', label: 'Cel — Coronel', rank: 5 },
  { value: 'Ten Cel', label: 'Ten Cel — Tenente-Coronel', rank: 6 },
  { value: 'Maj', label: 'Maj — Major', rank: 7 },
  { value: 'Cap', label: 'Cap — Capitão', rank: 8 },
  { value: '1º Ten', label: '1º Ten — 1º Tenente', rank: 9 },
  { value: '2º Ten', label: '2º Ten — 2º Tenente', rank: 10 },
  { value: 'Asp Of', label: 'Asp Of — Aspirante a Oficial', rank: 11 },
  { value: 'Cad', label: 'Cad — Cadete', rank: 12 },
  { value: 'Subten', label: 'Subten — Subtenente', rank: 13 },
  { value: '1º Sgt', label: '1º Sgt — 1º Sargento', rank: 14 },
  { value: '2º Sgt', label: '2º Sgt — 2º Sargento', rank: 15 },
  { value: '3º Sgt', label: '3º Sgt — 3º Sargento', rank: 16 },
  { value: 'Cb', label: 'Cb — Cabo', rank: 18 },
  { value: 'Sd', label: 'Sd — Soldado', rank: 19 },
  { value: 'Autoridade', label: 'Autoridade Civil', rank: 90 },
  { value: 'Civil', label: 'Civil', rank: 95 },
  { value: 'Convidado', label: 'Convidado', rank: 98 },
];

const RANK_ALIASES: Array<[RegExp, number]> = [
  [/^(marechal|mar)$/, 1],
  [/^(gen\s*ex|general\s*de\s*exercito|almirante\s*de\s*esquadra|tenente\s*brigadeiro)/, 2],
  [/^(gen\s*div|general\s*de\s*divisao|vice\s*almirante|major\s*brigadeiro)/, 3],
  [/^(gen\s*bda|general\s*de\s*brigada|contra\s*almirante|brigadeiro)/, 4],
  [/^(cel|coronel|cmg|capitao\s*de\s*mar\s*e\s*guerra)$/, 5],
  [/^(ten\s*cel|tc|tenente\s*coronel|cf|capitao\s*de\s*fragata)$/, 6],
  [/^(maj|major|cc|capitao\s*de\s*corveta)$/, 7],
  [/^(cap|capitao|ct|capitao\s*tenente)$/, 8],
  [/^(1o?\s*ten|1\s*ten|1o?\s*tenente|primeiro\s*tenente)$/, 9],
  [/^(2o?\s*ten|2\s*ten|2o?\s*tenente|segundo\s*tenente)$/, 10],
  [/^(asp\s*of|asp|aspirante(\s*a\s*oficial)?|gm|guarda\s*marinha)$/, 11],
  [/^(cad|cadete)$/, 12],
  [/^(subten|sub\s*ten|st|subtenente|suboficial|so)$/, 13],
  [/^(1o?\s*sgt|1\s*sgt|1o?\s*sargento|primeiro\s*sargento)$/, 14],
  [/^(2o?\s*sgt|2\s*sgt|2o?\s*sargento|segundo\s*sargento)$/, 15],
  [/^(3o?\s*sgt|3\s*sgt|3o?\s*sargento|terceiro\s*sargento)$/, 16],
  [/^(tm|taifeiro\s*mor)$/, 17],
  [/^(cb|cabo)$/, 18],
  [/^(sd|soldado|mn|marinheiro)$/, 19],
  [/^(autoridade|prefeito|governador|senador|deputado|juiz|promotor|ministro|secretario)/, 90],
  [/^(civil|sr|sra|dr|dra|prof)/, 95],
  [/^(convidado|convidada)/, 98],
];

function normalizePg(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[º°ª.]/g, '')
    .replace(/[-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getPgRank(pg: string): number {
  const normalized = normalizePg(pg);
  if (!normalized) return 999;

  for (const [pattern, rank] of RANK_ALIASES) {
    if (pattern.test(normalized)) {
      return rank;
    }
  }
  return 99;
}

export function sortGuestsByPrecedence(guests: Guest[]): Guest[] {
  return [...guests].sort((a, b) => {
    const rankDiff = getPgRank(a.pg) - getPgRank(b.pg);
    if (rankDiff !== 0) return rankDiff;

    const nameDiff = a.nome_completo.localeCompare(b.nome_completo, 'pt-BR', {
      sensitivity: 'base',
    });
    if (nameDiff !== 0) return nameDiff;

    return a.created_at.localeCompare(b.created_at);
  });
}

/**
 * Ordena a lista do Cerimonial mantendo os confirmados (verdes) sempre no topo
 * e os pendentes (vermelhos) abaixo, preservando a precedência militar em cada bloco.
 */
export function sortCerimonialGuests(guests: Guest[]): Guest[] {
  const ordered = sortGuestsByPrecedence(guests);
  const confirmed: Guest[] = [];
  const pending: Guest[] = [];

  for (const guest of ordered) {
    if (guest.confirmado) {
      confirmed.push(guest);
    } else {
      pending.push(guest);
    }
  }

  return [...confirmed, ...pending];
}

export function parseBulkGuests(rawText: string): GuestInput[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const parsed: GuestInput[] = [];

  for (const line of lines) {
    let parts: string[];
    if (line.includes('\t')) {
      parts = line.split('\t');
    } else if (line.includes(';')) {
      parts = line.split(';');
    } else if (line.includes('|')) {
      parts = line.split('|');
    } else if (line.includes(',')) {
      parts = line.split(',');
    } else {
      continue;
    }

    const cleaned = parts.map((p) => p.trim());
    const pg = cleaned[0] ?? '';
    const nome_completo = cleaned[1] ?? '';
    const funcao = cleaned[2] ?? '';
    const rawDestino = normalizePg(cleaned[3] ?? '');
    const destino = rawDestino === 'gabinete' ? 'Gabinete' : 'Palanque';

    if (!pg || !nome_completo) continue;

    // Ignora linha de cabeçalho comum copiada de planilha
    const normPg = normalizePg(pg);
    const normNome = normalizePg(nome_completo);
    if (
      (normPg === 'p/g' || normPg === 'pg' || normPg === 'posto' || normPg === 'posto/graduacao') &&
      normNome.includes('nome')
    ) {
      continue;
    }

    parsed.push({ pg, nome_completo, funcao, destino });
  }

  return parsed;
}
