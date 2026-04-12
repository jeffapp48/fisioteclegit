'use strict';

const fs = require('fs');
const path = require('path');

const STORAGE_FILE = path.join(__dirname, '.leads-cache.json');

/**
 * Armazenamento local de leads para evitar duplicatas.
 * Persiste em .leads-cache.json (ignorado pelo git via .gitignore).
 *
 * Estrutura do registro:
 * {
 *   phoneNumber: string,       // chave única
 *   contactName: string,
 *   firstSeenAt: ISO string,   // primeira detecção
 *   lastUpdatedAt: ISO string, // última atualização
 *   serviceOfInterest: string,
 *   classification: string,
 *   funnelStage: string,
 *   syncedToSheets: boolean,   // já foi enviado ao Google Sheets?
 *   pendingUpdate: boolean,    // classificação mudou, precisa atualizar planilha?
 * }
 */

function _load() {
  if (!fs.existsSync(STORAGE_FILE)) return {};
  try {
    return JSON.parse(fs.readFileSync(STORAGE_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function _save(data) {
  fs.writeFileSync(STORAGE_FILE, JSON.stringify(data, null, 2), 'utf8');
}

/**
 * Upsert de um lead. Se o número já existir, atualiza apenas se
 * classificação ou serviço mudaram (marca pendingUpdate = true).
 * Retorna true se foi inserido/atualizado, false se não houve mudança.
 *
 * @param {object} lead
 * @param {string} lead.phoneNumber
 * @param {string} lead.contactName
 * @param {string} lead.serviceOfInterest
 * @param {string} lead.classification
 * @param {string} lead.funnelStage
 * @returns {boolean}
 */
function upsertLead(lead) {
  const data = _load();
  const now = new Date().toISOString();
  const existing = data[lead.phoneNumber];

  if (!existing) {
    // Novo lead
    data[lead.phoneNumber] = {
      phoneNumber: lead.phoneNumber,
      contactName: lead.contactName || 'Desconhecido',
      firstSeenAt: now,
      lastUpdatedAt: now,
      serviceOfInterest: lead.serviceOfInterest,
      classification: lead.classification,
      funnelStage: lead.funnelStage,
      syncedToSheets: false,
      pendingUpdate: true,
    };
    _save(data);
    return true;
  }

  // Verifica se algo relevante mudou
  const changed =
    existing.classification !== lead.classification ||
    existing.funnelStage !== lead.funnelStage ||
    existing.serviceOfInterest !== lead.serviceOfInterest;

  if (changed) {
    data[lead.phoneNumber] = {
      ...existing,
      contactName: lead.contactName || existing.contactName,
      lastUpdatedAt: now,
      serviceOfInterest: lead.serviceOfInterest,
      classification: lead.classification,
      funnelStage: lead.funnelStage,
      pendingUpdate: true,
    };
    _save(data);
    return true;
  }

  return false;
}

/**
 * Retorna todos os leads que precisam ser sincronizados com o Google Sheets.
 * @returns {object[]}
 */
function getPendingLeads() {
  const data = _load();
  return Object.values(data).filter((l) => l.pendingUpdate);
}

/**
 * Retorna todos os leads armazenados.
 * @returns {object[]}
 */
function getAllLeads() {
  const data = _load();
  return Object.values(data);
}

/**
 * Marca os leads como sincronizados (pendingUpdate = false, syncedToSheets = true).
 * @param {string[]} phoneNumbers
 */
function markSynced(phoneNumbers) {
  const data = _load();
  for (const phone of phoneNumbers) {
    if (data[phone]) {
      data[phone].syncedToSheets = true;
      data[phone].pendingUpdate = false;
    }
  }
  _save(data);
}

/**
 * Retorna estatísticas resumidas dos leads.
 * @returns {object}
 */
function getStats() {
  const leads = getAllLeads();
  const stats = { total: leads.length, quente: 0, morno: 0, curioso: 0, outros: 0 };

  for (const l of leads) {
    if (l.classification.includes('Quente')) stats.quente++;
    else if (l.classification.includes('Morno')) stats.morno++;
    else if (l.classification.includes('Curioso')) stats.curioso++;
    else stats.outros++;
  }

  return stats;
}

module.exports = { upsertLead, getPendingLeads, getAllLeads, markSynced, getStats };
