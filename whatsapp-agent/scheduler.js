'use strict';

const cron = require('node-cron');
const config = require('./config');
const { syncLeadsToSheets } = require('./sheets');
const { sendSyncReport } = require('./notifier');

let _jobs = [];

/**
 * Executa o ciclo completo de sincronização:
 * 1. Sincroniza leads pendentes no Google Sheets
 * 2. Envia relatório para o WhatsApp do admin
 */
async function runSyncCycle() {
  console.log('[Scheduler] Iniciando ciclo de sincronização...');

  try {
    const result = await syncLeadsToSheets();
    await sendSyncReport(result);
  } catch (err) {
    console.error('[Scheduler] Erro no ciclo de sincronização:', err.message);
  }
}

/**
 * Inicia os jobs cron para os horários configurados.
 * Padrão: 13:00 e 21:00 (America/Sao_Paulo).
 */
function startScheduler() {
  const { hour1, hour2 } = config.scheduler;
  const tz = config.clinic.timezone;

  // Job das 13:00
  const job1 = cron.schedule(
    `0 ${hour1} * * *`,
    async () => {
      console.log(`[Scheduler] Job ${hour1}:00 disparado.`);
      await runSyncCycle();
    },
    { timezone: tz }
  );

  // Job das 21:00
  const job2 = cron.schedule(
    `0 ${hour2} * * *`,
    async () => {
      console.log(`[Scheduler] Job ${hour2}:00 disparado.`);
      await runSyncCycle();
    },
    { timezone: tz }
  );

  _jobs = [job1, job2];

  console.log(
    `[Scheduler] Agendamentos ativos: ` +
    `${hour1}:00 e ${hour2}:00 (${tz})`
  );
}

/**
 * Para todos os jobs cron.
 */
function stopScheduler() {
  for (const job of _jobs) job.stop();
  _jobs = [];
  console.log('[Scheduler] Agendamentos encerrados.');
}

/**
 * Executa a sincronização imediatamente (uso manual/debug).
 */
async function runNow() {
  console.log('[Scheduler] Execução manual solicitada.');
  await runSyncCycle();
}

module.exports = { startScheduler, stopScheduler, runNow };
