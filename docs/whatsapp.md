# WhatsApp no Fluxar (Evolution API + n8n)

O usuário conversa com o Fluxar pelo WhatsApp para registrar gastos e receitas, consultar saldo, resumo do mês, contas e orçamentos, e recebe um alerta diário.

## Como funciona

```
WhatsApp ⇄ Evolution API ⇄ n8n ⇄ Fluxar (/api/whatsapp/*)
```

- A **Evolution API** recebe a mensagem e dispara o webhook do n8n.
- O **n8n** repassa o evento para `POST /api/whatsapp/message` do Fluxar.
- O **Fluxar** identifica o usuário pelo telefone, entende a mensagem (comandos simples direto, o resto com o Gemini), grava no Firestore e devolve `{ reply, to }`.
- O n8n envia `reply` pela Evolution API.
- Todo dia às 8h o n8n chama `GET /api/whatsapp/alerts` e envia cada alerta devolvido.

O Fluxar não guarda credenciais da Evolution: tudo que fala com o WhatsApp fica no n8n.

## Configuração

### 1. Fluxar (variáveis de ambiente)

| Variável | O que é |
| --- | --- |
| `WHATSAPP_API_SECRET` | Segredo compartilhado com o n8n. Gere com `openssl rand -hex 32`. |
| `NEXT_PUBLIC_WHATSAPP_BOT_NUMBER` | Número da instância da Evolution, com DDI e só dígitos (ex.: `5511999999999`). Usado no botão "Abrir no WhatsApp". |
| `GEMINI_API_KEY` | Já usado pelo app; o bot usa para interpretar mensagens. |

### 2. n8n

1. Importe `docs/n8n/fluxar-whatsapp.json` (menu **Import from File**).
2. Preencha os dois nós **Configuração**: URL do Fluxar, o mesmo `WHATSAPP_API_SECRET`, URL e `apikey` da Evolution e o nome da instância.
3. Ative o workflow e copie a **Production URL** do nó *Evolution: mensagem recebida*.

### 3. Evolution API

Na instância, configure o webhook apontando para a URL do passo anterior, com o evento `MESSAGES_UPSERT` ligado (e "Webhook by Events" desligado). Exemplo pela API v2:

```bash
curl -X POST "$EVOLUTION_URL/webhook/set/$INSTANCIA" \
  -H "apikey: $EVOLUTION_APIKEY" -H "Content-Type: application/json" \
  -d '{"webhook":{"enabled":true,"url":"https://SEU-N8N/webhook/fluxar-whatsapp","byEvents":false,"base64":false,"events":["MESSAGES_UPSERT"]}}'
```

## Vincular o número

No app: **Configurações → WhatsApp → Vincular WhatsApp**. O app mostra `vincular 123456` (válido por 15 minutos) e um botão que abre o WhatsApp com a mensagem pronta. Quando o bot recebe, o número fica ligado à conta e a tela atualiza sozinha.

## O que o bot entende

| Mensagem | O que faz |
| --- | --- |
| `gastei 45 no mercado`, `uber 23,50 ontem no nubank` | Registra despesa (categoria, data e banco inferidos) |
| `recebi 300 de freela` | Registra receita |
| `saldo` | Saldo total e por banco (mesma regra do dashboard) |
| `resumo` | Receitas, despesas e maiores categorias do mês |
| `contas` | Contas pendentes dos próximos 7 dias |
| `orçamentos` | Orçamentos do mês e quanto já foi usado |
| `desfazer` | Apaga o último lançamento feito pelo WhatsApp |
| `ajuda` | Lista os comandos |

Lançamentos feitos pelo bot ficam com `source: "whatsapp"` na transação.

## Dados no Firestore

Coleções acessadas só pelo servidor (as regras atuais já bloqueiam o cliente):

- `whatsappLinks/{telefone}` → `{ uid }`
- `whatsappLinkCodes/{código}` → `{ uid, expiresAt }`
- `whatsappMessages/{id}` → evita processar a mesma mensagem duas vezes
- `users/{uid}.whatsapp` → `{ phone, alertsEnabled, lastTransactionId, lastAlertDate }`

A consulta de alertas usa `users where whatsapp.alertsEnabled == true` (índice de campo único, criado automaticamente).

## Testar sem WhatsApp

```bash
curl -X POST https://SEU-FLUXAR/api/whatsapp/message \
  -H "Authorization: Bearer $WHATSAPP_API_SECRET" -H "Content-Type: application/json" \
  -d '{"id":"teste-1","from":"5511999999999","text":"ajuda"}'
```
