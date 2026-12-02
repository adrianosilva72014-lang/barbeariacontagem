# Anderson Clarkson Concept — Sistema de gestão e agendamento

Aplicativo web (PWA) premium para o salão Anderson Clarkson Concept: agenda profissional, agendamento online para clientes, CRM, vendas/caixa, marketing, perfil comercial, equipe e relatórios.

## Stack
- Frontend: HTML/CSS/JavaScript sem dependências (SPA com rotas por hash), design "Liquid Glass", tema claro/escuro, responsivo (iPhone, Android, tablet, desktop com sidebar). Instalável como app (PWA).
- Backend: Supabase (PostgreSQL + Auth + Storage + RLS). Regras de negócio críticas em funções SQL (RPC) no servidor.
- Hospedagem: Render (Static Site) — `render.yaml` incluso.

## Estrutura
```
app/src/        código-fonte (core, app, public, dashboard, agenda, clients, sales, marketing, profile, team, reports)
app/assets/     logo original (transparente, alta resolução, variantes claro/escuro) e ícones
app/build.py    gera app/dist/index.html (arquivo único) + assets
supabase/       migrações SQL (001 schema → 005 hardening), na ordem
render.yaml     blueprint do Render
```

## Implantação
1. Banco: as migrações já foram aplicadas no projeto Supabase `yvjifylaubvhdouurrsz` (tabelas com prefixo `ac_`). Para um projeto novo, rode `supabase/001..005` em ordem no SQL Editor e ajuste `app/src/config.js`.
2. Render: New → Blueprint → selecione este repositório (ou Static Site com build `cd app && python3 build.py` e publish `app/dist`).
3. Supabase → Authentication → URL Configuration: defina **Site URL** = URL do Render (para links de confirmação e recuperação de senha).
4. Opcional: preencha `publicUrl` em `app/src/config.js` com o domínio definitivo.

## Primeiro acesso (administrador)
1. Abra `/#/login` → **Criar conta** com o e-mail do Anderson (confirme pelo e-mail, se a confirmação estiver ativa no Supabase).
2. Ao entrar, informe o **código de ativação** entregue na implantação. A conta vira Administrador; o código é apagado após o uso.
3. Demais usuários criam conta e o admin libera em **Equipe → Acessos** (Gerente, Profissional, Recepcionista).

## Segurança
- Somente a chave pública (anon) está no frontend; nenhuma chave privada.
- RLS em todas as tabelas; visitantes anônimos só acessam funções públicas (perfil, horários livres, reservar, ver/cancelar/avaliar a própria reserva por token).
- Conflito de horário impossível no banco: restrição `EXCLUDE USING gist` por profissional (inclusive com reservas simultâneas).
- Vendas, pagamentos, estornos e comissões calculados no servidor.
- Auditoria (`ac_audit_log`) de agendamentos, vendas, pagamentos, clientes, acessos, configurações.
- Backups: diários automáticos do Supabase (plano) + exportação JSON em Configurações. Recuperação: restaurar backup do Supabase ou reimportar o JSON.

## O que depende de credenciais externas (estrutura pronta)
| Integração | Situação | O que falta |
|---|---|---|
| WhatsApp | Envio individual via `wa.me` com mensagens prontas e registro de contatos | Disparo automático: WhatsApp Business Cloud API (Meta), número verificado e modelos aprovados; implementar em Edge Function com o token no servidor |
| Google Agenda | Cliente adiciona a reserva ao Google Agenda / .ics | Sincronização da agenda do salão: credenciais OAuth Google (client id/secret) em Edge Function; campo `ac_settings.google_calendar` reservado |
| Pagamento online | Registros internos de Pix/dinheiro/cartão, parciais e pendentes | Conta em provedor (Mercado Pago, Stripe, Pagar.me) e chaves no servidor |
| E-mails de autenticação | Padrão do Supabase | SMTP próprio (opcional) no painel do Supabase |

## Dados iniciais
Somente dados verificados nas telas reais do Booksy enviadas: profissionais **Anderson Clarkson** e **Priscila** (09:00–19:00 na terça exibida) e o serviço **Mechas grande abaixo do ombro** (5h30, preço "sob consulta" — não visível nas fotos). A página pública do Booksy bloqueia acesso automatizado (robots.txt), por isso preços, demais serviços e jornada dos outros dias devem ser configurados no app (o painel mostra a lista de pendências).
