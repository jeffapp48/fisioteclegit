# PRD — FISIOTECLE (SaaS para Clínicas de Fisioterapia)

Versão: v0.2 (baseado no PDR exportado em `.txt`)

## 1. Introdução

### 1.1 Propósito

Este documento define requisitos funcionais e não funcionais para o desenvolvimento do **FISIOTECLE**, um sistema de gestão para clínicas de fisioterapia totalmente em nuvem (cloud-native), comercializado como SaaS com assinatura anual.

### 1.2 Visão

Tornar o FISIOTECLE uma plataforma líder para clínicas de fisioterapia, com automação e inteligência artificial (IA) aplicadas à operação (agenda, comunicação, financeiro) e ao contexto clínico (avaliação/anamnese), permitindo que a equipe foque no atendimento ao paciente.

### 1.3 Público-alvo

- Proprietários e gestores de clínicas de fisioterapia.
- Administradores/recepção.
- Fisioterapeutas e demais profissionais de saúde que realizam atendimentos.

## 2. Objetivos

- Centralizar operação (pacientes, agenda, equipe, financeiro) em um único sistema.
- Automatizar comunicação com pacientes (WhatsApp) para reduzir faltas e esforço da recepção.
- Estruturar o registro clínico (avaliação/anamnese/evolução) com apoio de IA.
- Automatizar rotinas financeiras (importação de extratos, deduplicação, categorização).
- Fornecer relatórios com qualidade, consistência e codificação (CID/TUSS) quando aplicável.

## 3. Proposta de valor

- Agenda cloud com experiência similar a calendários modernos.
- CRM de pacientes com histórico completo e dados estruturados.
- Prontuário com formulários configuráveis, anexos e registro por voz.
- IA aplicada em tarefas repetitivas: transcrição, sumarização, categorização e redação de relatórios.
- Gestão de equipe com permissões e cálculo automático de comissões.

## 4. Personas

### 4.1 Administrador/Proprietário

- Prioridades: eficiência, visibilidade total, segurança, auditoria, conformidade.
- Tarefas: configurações, permissões, financeiro completo, relatórios, estoque, decisões.

### 4.2 Profissional (Fisioterapeuta)

- Prioridades: agilidade, acesso rápido ao histórico, suporte à anamnese/avaliação.
- Tarefas: agenda, avaliação com transcrição/IA, upload de exames, evolução, atendimentos.

### 4.3 Recepção/Secretaria

- Prioridades: agenda clara, comunicação rápida, cadastro e busca eficientes.
- Tarefas: agendar/reagendar/cancelar, lembretes e confirmações, cadastro, salas, pagamentos.

## 5. Escopo

### 5.1 MVP (Fase 1 — Core Clinic Management)

- Base SaaS em nuvem (multi-clínica / multi-tenant).
- Usuários, autenticação e permissões por perfil (RBAC).
- CRM de pacientes (cadastro + histórico).
- Agenda (dia/semana) com criação/reagendamento/cancelamento.
- Cadastro de profissionais com login e restrição de acessos por administrador.
- Contas a receber (registro manual inicial).
- Avaliação/anamnese (formulários com campos pré-definidos) e upload de arquivos como repositório.

### 5.2 Evoluções planejadas

- Fase 2: WhatsApp (lembretes/confirmação), transcrição de voz, IA básica para texto, contas a pagar e comissões.
- Fase 3: extratos bancários/API, deduplicação e categorização por IA, relatórios por IA com CID/TUSS, estoque.
- Fase 4: IA para imagens/exames, agendamento via chatbot WhatsApp (NLP), integração acesso físico/portaria, painéis.

## 6. Requisitos funcionais

### 6.1 Plataforma SaaS (multi-clínica)

- Cada clínica possui seus próprios usuários, pacientes, agenda, financeiro e arquivos.
- Segregação de dados obrigatória por clínica (tenant).
- Configurações por clínica: serviços, salas, comissionamento, integrações.

### 6.2 Autenticação, perfis e permissões

- Login por e-mail e senha, recuperação de senha.
- Perfis sugeridos: Admin/Proprietário, Gestor, Recepção, Profissional.
- O administrador define permissões do profissional por módulo e por tipo de dado (ex.: ver agenda geral vs. apenas própria; acesso a financeiro; acesso a relatórios).

