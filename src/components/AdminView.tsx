import { useMemo, useState, type FormEvent } from 'react';
import {
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Guest, GuestDestination, GuestInput } from '../types/guest';
import { EB_PG_OPTIONS, parseBulkGuests } from '../utils/militaryPrecedence';

interface AdminViewProps {
  guests: Guest[];
  loading: boolean;
  onAddGuest: (input: GuestInput) => Promise<void>;
  onAddGuestsBulk: (items: GuestInput[]) => Promise<number>;
  onEditGuest: (id: string, input: GuestInput) => Promise<void>;
  onDeleteGuest: (id: string) => Promise<void>;
  onClearAll: () => Promise<void>;
}

const CUSTOM_PG_VALUE = '__CUSTOM__';

function isPresetPg(pg: string): boolean {
  return EB_PG_OPTIONS.some((opt) => opt.value.toLowerCase() === pg.trim().toLowerCase());
}

export function AdminView({
  guests,
  loading,
  onAddGuest,
  onAddGuestsBulk,
  onEditGuest,
  onDeleteGuest,
  onClearAll,
}: AdminViewProps) {
  const [pgSelect, setPgSelect] = useState('Cel');
  const [customPg, setCustomPg] = useState('');
  const [nomeCompleto, setNomeCompleto] = useState('');
  const [funcao, setFuncao] = useState('');
  const [destino, setDestino] = useState<GuestDestination>('Palanque');

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const [search, setSearch] = useState('');

  // Modal de edição
  const [editingGuest, setEditingGuest] = useState<Guest | null>(null);
  const [editPgSelect, setEditPgSelect] = useState('Cel');
  const [editCustomPg, setEditCustomPg] = useState('');
  const [editNome, setEditNome] = useState('');
  const [editFuncao, setEditFuncao] = useState('');
  const [editDestino, setEditDestino] = useState<GuestDestination>('Palanque');

  // Modal de importação em lote
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkText, setBulkText] = useState('');

  // Confirmação de limpeza total
  const [confirmClear, setConfirmClear] = useState(false);

  const effectivePg = pgSelect === CUSTOM_PG_VALUE ? customPg.trim() : pgSelect;

  const filteredGuests = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return guests;
    return guests.filter(
      (g) =>
        g.pg.toLowerCase().includes(term) ||
        g.nome_completo.toLowerCase().includes(term) ||
        g.funcao.toLowerCase().includes(term) ||
        g.destino.toLowerCase().includes(term)
    );
  }, [guests, search]);

  const parsedBulkPreview = useMemo(() => parseBulkGuests(bulkText), [bulkText]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!effectivePg) {
      setFeedback({ type: 'error', text: 'Informe o P/G (Posto ou Graduação).' });
      return;
    }
    if (!nomeCompleto.trim()) {
      setFeedback({ type: 'error', text: 'Informe o Nome completo do convidado.' });
      return;
    }

    setSubmitting(true);
    try {
      await onAddGuest({
        pg: effectivePg,
        nome_completo: nomeCompleto.trim(),
        funcao: funcao.trim(),
        destino,
      });
      setNomeCompleto('');
      setFuncao('');
      if (pgSelect === CUSTOM_PG_VALUE) {
        setCustomPg('');
      }
      setFeedback({ type: 'success', text: 'Convidado adicionado e enviado para a Recepção.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao adicionar convidado.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (guest: Guest) => {
    setEditingGuest(guest);
    if (isPresetPg(guest.pg)) {
      const matched = EB_PG_OPTIONS.find(
        (opt) => opt.value.toLowerCase() === guest.pg.trim().toLowerCase()
      );
      setEditPgSelect(matched ? matched.value : CUSTOM_PG_VALUE);
      setEditCustomPg('');
    } else {
      setEditPgSelect(CUSTOM_PG_VALUE);
      setEditCustomPg(guest.pg);
    }
    setEditNome(guest.nome_completo);
    setEditFuncao(guest.funcao);
    setEditDestino(guest.destino);
  };

  const handleEditSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingGuest) return;
    const nextPg = editPgSelect === CUSTOM_PG_VALUE ? editCustomPg.trim() : editPgSelect;
    if (!nextPg || !editNome.trim()) return;

    setSubmitting(true);
    try {
      await onEditGuest(editingGuest.id, {
        pg: nextPg,
        nome_completo: editNome.trim(),
        funcao: editFuncao.trim(),
        destino: editDestino,
      });
      setEditingGuest(null);
      setFeedback({ type: 'success', text: 'Dados do convidado atualizados.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao editar convidado.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkImport = async () => {
    if (parsedBulkPreview.length === 0) return;
    setSubmitting(true);
    try {
      const addedCount = await onAddGuestsBulk(parsedBulkPreview);
      setBulkText('');
      setShowBulkModal(false);
      setFeedback({
        type: 'success',
        text: `${addedCount} convidado(s) importado(s) com sucesso.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao importar lista.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (guest: Guest) => {
    try {
      await onDeleteGuest(guest.id);
      setFeedback({ type: 'success', text: `${guest.pg} ${guest.nome_completo} removido.` });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao remover convidado.',
      });
    }
  };

  const handleClearAll = async () => {
    setSubmitting(true);
    try {
      await onClearAll();
      setConfirmClear(false);
      setFeedback({ type: 'success', text: 'Lista de convidados limpa para novo evento.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao limpar lista.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      {feedback && (
        <div
          className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}
          role="status"
        >
          <span>{feedback.text}</span>
        </div>
      )}

      <section className="panel" aria-label="Cadastrar convidado">
        <div className="panel-header">
          <h2 className="panel-title">
            <Plus size={18} />
            Adicionar Convidado
          </h2>
          <button
            type="button"
            className="btn btn-secondary btn-compact"
            onClick={() => setShowBulkModal(true)}
          >
            <Upload size={15} />
            Importar lista
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="field-group">
              <label className="field-label" htmlFor="pg-select">
                P/G
              </label>
              <select
                id="pg-select"
                className="input-control"
                value={pgSelect}
                onChange={(e) => setPgSelect(e.target.value)}
              >
                {EB_PG_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
                <option value={CUSTOM_PG_VALUE}>Outro (digitar P/G)...</option>
              </select>
              {pgSelect === CUSTOM_PG_VALUE && (
                <input
                  type="text"
                  className="input-control"
                  placeholder="Ex.: CMG, Brig, Dr., Prefeito"
                  value={customPg}
                  onChange={(e) => setCustomPg(e.target.value)}
                  required
                />
              )}
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="nome-completo">
                Nome completo
              </label>
              <input
                id="nome-completo"
                type="text"
                className="input-control"
                placeholder="Ex.: João Carlos da Silva"
                value={nomeCompleto}
                onChange={(e) => setNomeCompleto(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="funcao-input">
                Função
              </label>
              <input
                id="funcao-input"
                type="text"
                className="input-control"
                placeholder="Ex.: Comandante da 1ª Bda"
                value={funcao}
                onChange={(e) => setFuncao(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="destino-select">
                Destino
              </label>
              <select
                id="destino-select"
                className="input-control"
                value={destino}
                onChange={(e) => setDestino(e.target.value as GuestDestination)}
              >
                <option value="Palanque">Palanque</option>
                <option value="Gabinete">Gabinete</option>
              </select>
            </div>
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Plus size={17} />
              {submitting ? 'Salvando...' : 'Adicionar Convidado'}
            </button>
          </div>
        </form>
      </section>

      <section className="panel" aria-label="Lista cadastrada">
        <div className="panel-header">
          <h2 className="panel-title">
            <FileSpreadsheet size={18} />
            Convidados Cadastrados ({guests.length})
          </h2>

          {guests.length > 0 && (
            <button
              type="button"
              className="btn btn-danger-outline btn-compact"
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 size={14} />
              Limpar lista
            </button>
          )}
        </div>

        <div className="search-box" style={{ marginBottom: 12 }}>
          <Search size={16} className="search-icon" aria-hidden="true" />
          <input
            type="search"
            className="input-control search-input"
            placeholder="Filtrar por P/G, nome, função ou destino..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setSearch('')}
              aria-label="Limpar busca"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="sheet-container">
          {loading ? (
            <div className="empty-state">Carregando lista de convidados...</div>
          ) : filteredGuests.length === 0 ? (
            <div className="empty-state">
              {guests.length === 0
                ? 'Nenhum convidado cadastrado. Use o formulário acima ou "Importar lista".'
                : 'Nenhum convidado corresponde à busca informada.'}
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
                    <th style={{ textAlign: 'right' }}>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredGuests.map((guest) => (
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
                        <div className="admin-row-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            title="Editar convidado"
                            aria-label={`Editar ${guest.nome_completo}`}
                            onClick={() => openEditModal(guest)}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn danger"
                            title="Excluir convidado"
                            aria-label={`Excluir ${guest.nome_completo}`}
                            onClick={() => void handleDelete(guest)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {editingGuest && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Editar convidado">
          <div className="modal-card">
            <div className="modal-header">
              <h3 className="modal-title">Editar Convidado</h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setEditingGuest(null)}
                aria-label="Fechar"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleEditSave}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="field-group">
                  <label className="field-label" htmlFor="edit-pg-select">
                    P/G
                  </label>
                  <select
                    id="edit-pg-select"
                    className="input-control"
                    value={editPgSelect}
                    onChange={(e) => setEditPgSelect(e.target.value)}
                  >
                    {EB_PG_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                    <option value={CUSTOM_PG_VALUE}>Outro (digitar P/G)...</option>
                  </select>
                  {editPgSelect === CUSTOM_PG_VALUE && (
                    <input
                      type="text"
                      className="input-control"
                      value={editCustomPg}
                      onChange={(e) => setEditCustomPg(e.target.value)}
                      required
                    />
                  )}
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="edit-nome">
                    Nome completo
                  </label>
                  <input
                    id="edit-nome"
                    type="text"
                    className="input-control"
                    value={editNome}
                    onChange={(e) => setEditNome(e.target.value)}
                    required
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="edit-funcao">
                    Função
                  </label>
                  <input
                    id="edit-funcao"
                    type="text"
                    className="input-control"
                    value={editFuncao}
                    onChange={(e) => setEditFuncao(e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="edit-destino">
                    Destino
                  </label>
                  <select
                    id="edit-destino"
                    className="input-control"
                    value={editDestino}
                    onChange={(e) => setEditDestino(e.target.value as GuestDestination)}
                  >
                    <option value="Palanque">Palanque</option>
                    <option value="Gabinete">Gabinete</option>
                  </select>
                </div>
              </div>

              <div className="form-actions" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setEditingGuest(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  Salvar Alterações
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showBulkModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Importar convidados em lote"
        >
          <div className="modal-card">
            <div className="modal-header">
              <h3 className="modal-title">Importar Convidados em Lote</h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowBulkModal(false)}
                aria-label="Fechar"
              >
                <X size={16} />
              </button>
            </div>
            <p style={{ marginTop: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
              Cole linhas diretamente do Excel ou digite um convidado por linha separado por{' '}
              <strong>ponto e vírgula (;)</strong> ou <strong>TAB</strong> no formato:
              <br />
              <code>P/G ; Nome completo ; Função ; Palanque/Gabinete</code>
            </p>
            <textarea
              className="input-control textarea-control"
              placeholder={
                'Gen Bda; Carlos Alberto Mendes; Comandante da Brigada; Palanque\nCel; Roberto Lima; Chefe do EM; Gabinete\nCivil; Ana Paula Souza; Prefeita Municipal; Palanque'
              }
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
            />

            {parsedBulkPreview.length > 0 && (
              <div className="preview-box">
                <strong>{parsedBulkPreview.length} convidado(s) identificado(s):</strong>
                {parsedBulkPreview.slice(0, 8).map((item, idx) => (
                  <div key={idx} className="preview-item">
                    <strong>{item.pg}</strong> — {item.nome_completo}
                    {item.funcao ? ` (${item.funcao})` : ''} · <em>{item.destino}</em>
                  </div>
                ))}
                {parsedBulkPreview.length > 8 && (
                  <div className="preview-item">
                    ... e mais {parsedBulkPreview.length - 8} convidado(s).
                  </div>
                )}
              </div>
            )}

            <div className="form-actions" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowBulkModal(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={submitting || parsedBulkPreview.length === 0}
                onClick={() => void handleBulkImport()}
              >
                Importar ({parsedBulkPreview.length})
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmClear && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar limpeza"
        >
          <div className="modal-card">
            <div className="modal-header">
              <h3 className="modal-title">Limpar toda a lista?</h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setConfirmClear(false)}
                aria-label="Fechar"
              >
                <X size={16} />
              </button>
            </div>
            <p style={{ marginTop: 0, fontSize: '0.92rem' }}>
              Esta ação removerá permanentemente todos os <strong>{guests.length}</strong>{' '}
              convidados cadastrados neste evento.
            </p>
            <div className="form-actions" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmClear(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-danger-outline"
                disabled={submitting}
                onClick={() => void handleClearAll()}
              >
                Sim, limpar tudo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
