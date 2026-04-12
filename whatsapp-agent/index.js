'use strict';

/**
 * ============================================================
 *  AGENTE SUPERVISOR DE WHATSAPP — CLÍNICA FISIOTECLE
 * ============================================================
 *  Monitora o WhatsApp da clínica, classifica leads com IA,
 *  atualiza Google Sheets 2x/dia e notifica o admin.
 * ============================================================
 */

// Garante que as variáveis de ambiente estão carregadas antes de tudo
require('dotenv').config();

const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');

const config = require('./config');
const { classifyLead } = require('./classifier');
const { upsertLead } = require('./storage');
const { startScheduler } = require('./scheduler');
const { registerWhatsAppClient, sendHotLeadAlert } = require('./notifier');

// ─── Fila de processamento (evita chamadas simultâneas à API) ────────────────

const _processQueue = new Map(); // phoneNumber -> Promise

async function _enqueueProcessing(phoneNumber, task) {
  const previous = _processQueue.get(phoneNumber) || Promise.resolve();
  const current = previous.then(task).catch(() => {});
  _processQueue.set(phoneNumber, current);
  return current;
}

// ─── Processamento de mensagens ──────────────────────────────────────────────

/**
 * Processa uma mensagem recebida, classifica o contato e armazena o lead.
 * @param {import('whatsapp-web.js').Message} message
 * @param {import('whatsapp-web.js').Client} client
 */
async function processMessage(message, client) {
  // Ignora mensagens de grupos, broadcasts e mensagens próprias
  if (message.from.endsWith('@g.us')) return;
  if (message.broadcast) return;
  if (message.fromMe) return;

  const phoneNumber = message.from.replace('@c.us', '');

  // Ignora o número do próprio admin (evita loop de notificação)
  if (phoneNumber === config.whatsapp.adminNumber.replace(/\D/g, '')) return;

  await _enqueueProcessing(phoneNumber, async () => {
    try {
      const contact = await message.getContact();
      const contactName = contact.pushname || contact.name || 'Desconhecido';

      // Recupera histórico da conversa (últimas 20 mensagens)
      const chat = await message.getChat();
      const history = await chat.fetchMessages({ limit: 20 });
      const messages = history
        .filter((m) => !m.fromMe)
        .map((m) => m.body)
        .filter(Boolean)
        .reverse(); // mais antigas primeiro

      if (messages.length === 0) return;

      console.log(`[Agent] Analisando conversa de ${contactName} (${phoneNumber})...`);

      const result = await classifyLead({ contactName, phoneNumber, messages });

      if (!result) {
        console.log(`[Agent] ${contactName} — não é lead de interesse, ignorado.`);
        return;
      }

      const lead = {
        phoneNumber,
        contactName,
        serviceOfInterest: result.serviceOfInterest,
        classification: result.classification,
        funnelStage: result.funnelStage,
      };

      const changed = upsertLead(lead);

      if (changed) {
        console.log(
          `[Agent] Lead ${result.classification} salvo: ` +
          `${contactName} | ${result.serviceOfInterest} | ${result.funnelStage}`
        );

        // Alerta imediato para leads quentes
        if (result.classification.includes('Quente')) {
          await sendHotLeadAlert(lead);
        }
      }
    } catch (err) {
      console.error(`[Agent] Erro ao processar mensagem de ${phoneNumber}:`, err.message);
    }
  });
}

// ─── Inicialização do cliente WhatsApp ───────────────────────────────────────

function createWhatsAppClient() {
  const client = new Client({
    authStrategy: new LocalAuth({ dataPath: './.wwebjs_auth' }),
    puppeteer: {
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--single-process',
        '--disable-gpu',
      ],
    },
  });

  // QR Code para autenticação inicial
  client.on('qr', (qr) => {
    console.log('\n[WhatsApp] Escaneie o QR Code abaixo com o WhatsApp da CLÍNICA:\n');
    qrcode.generate(qr, { small: true });
    console.log('\nAguardando autenticação...\n');
  });

  // Autenticação salva (sessão reutilizada)
  client.on('authenticated', () => {
    console.log('[WhatsApp] Autenticado com sucesso! Sessão salva.');
  });

  // Pronto para receber mensagens
  client.on('ready', () => {
    console.log('\n[WhatsApp] Cliente pronto e monitorando mensagens.');
    console.log(`[WhatsApp] Clínica: ${config.clinic.name}`);
    console.log(`[WhatsApp] Admin: ${config.whatsapp.adminNumber}\n`);

    // Registra o cliente para notificações
    registerWhatsAppClient(client);

    // Inicia os agendamentos de sincronização
    startScheduler();
  });

  // Mensagens recebidas
  client.on('message', (message) => {
    processMessage(message, client).catch((err) =>
      console.error('[WhatsApp] Erro inesperado:', err.message)
    );
  });

  // Desconexão
  client.on('disconnected', (reason) => {
    console.warn('[WhatsApp] Desconectado:', reason);
    console.log('[WhatsApp] Tentando reconectar em 30 segundos...');
    setTimeout(() => client.initialize(), 30_000);
  });

  // Erros de autenticação
  client.on('auth_failure', (msg) => {
    console.error('[WhatsApp] Falha de autenticação:', msg);
    console.error('Delete a pasta .wwebjs_auth e reinicie o agente para gerar novo QR Code.');
    process.exit(1);
  });

  return client;
}

// ─── Tratamento de sinais do processo ───────────────────────────────────────

function handleShutdown(client) {
  const shutdown = async () => {
    console.log('\n[Agent] Encerrando agente...');
    try {
      await client.destroy();
    } catch {}
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

// ─── Ponto de entrada ────────────────────────────────────────────────────────

async function main() {
  console.log('══════════════════════════════════════════════');
  console.log('  AGENTE WHATSAPP — CLÍNICA FISIOTECLE');
  console.log('══════════════════════════════════════════════');
  console.log(`  Timezone: ${config.clinic.timezone}`);
  console.log(`  Sync: ${config.scheduler.hour1}:00 e ${config.scheduler.hour2}:00`);
  console.log('══════════════════════════════════════════════\n');

  const client = createWhatsAppClient();
  handleShutdown(client);

  console.log('[Agent] Inicializando cliente WhatsApp...');
  await client.initialize();
}

main().catch((err) => {
  console.error('[Agent] Erro fatal na inicialização:', err.message);
  process.exit(1);
});