### 6.3 Módulo de Gestão de Clientes (CRM)

#### 6.3.1 Cadastro de pacientes

- Campos mínimos:
  - Nome completo
  - Data de nascimento com cálculo automático de idade
  - CPF
  - CEP com busca automática de endereço
  - Contatos: celular, WhatsApp, e-mail
  - Forma de pagamento preferencial
- Histórico completo de agendamentos e atendimentos.

#### 6.3.2 Avaliação e anamnese (formularização)

- Formulários configuráveis por clínica:
  - Campos pré-definidos (ex.: escala de dor, queixa principal, objetivos)
  - Campos de texto livre
- Possibilidade de templates (por especialidade e/ou por tipo de atendimento).

#### 6.3.3 Upload de exames e imagens

- Upload seguro de documentos e imagens (PDF, imagens, etc.).
- Organização por paciente e/ou por atendimento.
- Versionamento lógico (substituição/atualização sem perder histórico, quando aplicável).

#### 6.3.4 IA para leitura de exames/imagens (fase avançada)

- IA capaz de extrair conteúdo relevante de texto e imagem (quando houver) e sugerir perguntas/pontos para anamnese.
- O sistema deve deixar explícito que sugestões de IA são apoio, não diagnóstico automático.

#### 6.3.5 Registro por voz e transcrição (fase 2)

- Botão para ativar microfone durante a avaliação.
- Gravação e transcrição para texto.
- Geração de resumo/ata do atendimento com carimbo de data/hora e autoria.

### 6.4 Módulo de Agendamento e Agenda

#### 6.4.1 Agenda em nuvem

- Visualização diária e semanal.
- Agendar, reagendar e cancelar.
- Suporte a arrastar-e-soltar (quando aplicável na UI).

#### 6.4.2 Recursos e limitações (salas)

- Cadastro de salas de atendimento.
- Limitação de número de pacientes por horário por sala (evitar overbooking).

#### 6.4.3 WhatsApp (automação)

- Envio automático de lembretes de consulta.
- Confirmação de agendamentos.
- Comunicação proativa (avisos).
- Evolução: agendamento de novos atendimentos via chatbot/NLP.

#### 6.4.4 Painel/espelhamento de agenda

- Visão de agenda diária/semanal com opção de “espelhamento” em painel.

### 6.5 Módulo Financeiro

#### 6.5.1 Contas a receber e a pagar

- Registrar movimentações financeiras.
- Status: pago, pendente, vencido, estornado.
- Vincular recebimentos a atendimentos e/ou pacientes quando aplicável.

#### 6.5.2 Integração bancária e upload de extratos

- Integração via API bancária (quando disponível).
- Upload manual de extratos (OFX/CSV ou equivalente).

#### 6.5.3 Deduplicação e categorização por IA

- Identificar transações duplicadas (múltiplos uploads ou importações repetidas).
- Categorizar automaticamente entradas e saídas por regras/IA.
- Associar transações a pacientes/recebimentos quando houver correspondência.

#### 6.5.4 Comissionamento

- Definir comissões por profissional:
  - Percentual e/ou valor fixo
  - Por tipo de atendimento/procedimento, quando necessário
- Cálculo automático de comissões baseado em atendimentos:
  - Realizados e elegíveis
  - Ou regras pré-definidas pelo administrador

### 6.6 Módulo de Relatórios e BI

- Relatórios analíticos: vendas, despesas, desempenho por profissional, perfil de clientes, serviços mais procurados.
- Relatórios gerados por agentes de IA especializados, quando habilitado.
- Integração de codificação:
  - CID (Classificação Internacional de Doenças)
  - TUSS (Terminologia Unificada da Saúde Suplementar)

### 6.7 Módulo de Gestão de Pessoal

- Cadastro de profissionais:
  - Nome completo, CPF, registro profissional (ex.: CREFITO), contatos (celular, WhatsApp, e-mail)
  - Especialidades
- Login individual para profissionais.
- Administração de acessos e permissões por profissional.
- Cadastro de contas bancárias (manual ou via API) para repasses, quando aplicável.

### 6.8 Módulo de Estoque

- Cadastro de materiais (consumo, manutenção, reforma).
- Monitoramento de níveis de estoque.
- Alertas automáticos de baixa.

