'use strict';

const config = require('./config');
const { getStats } = require('./storage');

let _whatsappClient = null;

/**
 * Registra o cliente WhatsApp para uso nas notificações.
 * Deve ser chamado após o cliente estar pronto (evento 'ready').
 * @param {import('whatsapp-web.js').Client} client
 */
function registerWhatsAppClient(client) {
  _whatsappClient = client;
}

/**
 * Formata o número de WhatsApp do admin para o formato exigido pelo whatsapp-web.js.
 * Adiciona @c.us se necessário.
 * @param {string} number - Número sem formatação (ex: 5511999998888)
 * @returns {string} - ex: 5511999998888@c.us
 */
function _formatNumber(number) {
  const clean = String(number).replace(/\D/g, '');
  return clean.endsWith('@c.us') ? clean : `${clean}@c.us`;
}

/**
 * Envia uma notificação de texto para o número admin via WhatsApp.
 * @param {string} message
 */
async function sendAdminNotification(message) {
  if (!_whatsappClient) {
    console.error('[Notifier] Cliente WhatsApp não registrado. Notificação não enviada.');
    return;
  }

  const adminId = _formatNumber(config.whatsapp.adminNumber);

  try {
    await _whatsappClient.sendMessage(adminId, message);
    console.log(`[Notifier] Notificação enviada para ${config.whatsapp.adminNumber}`);
  } catch (err) {
    console.error('[Notifier] Erro ao enviar notificação:', err.message);
  }
}

/**
 * Monta e envia o relatório de sincronização para o admin.
 * @param {object} syncResult
 * @param {number} syncResult.inserted
 * @param {number} syncResult.updated
 * @param {number} syncResult.total
 */
async function sendSyncReport(syncResult) {
  const now = new Date().toLocaleString('pt-BR', {
    timeZone: config.clinic.timezone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const stats = getStats();

  const lines = [
    `📊 *${config.clinic.name} — Relatório de Leads*`,
    `🕐 ${now}`,
    ``,
    `*Sincronização com Google Sheets:*`,
    `  ✅ Novos: ${syncResult.inserted}`,
    `  🔄 Atualizados: ${syncResult.updated}`,
    ``,
    `*Status do CRM:*`,
    `  🟢 Quentes: ${stats.quente}`,
    `  🟠 Mornos: ${stats.morno}`,
    `  🔵 Curiosos: ${stats.curioso}`,
    `  📦 Total de leads: ${stats.total}`,
    ``,
    `_Planilha atualizada com sucesso._`,
  ];

  await sendAdminNotification(lines.join('\n'));
}

/**
 * Envia alerta de novo lead quente (🟢) imediatamente ao ser detectado.
 * @param {object} lead
 */
async function sendHotLeadAlert(lead) {
  const lines = [
    `🚨 *LEAD QUENTE DETECTADO!*`,
    ``,
    `👤 Nome: ${lead.contactName || 'Desconhecido'}`,
    `📱 WhatsApp: ${lead.phoneNumber}`,
    `💼 Serviço: ${lead.serviceOfInterest}`,
    `📍 Fase: ${lead.funnelStage}`,
    ``,
    `⚡ Entre em contato agora para converter!`,
  ];

  await sendAdminNotification(lines.join('\n'));
}

module.exports = { registerWhatsAppClient, sendAdminNotification, sendSyncReport, sendHotLeadAlert };
