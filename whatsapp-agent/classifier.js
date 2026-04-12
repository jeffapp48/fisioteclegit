'use strict';

const Anthropic = require('@anthropic-ai/sdk');
const config = require('./config');

const client = new Anthropic({ apiKey: config.anthropic.apiKey });

/**
 * Serviços oferecidos pela clínica.
 */
const SERVICES = [
  'Fisioterapia Ortopédica',
  'Pilates',
  'Acupuntura',
  'Quiropraxia',
  'Osteopatia',
  'Exercícios Funcionais',
];

/**
 * Fases do funil de vendas.
 */
const FUNNEL_STAGES = {
  CONSCIENCIA:    'Consciência',        // Ouviu falar, primeiro contato genérico
  INTERESSE:      'Interesse',          // Pergunta sobre serviços/tratamentos
  CONSIDERACAO:   'Consideração',       // Compara preços, pede mais detalhes
  INTENCAO:       'Intenção',           // Quer agendar, pergunta horários
  DECISAO:        'Decisão',            // Agendou ou está prestes a agendar
  CLIENTE:        'Cliente Ativo',      // Já é paciente da clínica
};

/**
 * Classificações de lead.
 */
const CLASSIFICATIONS = {
  QUENTE:  '🟢 Quente',    // Alta intenção de compra — agendar imediatamente
  MORNO:   '🟠 Morno',     // Interesse real mas sem urgência
  CURIOSO: '🔵 Curioso',   // Apenas explorando, sem intenção clara
  CLIENTE: '⚪ Cliente',   // Já é paciente — não é lead
  IGNORAR: '⛔ Ignorar',   // Spam, grupos, broadcast, etc.
};

/**
 * Analisa uma conversa e retorna a classificação do lead.
 * Retorna null se a mensagem não for de um lead de interesse.
 *
 * @param {object} params
 * @param {string} params.contactName   Nome do contato
 * @param {string} params.phoneNumber   Número de telefone
 * @param {string[]} params.messages    Array de mensagens da conversa (mais recentes primeiro)
 * @returns {Promise<object|null>}
 */
async function classifyLead({ contactName, phoneNumber, messages }) {
  const conversation = messages
    .slice(0, 20) // últimas 20 mensagens para não exceder contexto
    .map((m, i) => `[${i + 1}] ${m}`)
    .join('\n');

  const prompt = `Você é um especialista em CRM para clínicas de fisioterapia e saúde.

Analise a conversa de WhatsApp abaixo e classifique o contato.

# Contato
- Nome: ${contactName || 'Desconhecido'}
- Número: ${phoneNumber}

# Conversa (mensagens recentes)
${conversation}

# Serviços da Clínica
${SERVICES.join(', ')}

# Sua Tarefa
Retorne um JSON com exatamente estes campos:

{
  "isLead": true/false,          // É um potencial cliente buscando serviço?
  "serviceOfInterest": string,   // Serviço de interesse (um dos da lista, ou "Geral" ou "Não identificado")
  "classification": string,      // "🟢 Quente" | "🟠 Morno" | "🔵 Curioso" | "⚪ Cliente" | "⛔ Ignorar"
  "funnelStage": string,         // "Consciência" | "Interesse" | "Consideração" | "Intenção" | "Decisão" | "Cliente Ativo"
  "reasoning": string            // Justificativa curta (max 100 chars)
}

# Critérios de Classificação

**🟢 Quente**: Pediu agendamento, perguntou horários/valores com intenção clara, disse que quer começar logo.
**🟠 Morno**: Fez perguntas sobre tratamento/serviços mas sem urgência ou sem pedir para agendar ainda.
**🔵 Curioso**: Apenas pediu informações gerais, não demonstrou intenção clara de contratar.
**⚪ Cliente**: Já é paciente, mensagem sobre consulta existente, reagendamento.
**⛔ Ignorar**: Spam, mensagem de grupo/broadcast, conteúdo irrelevante, fornecedores.

**isLead = false** apenas para: clientes ativos, spam, mensagens irrelevantes.

Responda SOMENTE com o JSON válido, sem markdown, sem explicações extras.`;

  const response = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 512,
    messages: [{ role: 'user', content: prompt }],
  });

  const raw = response.content[0].text.trim();

  let result;
  try {
    result = JSON.parse(raw);
  } catch {
    console.error('[Classifier] Resposta inválida do Claude:', raw);
    return null;
  }

  if (!result.isLead) return null;

  return {
    serviceOfInterest: result.serviceOfInterest || 'Não identificado',
    classification: result.classification || CLASSIFICATIONS.CURIOSO,
    funnelStage: result.funnelStage || FUNNEL_STAGES.INTERESSE,
    reasoning: result.reasoning || '',
  };
}

module.exports = { classifyLead, SERVICES, FUNNEL_STAGES, CLASSIFICATIONS };
