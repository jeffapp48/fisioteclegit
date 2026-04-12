# Agente Supervisor de WhatsApp — Clínica FisioTecle

Agente Node.js que monitora o WhatsApp da clínica, classifica automaticamente os leads com IA (Claude) e atualiza um relatório CRM no Google Sheets duas vezes ao dia.

---

## Funcionalidades

| Funcionalidade | Detalhe |
|---|---|
| Monitoramento de WhatsApp | Lê todas as conversas recebidas (via WhatsApp Web) |
| Classificação por IA | Claude Haiku classifica cada contato automaticamente |
| Leads: 🟢 Quente / 🟠 Morno / 🔵 Curioso | Com base na intenção de compra |
| Funil de vendas | Consciência → Interesse → Consideração → Intenção → Decisão |
| Google Sheets (CRM) | Atualiza planilha às **13:00** e **21:00** |
| Sem duplicatas | Usa número de WhatsApp como chave única |
| Alerta imediato | Lead 🟢 Quente gera notificação instantânea para o admin |
| Relatório diário | Resumo enviado para o WhatsApp do admin após cada sincronização |

---

## Pré-requisitos

- **Node.js** 18 ou superior
- **Conta Google** com acesso ao Google Sheets
- **Chave de API Anthropic** (gratuita em [console.anthropic.com](https://console.anthropic.com))
- **Google Chrome** instalado (usado pelo Puppeteer para WhatsApp Web)

---

## Instalação

### 1. Instalar dependências

```bash
cd whatsapp-agent
npm install
```

### 2. Configurar variáveis de ambiente

```bash
cp .env.example .env
# Edite o arquivo .env com seus dados reais
```

### 3. Configurar Google Sheets

#### 3.1 Criar um projeto no Google Cloud
1. Acesse [console.cloud.google.com](https://console.cloud.google.com)
2. Crie um novo projeto (ex: `fisiotecle-crm`)
3. Vá em **APIs e Serviços → Biblioteca**
4. Ative a **Google Sheets API**

#### 3.2 Criar Service Account
1. Vá em **IAM e Admin → Contas de Serviço**
2. Clique em **Criar conta de serviço**
3. Nome: `whatsapp-agent` → Criar
4. Em **Chaves**, clique **Adicionar chave → JSON**
5. Salve o arquivo JSON baixado

#### 3.3 Extrair credenciais do JSON
Do arquivo baixado, copie para o `.env`:
- `client_email` → `GOOGLE_SERVICE_ACCOUNT_EMAIL`
- `private_key` → `GOOGLE_PRIVATE_KEY`

#### 3.4 Criar e compartilhar a planilha
1. Crie uma nova planilha no Google Sheets
2. Copie o ID da URL: `docs.google.com/spreadsheets/d/**SEU_ID**/edit`
3. Cole em `GOOGLE_SHEETS_ID` no `.env`
4. Compartilhe a planilha com o email do Service Account (com permissão de **Editor**)

---

### 4. Configurar número do admin no `.env`

```env
ADMIN_WHATSAPP_NUMBER=5511999998888
```

> Use apenas números: código do país (55) + DDD + número. **Este deve ser um número DIFERENTE do WhatsApp da clínica.**

---

## Uso

### Iniciar o agente

```bash
npm start
```

Na primeira execução, um **QR Code** aparecerá no terminal.

> Escaneie o QR Code com o **WhatsApp da CLÍNICA** (não o seu pessoal).

Após escanear, a sessão é salva em `.wwebjs_auth/` e o agente reconecta automaticamente nas próximas execuções.

### Modo desenvolvimento (com auto-reload)

```bash
npm run dev
```

---

## Estrutura da Planilha CRM

| Coluna | Conteúdo |
|---|---|
| A - Data | Data do primeiro contato |
| B - Horário | Hora do primeiro contato |
| C - Nome | Nome do contato no WhatsApp |
| D - WhatsApp | Número de telefone |
| E - Serviço | Serviço de interesse identificado |
| F - Classificação | 🟢 Quente / 🟠 Morno / 🔵 Curioso |
| G - Fase do Funil | Etapa no funil de vendas |
| H - Última Atualização | Data/hora da última atualização |

---

## Serviços Identificados pela IA

- Fisioterapia Ortopédica
- Pilates
- Acupuntura
- Quiropraxia
- Osteopatia
- Exercícios Funcionais

---

## Lógica de Classificação

| Classificação | Critério |
|---|---|
| 🟢 **Quente** | Pediu agendamento, perguntou horários/valores com intenção clara |
| 🟠 **Morno** | Perguntas sobre tratamentos, sem urgência ou sem pedir agendamento |
| 🔵 **Curioso** | Informações gerais, sem intenção clara de contratar |
| ⚪ **Cliente** | Já é paciente (não entra no CRM como lead) |
| ⛔ **Ignorar** | Spam, grupos, fornecedores |

---

## Funil de Vendas

```
Consciência → Interesse → Consideração → Intenção → Decisão
```

---

## Executar como serviço (produção)

Para manter o agente rodando continuamente, use **PM2**:

```bash
npm install -g pm2
pm2 start index.js --name "whatsapp-agent"
pm2 save
pm2 startup
```

---

## Custos

| Componente | Custo |
|---|---|
| whatsapp-web.js | Gratuito (open source) |
| Google Sheets API | Gratuito |
| Claude Haiku (Anthropic) | Gratuito com créditos iniciais; ~$0,00025 por mensagem processada |
| Servidor/VPS | Opcional — pode rodar localmente |

---

## Arquivos Gerados Localmente (não versionados)

| Arquivo | Descrição |
|---|---|
| `.wwebjs_auth/` | Sessão salva do WhatsApp Web |
| `.leads-cache.json` | Cache local dos leads (evita duplicatas) |
| `.env` | Suas credenciais privadas |

---

## Problemas Comuns

**QR Code não aparece**
- Verifique se o Chrome/Chromium está instalado: `google-chrome --version`

**Erro de autenticação Google Sheets**
- Confirme que compartilhou a planilha com o email do Service Account
- Verifique se a Google Sheets API está ativada no projeto

**Sessão WhatsApp expirou**
- Delete a pasta `.wwebjs_auth/` e reinicie para gerar novo QR Code

**Leads não sincronizando**
- Verifique os horários: `UPDATE_HOUR_1` e `UPDATE_HOUR_2` no `.env`
- Use `runNow()` no código para sincronização imediata em debug
