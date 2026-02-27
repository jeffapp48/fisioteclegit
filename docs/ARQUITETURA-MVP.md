# Arquitetura — MVP (FISIOTECLE)

Este documento traduz o PRD em decisões arquiteturais mínimas para iniciar a construção do MVP.

## 1. Princípios

- Multi-clínica (multi-tenant) com segregação forte de dados.
- RBAC (controle de acesso por papéis) desde o MVP.
- Auditoria para ações sensíveis (clínico e financeiro).
- Processamento assíncrono para tarefas pesadas (mensageria/filas).
- Evolução incremental: Fase 1 entrega valor sem dependência obrigatória de IA/WhatsApp.

## 2. Escopo arquitetural do MVP

### 2.1 Domínios do MVP

- Identidade e acesso (auth, usuários, papéis).
- Clínica (tenant) e configurações.
- Pacientes (CRM).
- Agenda (atendimentos e recursos como salas).
- Avaliação/anamnese (formularização + anexos como repositório).
- Financeiro básico (contas a receber manual).

### 2.2 Fora do escopo do MVP (implementação)

- IA (transcrição, análise de imagem, relatórios por agentes) entra a partir da Fase 2.
- WhatsApp automatizado entra a partir da Fase 2.
- Integração bancária e deduplicação/categorização entra a partir da Fase 3.
- Acesso físico e estoque entram a partir da Fase 3/4.

## 3. Visão de alto nível

### 3.1 Componentes

- Aplicação Web (frontend)
- API (backend)
- Banco de dados relacional
- Armazenamento de arquivos (documentos/imagens)
- Fila/Jobs assíncronos (para evoluções)
- Observabilidade (logs, métricas e rastreio)

### 3.2 Integrações (futuro)

- WhatsApp (envio/recebimento, confirmação e chatbot)
- Serviços de IA (transcrição, sumarização, extração, visão)
- Bancos (API e/ou importação de extratos)

## 4. Multi-tenant e segregação

### 4.1 Modelo

Recomendado no MVP: **um banco compartilhado com `tenant_id` em todas as tabelas**.

Regras:

- Toda entidade de negócio deve carregar `tenant_id`.
- Toda consulta deve ser filtrada por `tenant_id`.
- IDs externos (ex.: URL) nunca podem permitir inferência de dados entre clínicas.

### 4.2 Opção futura

- Separação por schema/banco por clínica pode ser avaliada para clientes enterprise.

## 5. Autorização (RBAC)

### 5.1 Papéis sugeridos

- Admin/Proprietário
- Gestor
- Recepção
- Profissional

### 5.2 Regras mínimas

- Profissional acessa agenda própria e registros clínicos associados aos seus atendimentos.
- Recepção acessa agenda geral e cadastros de paciente.
- Admin/Gestor acessam tudo, incluindo relatórios e configurações.

### 5.3 Modelagem recomendada

- `roles` e `permissions` (ou enum inicial com migração posterior).
- `user_roles` por `tenant_id`.

## 6. Modelo de dados (conceitual)

### 6.1 Entidades

- `tenants` (clínicas)
- `users`
- `roles`, `permissions`, `user_roles`
- `professionals`
- `patients`
- `rooms`
- `services` (procedimentos)
- `appointments` (atendimentos/agendamentos)
- `clinical_forms` (templates) e `clinical_form_fields` (campos)
- `clinical_form_responses` (respostas por atendimento/paciente)
- `attachments` (arquivos anexados)
- `receivables` (contas a receber, MVP)
- `audit_events` (auditoria)

### 6.2 Campos transversais

- `tenant_id` (obrigatório)
- `created_at`, `updated_at`
- `created_by` (quando aplicável)

### 6.3 Auditoria

Registrar eventos para:

- Criação/alteração de avaliação e evolução
- Alterações de atendimento (status, horário)
- Alterações financeiras (recebíveis)

Mínimo por evento:

- `tenant_id`, `actor_user_id`, `action`, `entity_type`, `entity_id`, `timestamp`, `metadata`

## 7. Arquivos e anexos (MVP)

### 7.1 Requisitos

- Upload seguro (autorizado por `tenant_id`).
- Anexos vinculados a paciente e/ou atendimento.
- Validação de tipo e tamanho.

### 7.2 Armazenamento

- Recomendado: armazenamento de objetos (compatível S3).
- Banco guarda apenas metadados e referências.

## 8. Agenda e consistência

### 8.1 Regras mínimas

- Evitar conflito por profissional.
- Evitar conflito por sala (se sala for exigida).
- Status de atendimento: `agendado`, `confirmado`, `realizado`, `faltou`, `cancelado`.

### 8.2 Estratégia

- Validação na API.
- Índices no banco para consultas por período (por profissional e por clínica).

## 9. Processamento assíncrono (preparação)

Mesmo que o MVP não implemente IA/WhatsApp, a arquitetura deve prever:

- Fila de jobs.
- Workers separados do servidor web.
- Retries, dead-letter (quando aplicável) e idempotência.

Casos típicos:

- Envio de mensagens.
- Processamento de áudio.
- Geração de relatórios.
- Processamento de extratos.

## 10. Segurança e LGPD

- TLS em todas as conexões.
- Hash de senha com algoritmo forte (se auth for interno).
- Princípio do menor privilégio.
- Logs sem dados sensíveis (CPF, conteúdo clínico, etc.).
- Trilhas de auditoria e registro de acessos.
- Estratégia para exportação e remoção/anonimização sob política.

## 11. Observabilidade

- Logs estruturados.
- Métricas (latência, erros, jobs, fila).
- Rastreio de requisições (quando possível).

## 12. Ambientes e deploy

- `dev`: desenvolvimento local
- `staging`: homologação
- `prod`: produção

Checklist mínimo antes de produção:

- Backup automatizado e restore testado
- Monitoramento e alertas
- Política de retenção de logs