### 6.9 Módulo de Acesso físico inteligente (integrações)

- Integração com sistemas de portaria/abertura de portas (quando houver).
- Abertura para clientes pré-cadastrados e autorizados em horários específicos.

## 7. Requisitos não funcionais

### 7.1 Segurança e conformidade

- Criptografia em trânsito e em repouso.
- RBAC e segregação por clínica.
- Auditoria de logs de acesso e ações sensíveis.
- Conformidade LGPD (dados pessoais e dados sensíveis de saúde).

### 7.2 Desempenho

- Tempos de resposta rápidos para funcionalidades principais (agenda e prontuário).
- Suportar múltiplos usuários simultâneos sem degradação significativa.

### 7.3 Escalabilidade e disponibilidade

- Arquitetura em nuvem com capacidade de expansão.
- Meta de disponibilidade: 99,9%.
- Backups regulares e plano de recuperação de desastres.

### 7.4 Usabilidade

- Interface responsiva (desktop/tablet/mobile).
- Fluxos otimizados por persona (admin, profissional, recepção).

### 7.5 Manutenibilidade e compatibilidade

- Código modular, testável e com facilidade de evolução.
- Compatível com navegadores modernos.

## 8. Modelo de negócio e monetização

- SaaS por assinatura anual.
- Camadas sugeridas:
  - Essencial: core (cadastro, agenda, profissionais, contas a receber manual).
  - Profissional: inclui WhatsApp básico, transcrição, IA de texto inicial, contas a pagar, comissões.
  - Premium/Enterprise: integrações bancárias, IA financeira avançada, relatórios por IA com CID/TUSS, IA de imagens, chatbot de agendamento, estoque e acesso físico.

## 9. Métricas de sucesso (KPIs)

### 9.1 Negócio

- MRR (receita recorrente).
- Churn.
- CAC.
- LTV.
- NPS.
- Adoção de funcionalidades premium (IA/automação).

### 9.2 Produto

- DAU/MAU.
- Engajamento por módulo (agenda, financeiro, avaliação).
- Tempo médio para concluir tarefas-chave (agendar, registrar pagamento).
- Qualidade da IA (ex.: acurácia de transcrição, acerto de categorização).
- Volume de automações (mensagens enviadas, extratos processados).

## 10. Riscos e mitigação

- Segurança/LGPD: segurança por design, criptografia, auditorias, logs, DPO quando necessário.
- Integrações (WhatsApp/bancos/portaria): adaptadores, monitoramento, retries, contingência.
- Acurácia de IA: validação humana em pontos críticos, feedback loop, explicabilidade.
- Adoção do usuário: UX simples, onboarding e suporte.
- Escala e performance: serviços gerenciados, testes de carga, observabilidade.
- Prazos/escopo: abordagem por fases, backlog priorizado, entregas iterativas.

## 11. Considerações técnicas (diretrizes)

- Cloud-native com APIs para integrações (WhatsApp, bancos, portaria, IA).
- Armazenamento seguro de arquivos (exames/imagens) e trilhas de auditoria.
- Processamentos assíncronos para tarefas pesadas (transcrição, relatórios, leitura de extratos).
- Observabilidade: logs, métricas e rastreamento.

## 12. Estratégia de qualidade (QA)

- Testes unitários (meta: cobertura alta em regras e serviços).
- Testes de integração (módulos e integrações externas).
- Testes E2E (fluxos: agendar → atender → registrar → cobrar).
- Testes de performance e segurança (incluindo pentest periódico).
- Testes de acessibilidade e UAT com usuários reais.

## 13. Suporte e manutenção

- Suporte básico (e-mail/chat) para todos os planos.
- Suporte prioritário (SLA menor) para planos superiores.
- Base de conhecimento com guias e vídeos.
- Monitoramento ativo e página de status.
- Ciclos de atualização contínua, com mínimo downtime.

## 14. Roadmap de longo prazo (pós fase 4)

- Teleatendimento integrado.
- Integração com wearables/dispositivos.
- Gamificação de engajamento do paciente.
- Marketplace de serviços/produtos.
- IA para previsões e otimização de preço/demanda.
- Expansão para outras especialidades de saúde.

