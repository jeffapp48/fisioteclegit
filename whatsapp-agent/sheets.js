'use strict';

const { google } = require('googleapis');
const config = require('./config');
const { getPendingLeads, markSynced, getAllLeads } = require('./storage');

// Colunas da planilha (ordem exata)
const COLUMNS = [
  'Data',            // A
  'Horário',         // B
  'Nome',            // C
  'WhatsApp',        // D
  'Serviço',         // E
  'Classificação',   // F
  'Fase do Funil',   // G
  'Última Atualização', // H
];

const SHEET_HEADER = COLUMNS;

/**
 * Cria e retorna um cliente autenticado da API Google Sheets.
 */
function _getAuth() {
  const auth = new google.auth.GoogleAuth({
    credentials: {
      client_email: config.googleSheets.serviceAccountEmail,
      private_key: config.googleSheets.privateKey,
    },
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
  return auth;
}

/**
 * Garante que o cabeçalho da planilha existe.
 * Se a aba não tiver cabeçalho, insere na linha 1.
 */
async function _ensureHeader(sheets, spreadsheetId, sheetName) {
  const range = `${sheetName}!A1:H1`;
  const res = await sheets.spreadsheets.values.get({ spreadsheetId, range });
  const rows = res.data.values || [];

  if (rows.length === 0 || rows[0][0] !== 'Data') {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [SHEET_HEADER] },
    });
    console.log('[Sheets] Cabeçalho criado na planilha.');
  }
}

/**
 * Lê todos os números de WhatsApp já presentes na planilha.
 * Retorna um Map<phoneNumber, rowIndex> (índice base 1 na planilha, considerando header).
 */
async function _getExistingRows(sheets, spreadsheetId, sheetName) {
  const range = `${sheetName}!A:H`;
  const res = await sheets.spreadsheets.values.get({ spreadsheetId, range });
  const rows = res.data.values || [];

  const map = new Map(); // phone -> rowIndex (1-based)
  for (let i = 1; i < rows.length; i++) { // pula header na linha 0
    const phone = rows[i][3]; // coluna D = WhatsApp
    if (phone) map.set(String(phone).trim(), i + 1); // +1 porque linha 1 é o header na planilha
  }
  return map;
}

/**
 * Formata um lead para uma linha da planilha.
 */
function _formatRow(lead) {
  const date = new Date(lead.firstSeenAt);
  const updated = new Date(lead.lastUpdatedAt);

  const dataBR = date.toLocaleDateString('pt-BR', { timeZone: config.clinic.timezone });
  const horaBR = date.toLocaleTimeString('pt-BR', {
    timeZone: config.clinic.timezone,
    hour: '2-digit',
    minute: '2-digit',
  });
  const updatedBR = updated.toLocaleString('pt-BR', {
    timeZone: config.clinic.timezone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return [
    dataBR,
    horaBR,
    lead.contactName || 'Desconhecido',
    lead.phoneNumber,
    lead.serviceOfInterest || 'Não identificado',
    lead.classification,
    lead.funnelStage,
    updatedBR,
  ];
}

/**
 * Sincroniza os leads pendentes com o Google Sheets.
 * - Insere novos leads como novas linhas.
 * - Atualiza linhas existentes quando o lead mudou de estágio.
 * - Nunca duplica registros (usa número de WhatsApp como chave).
 *
 * @returns {Promise<{ inserted: number, updated: number, total: number }>}
 */
async function syncLeadsToSheets() {
  const pending = getPendingLeads();

  if (pending.length === 0) {
    console.log('[Sheets] Nenhum lead pendente para sincronizar.');
    return { inserted: 0, updated: 0, total: getAllLeads().length };
  }

  const auth = _getAuth();
  const sheets = google.sheets({ version: 'v4', auth });
  const { spreadsheetId, sheetName } = config.googleSheets;

  await _ensureHeader(sheets, spreadsheetId, sheetName);
  const existingRows = await _getExistingRows(sheets, spreadsheetId, sheetName);

  const toInsert = [];
  const toUpdate = []; // { rowIndex, values }

  for (const lead of pending) {
    const row = _formatRow(lead);
    const existingRowIndex = existingRows.get(String(lead.phoneNumber).trim());

    if (existingRowIndex) {
      toUpdate.push({ rowIndex: existingRowIndex, values: row });
    } else {
      toInsert.push(row);
    }
  }

  // Atualiza linhas existentes
  for (const { rowIndex, values } of toUpdate) {
    const range = `${sheetName}!A${rowIndex}:H${rowIndex}`;
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [values] },
    });
  }

  // Insere novos leads no final
  if (toInsert.length > 0) {
    const range = `${sheetName}!A:H`;
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range,
      valueInputOption: 'USER_ENTERED',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values: toInsert },
    });
  }

  // Marca como sincronizados
  markSynced(pending.map((l) => l.phoneNumber));

  const result = {
    inserted: toInsert.length,
    updated: toUpdate.length,
    total: getAllLeads().length,
  };

  console.log(
    `[Sheets] Sincronização concluída — ` +
    `${result.inserted} inseridos, ${result.updated} atualizados, ` +
    `${result.total} total de leads.`
  );

  return result;
}

module.exports = { syncLeadsToSheets };
