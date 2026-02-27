# Backlog — MVP (FISIOTECLE)

Este backlog está alinhado à **Fase 1 (MVP)** descrita no PRD.

## 1. Definições

### 1.1 Papéis

- Admin/Proprietário
- Gestor
- Recepção
- Profissional

### 1.2 Critérios gerais de aceite (MVP)

- Toda operação respeita `tenant_id`.
- Permissões aplicadas na API (não apenas na UI).
- Auditoria registrada para operações sensíveis.
- Campos obrigatórios validados e erros retornados de forma consistente.

## 2. Épicos (MVP)

- E1: Fundação SaaS (tenant, auth, RBAC)
- E2: Cadastros (profissionais, serviços, salas)
- E3: CRM de pacientes
- E4: Agenda e atendimentos
- E5: Avaliação/anamnese (formularização)
- E6: Anexos (repositório)
- E7: Financeiro básico (contas a receber)
- E8: Relatórios essenciais
- E9: Auditoria e administração

## 3. Histórias do usuário (com critérios de aceite)

### E1 — Fundação SaaS

#### US-001 — Criar clínica (tenant)

Como Admin, quero registrar os dados da clínica para iniciar o uso do sistema.

Aceite:

- É possível criar uma clínica com nome e dados básicos.
- Todas as entidades criadas depois ficam vinculadas ao `tenant_id`.

#### US-002 — Autenticação

Como usuário, quero fazer login para acessar o sistema.

Aceite:

- Login com e-mail/senha.
- Logout encerra sessão.
- Recuperação de senha (pode ser stub no MVP se houver serviço externo planejado, mas fluxo deve existir).

#### US-003 — RBAC (papéis e permissões)

Como Admin, quero definir o papel de cada usuário para controlar acessos.

Aceite:

- Papéis base existem.
- Admin consegue atribuir papel a usuários.
- Endpoints protegidos validam permissões.

#### US-004 — Usuários por clínica

Como Admin, quero convidar/criar usuários na minha clínica.

Aceite:

- Admin cria usuário vinculado ao `tenant_id`.
- Usuário não enxerga dados de outra clínica.

### E2 — Cadastros

#### US-010 — Cadastro de profissionais

Como Admin/Recepção, quero cadastrar profissionais para compor a agenda.

Aceite:

- Campos: nome, CPF, registro profissional (ex.: CREFITO), contatos.
- Ativar/desativar profissional.

#### US-011 — Cadastro de serviços/procedimentos

Como Admin, quero cadastrar serviços com duração padrão e preço base.

Aceite:

- Criar/editar/inativar serviços.
- Duração e preço base aplicáveis na criação de atendimentos.

#### US-012 — Cadastro de salas

Como Admin/Recepção, quero cadastrar salas e limitar uso por horário.

Aceite:

- Criar/editar/inativar sala.
- Definir capacidade por horário (mínimo: 1 no MVP).

### E3 — CRM de pacientes

#### US-020 — Cadastro de paciente

Como Recepção, quero cadastrar pacientes com dados básicos.

Aceite:

- Campos: nome completo, data nascimento (idade calculada), CPF, CEP (endereço preenchido), contatos, forma de pagamento preferencial.
- Validação de CPF/CEP (no MVP pode ser validação de formato; integração de CEP pode entrar como melhoria).

#### US-021 — Busca e listagem de pacientes

Como Recepção, quero buscar pacientes rapidamente para agendar.

Aceite:

- Busca por nome/CPF/telefone.
- Lista paginada.

#### US-022 — Histórico do paciente

Como Profissional, quero ver histórico de atendimentos do paciente.

Aceite:

- Tela/endpoint retorna lista de atendimentos e status.
- Respeita permissões (profissional vê apenas os próprios atendimentos, salvo papel gestor/admin).

### E4 — Agenda e atendimentos

#### US-030 — Visualizar agenda (dia/semana)

Como Recepção, quero ver a agenda por dia e semana.

Aceite:

- Visualização por clínica.
- Filtro por profissional e por sala.

#### US-031 — Criar atendimento

Como Recepção, quero agendar um atendimento para um paciente.

Aceite:

- Vincula paciente, profissional, serviço, data/hora e (opcional) sala.
- Preço sugerido pelo serviço, editável.
- Valida conflitos por profissional e por sala.

#### US-032 — Reagendar e cancelar

Como Recepção, quero reagendar/cancelar atendimentos.

Aceite:

- Reagendar altera data/hora com validações.
- Cancelar muda status e registra motivo (opcional no MVP).
- Auditoria registra mudança.

#### US-033 — Marcar presença e status

Como Profissional/Recepção, quero registrar se foi realizado, faltou ou cancelou.

Aceite:

- Atualiza status.
- Respeita permissões.
- Auditoria registra mudança.

### E5 — Avaliação/anamnese (formularização)

#### US-040 — Templates de formulário

Como Admin, quero criar templates de avaliação para padronizar atendimentos.

Aceite:

- Criar template com campos (texto, numérico, seleção).
- Ativar/inativar template.

#### US-041 — Preencher avaliação por atendimento

Como Profissional, quero preencher avaliação durante um atendimento.

Aceite:

- Profissional seleciona template e preenche campos.
- Salvar rascunho e finalizar.
- Auditoria registra finalização/edições.

### E6 — Anexos

#### US-050 — Upload de anexos

Como Profissional, quero anexar exames/imagens ao paciente/atendimento.

Aceite:

- Upload com validação de tamanho e tipo.
- Associação a paciente e/ou atendimento.
- Download exige autorização e `tenant_id`.

### E7 — Financeiro básico

#### US-060 — Contas a receber manual

Como Recepção, quero registrar recebimentos de atendimentos.

Aceite:

- Criar recebível vinculado a atendimento e paciente.
- Status: pendente/pago/estornado.
- Registrar data, valor e forma de pagamento.

#### US-061 — Relatório simples de recebimentos

Como Gestor, quero ver recebimentos por período.

Aceite:

- Filtro por período.
- Soma total e lista detalhada.

### E8 — Relatórios essenciais

#### US-070 — Atendimentos por período

Como Gestor, quero ver atendimentos por período e por profissional.

Aceite:

- Filtro por período.
- Agrupamento por profissional e status.

#### US-071 — Taxa de faltas/cancelamentos

Como Gestor, quero acompanhar faltas/cancelamentos.

Aceite:

- Exibe taxa por período.
- Exibe ranking por profissional (opcional no MVP).

### E9 — Auditoria e administração

#### US-080 — Trilhas de auditoria

Como Admin, quero ver logs de ações sensíveis.

Aceite:

- Eventos de agenda, avaliação e financeiro são registrados.
- Consulta por período e por usuário.

## 4. Ordem sugerida de implementação

1) E1 (auth, tenant, RBAC)
2) E2 (profissionais, serviços, salas)
3) E3 (pacientes)
4) E4 (agenda)
5) E5/E6 (avaliação e anexos)
6) E7 (financeiro básico)
7) E8/E9 (relatórios e auditoria)

