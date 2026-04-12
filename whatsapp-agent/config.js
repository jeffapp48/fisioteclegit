'use strict';

require('dotenv').config();

/**
 * Carrega e valida todas as configurações do ambiente.
 * Lance um erro descritivo se variável obrigatória estiver faltando.
 */
function requireEnv(key) {
  const value = process.env[key];
  if (!value) {
    throw new Error(
      `[Config] Variável de ambiente obrigatória não definida: ${key}\n` +
      `Copie o arquivo .env.example para .env e preencha os valores.`
    );
  }
  return value;
}

const config = {
  anthropic: {
    apiKey: requireEnv('ANTHROPIC_API_KEY'),
  },

  googleSheets: {
    spreadsheetId: requireEnv('GOOGLE_SHEETS_ID'),
    sheetName: process.env.GOOGLE_SHEET_NAME || 'Leads CRM',
    serviceAccountEmail: requireEnv('GOOGLE_SERVICE_ACCOUNT_EMAIL'),
    // A chave privada vem com \n literal do .env — convertemos para quebras reais
    privateKey: requireEnv('GOOGLE_PRIVATE_KEY').replace(/\\n/g, '\n'),
  },

  whatsapp: {
    adminNumber: requireEnv('ADMIN_WHATSAPP_NUMBER'),
  },

  clinic: {
    name: process.env.CLINIC_NAME || 'FisioTecle',
    timezone: process.env.TIMEZONE || 'America/Sao_Paulo',
  },

  scheduler: {
    hour1: parseInt(process.env.UPDATE_HOUR_1 || '13', 10),
    hour2: parseInt(process.env.UPDATE_HOUR_2 || '21', 10),
  },
};

module.exports = config;
