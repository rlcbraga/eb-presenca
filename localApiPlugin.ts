import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin, ViteDevServer } from 'vite';
import { DatabaseSync } from 'node:sqlite';

interface GuestRow {
  id: string;
  pg: string;
  nome_completo: string;
  funcao: string;
  destino?: string;
  confirmado: number;
  confirmado_em: string | null;
  created_at: string;
}

function normalizeDestino(raw: unknown): 'Palanque' | 'Gabinete' {
  return String(raw ?? '').trim().toLowerCase() === 'gabinete' ? 'Gabinete' : 'Palanque';
}

function toApiGuest(row: GuestRow) {
  return {
    id: row.id,
    pg: row.pg,
    nome_completo: row.nome_completo,
    funcao: row.funcao,
    destino: normalizeDestino(row.destino),
    confirmado: Boolean(row.confirmado),
    confirmado_em: row.confirmado_em,
    created_at: row.created_at,
  };
}

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf-8').trim();
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, statusCode: number, data: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

export function localApiPlugin(): Plugin {
  let db: DatabaseSync | null = null;
  const sseClients = new Set<ServerResponse>();

  const broadcastChange = () => {
    const payload = `data: ${JSON.stringify({ type: 'change', ts: Date.now() })}\n\n`;
    for (const client of sseClients) {
      if (!client.writableEnded) {
        client.write(payload);
      }
    }
  };

  const ensureDb = (root: string): DatabaseSync => {
    if (db) return db;
    const dataDir = path.join(root, 'data');
    fs.mkdirSync(dataDir, { recursive: true });
    const dbPath = path.join(dataDir, 'eb-presenca.db');
    db = new DatabaseSync(dbPath);
    db.exec(`
      CREATE TABLE IF NOT EXISTS convidados (
        id TEXT PRIMARY KEY,
        pg TEXT NOT NULL,
        nome_completo TEXT NOT NULL,
        funcao TEXT NOT NULL DEFAULT '',
        destino TEXT NOT NULL DEFAULT 'Palanque',
        confirmado INTEGER NOT NULL DEFAULT 0,
        confirmado_em TEXT NULL,
        created_at TEXT NOT NULL
      );
    `);
    const columns = db.prepare('PRAGMA table_info(convidados)').all() as Array<{ name: string }>;
    if (!columns.some((col) => col.name === 'destino')) {
      db.exec("ALTER TABLE convidados ADD COLUMN destino TEXT NOT NULL DEFAULT 'Palanque';");
    }
    return db;
  };

  const attachMiddleware = (server: ViteDevServer) => {
    const database = ensureDb(server.config.root);

    server.middlewares.use(async (req, res, next) => {
      const reqUrl = req.url ?? '';
      if (!reqUrl.startsWith('/api/')) {
        return next();
      }

      const url = new URL(reqUrl, 'http://localhost');
      const pathname = url.pathname;

      try {
        if (req.method === 'GET' && pathname === '/api/health') {
          return sendJson(res, 200, { ok: true, mode: 'sqlite' });
        }

        if (req.method === 'GET' && pathname === '/api/events') {
          res.writeHead(200, {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
          });
          res.write(`data: ${JSON.stringify({ type: 'connected' })}\n\n`);
          sseClients.add(res);
          const heartbeat = setInterval(() => {
            if (!res.writableEnded) {
              res.write(': ping\n\n');
            }
          }, 20000);
          req.on('close', () => {
            clearInterval(heartbeat);
            sseClients.delete(res);
          });
          return;
        }

        if (req.method === 'GET' && pathname === '/api/convidados') {
          const rows = database
            .prepare('SELECT * FROM convidados ORDER BY created_at ASC')
            .all() as unknown as GuestRow[];
          return sendJson(res, 200, rows.map(toApiGuest));
        }

        if (req.method === 'POST' && pathname === '/api/convidados') {
          const body = await readJsonBody(req);
          const itemsRaw = Array.isArray(body.items) ? body.items : [body];
          const insertStmt = database.prepare(`
            INSERT INTO convidados (id, pg, nome_completo, funcao, destino, confirmado, confirmado_em, created_at)
            VALUES (?, ?, ?, ?, ?, 0, NULL, ?)
          `);

          const created: ReturnType<typeof toApiGuest>[] = [];
          const now = Date.now();
          database.exec('BEGIN');
          try {
            itemsRaw.forEach((item, index) => {
              const record = item as Record<string, unknown>;
              const pg = String(record.pg ?? '').trim();
              const nome = String(record.nome_completo ?? '').trim();
              const funcao = String(record.funcao ?? '').trim();
              const destino = normalizeDestino(record.destino);
              if (!pg || !nome) return;
              const id = crypto.randomUUID();
              const createdAt = new Date(now + index).toISOString();
              insertStmt.run(id, pg, nome, funcao, destino, createdAt);
              created.push({
                id,
                pg,
                nome_completo: nome,
                funcao,
                destino,
                confirmado: false,
                confirmado_em: null,
                created_at: createdAt,
              });
            });
            database.exec('COMMIT');
          } catch (err) {
            database.exec('ROLLBACK');
            throw err;
          }

          if (created.length === 0) {
            return sendJson(res, 400, { error: 'Informe P/G e Nome completo.' });
          }

          broadcastChange();
          return sendJson(res, 201, Array.isArray(body.items) ? created : created[0]);
        }

        if (pathname.startsWith('/api/convidados/') && req.method === 'PATCH') {
          const id = decodeURIComponent(pathname.slice('/api/convidados/'.length));
          const existing = database
            .prepare('SELECT * FROM convidados WHERE id = ?')
            .get(id) as unknown as GuestRow | undefined;

          if (!existing) {
            return sendJson(res, 404, { error: 'Convidado não encontrado.' });
          }

          const body = await readJsonBody(req);
          const pg = body.pg !== undefined ? String(body.pg).trim() : existing.pg;
          const nome_completo =
            body.nome_completo !== undefined
              ? String(body.nome_completo).trim()
              : existing.nome_completo;
          const funcao =
            body.funcao !== undefined ? String(body.funcao).trim() : existing.funcao;
          const destino =
            body.destino !== undefined
              ? normalizeDestino(body.destino)
              : normalizeDestino(existing.destino);

          let confirmado = existing.confirmado;
          let confirmado_em = existing.confirmado_em;
          if (typeof body.confirmado === 'boolean') {
            confirmado = body.confirmado ? 1 : 0;
            confirmado_em = body.confirmado ? new Date().toISOString() : null;
          }

          database
            .prepare(
              'UPDATE convidados SET pg = ?, nome_completo = ?, funcao = ?, destino = ?, confirmado = ?, confirmado_em = ? WHERE id = ?'
            )
            .run(pg, nome_completo, funcao, destino, confirmado, confirmado_em, id);

          const updated = database
            .prepare('SELECT * FROM convidados WHERE id = ?')
            .get(id) as unknown as GuestRow;
          broadcastChange();
          return sendJson(res, 200, toApiGuest(updated));
        }

        if (pathname.startsWith('/api/convidados/') && req.method === 'DELETE') {
          const id = decodeURIComponent(pathname.slice('/api/convidados/'.length));
          database.prepare('DELETE FROM convidados WHERE id = ?').run(id);
          broadcastChange();
          return sendJson(res, 200, { deleted: true });
        }

        if (pathname === '/api/convidados' && req.method === 'DELETE') {
          database.prepare('DELETE FROM convidados').run();
          broadcastChange();
          return sendJson(res, 200, { cleared: true });
        }

        return sendJson(res, 404, { error: 'Endpoint não encontrado.' });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Erro interno';
        return sendJson(res, 500, { error: message });
      }
    });
  };

  return {
    name: 'eb-presenca-local-api',
    configureServer(server) {
      attachMiddleware(server);
    },
    configurePreviewServer(server) {
      attachMiddleware(server as unknown as ViteDevServer);
    },
  };
}
