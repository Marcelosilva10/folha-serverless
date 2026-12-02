# folha-serverless

**Serverless payroll API on AWS, in TypeScript, with an LLM agent that queries real data through tool calling.**

The agent does not calculate anything. It only selects which tool to call. The payroll math is deterministic code, tested separately: the model proposes, the code validates, a human approves. Built around the architecture behind internal AI tools — Lambda, SQS, DynamoDB, SAM for infrastructure as code, and LocalStack for local runs.

---

Mini sistema de folha de pagamento em **TypeScript sobre AWS serverless**, com processamento assíncrono e um agente de IA que responde perguntas de custo e headcount usando os dados reais.

Projeto de portfólio construído para demonstrar, em código, os pilares de uma plataforma de people ops:

- cálculo determinístico de folha (INSS, IRRF, FGTS, provisões)
- arquitetura orientada a eventos (API → fila → worker)
- modelagem single-table no DynamoDB
- agente de LLM com *function calling* — o modelo **não calcula nada**, só orquestra ferramentas
- infraestrutura como código (AWS SAM) e testes automatizados

> ⚠️ As tabelas de INSS/IRRF em `src/domain/taxTables.ts` são valores de referência para exercício. Em produção, versione por competência e valide com a legislação vigente.

---

## Arquitetura

```mermaid
flowchart LR
    subgraph Client
        U["Front / curl"]
    end

    subgraph API["API Gateway (HTTP API)"]
        E1["POST /employees"]
        E2["GET /employees"]
        E3["POST /payroll/run"]
        E4["GET /payroll/{month}"]
        E5["POST /agent/ask"]
    end

    subgraph Lambda
        L1["createEmployee"]
        L2["listEmployees"]
        L3["runPayroll"]
        L4["payrollWorker"]
        L5["getPayroll"]
        L6["askAgent"]
    end

    DB[("DynamoDB<br/>single table")]
    Q[["SQS<br/>payroll queue"]]
    DLQ[["SQS DLQ"]]
    LLM{{"LLM API<br/>function calling"}}

    U --> E1 & E2 & E3 & E4 & E5
    E1 --> L1 --> DB
    E2 --> L2 --> DB
    E3 --> L3 -- enqueues --> Q
    Q --> L4 --> DB
    Q -. failures .-> DLQ
    E4 --> L5 --> DB
    E5 --> L6 --> LLM
    L6 --> DB
```

### Decisões que valem discussão em entrevista

| Decisão | Por quê |
|---|---|
| **Dinheiro em centavos (inteiro)** | Elimina erro de ponto flutuante em cálculo financeiro. |
| **Fechamento assíncrono (SQS)** | Folha é processamento em lote e não deve segurar requisição HTTP. A API responde `202`. |
| **Worker idempotente** | Recalcular e sobrescrever o mês é seguro; reprocessar não duplica valores. |
| **DLQ + `ReportBatchItemFailures`** | Uma mensagem com defeito não derruba o lote inteiro. |
| **Single-table no DynamoDB** | Um acesso previsível por consulta (`PAYROLL#mês` traz itens + resumo). |
| **Agente com tools** | O LLM só escolhe a ferramenta. O cálculo continua determinístico e auditável. |
| **Modo demo sem chave** | O projeto roda e demonstra sem custo de API. |

---

## Estrutura

```
.
├── src/
│   ├── domain/          # regras puras: tipos, tabelas fiscais, cálculo
│   ├── lib/             # DynamoDB, helpers HTTP
│   ├── handlers/        # um arquivo por função Lambda
│   └── agent/           # cliente LLM, ferramentas e loop do agente
├── tests/               # testes do domínio (vitest)
├── scripts/seed.sh
├── template.yaml        # AWS SAM
└── samconfig.toml
```

---

## Rodando localmente

Pré-requisitos: Node 20+, AWS CLI configurada e [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html).

```bash
npm install
npm run typecheck
npm test
```

### Rodando 100% local (sem conta AWS)

O projeto roda com **LocalStack** — DynamoDB e SQS na sua máquina, sem cartão e sem custo.

```bash
docker compose up -d
sam build
sam local start-api --env-vars local/env.json --port 3000
```

O passo a passo completo (criar tabela, filas e exercícios) está em **[LEARNING.md](./LEARNING.md)**.

---

## Deploy

```bash
sam build
sam deploy --guided
```

Parâmetros relevantes:

| Parâmetro | Descrição |
|---|---|
| `LlmApiKey` | Opcional. Sem ela, `/agent/ask` responde em modo demonstração. |
| `LlmBaseUrl` | Qualquer endpoint compatível com OpenAI Chat Completions. |
| `LlmModel` | Ex.: `gpt-4o-mini`, `llama-3.3-70b-versatile`. |

Ao final, o SAM imprime `ApiUrl`, `TableName` e `QueueUrl`.

---

## Uso

```bash
export API_URL="https://xxxxxxxxxx.execute-api.us-east-1.amazonaws.com"

# 1. cadastrar colaboradores
bash scripts/seed.sh

# 2. fechar a folha (assíncrono)
curl -s -X POST "$API_URL/payroll/run" \
  -H 'content-type: application/json' \
  -d '{"month":"2026-10"}'

# 3. consultar o resultado
curl -s "$API_URL/payroll/2026-10"

# 4. perguntar ao agente
curl -s -X POST "$API_URL/agent/ask" \
  -H 'content-type: application/json' \
  -d '{"question":"Quanto custa contratar 3 engenheiros por R$ 12.000?","month":"2026-10"}'
```

Exemplo de resposta do agente:

```json
{
  "answer": "Contratar 3 engenheiros a R$ 12.000/mês custa cerca de R$ 45.880/mês para a empresa (R$ 550.560/ano), já incluindo FGTS e provisões.",
  "demo": false,
  "model": "gpt-4o-mini",
  "toolsUsed": ["simulate_hiring"]
}
```

---

## API

| Método | Rota | Descrição |
|---|---|---|
| `POST` | `/employees` | Cadastra colaborador |
| `GET` | `/employees` | Lista colaboradores |
| `POST` | `/payroll/run` | Enfileira fechamento (`202`) |
| `GET` | `/payroll/{yyyy-mm}` | Resumo + itens da folha |
| `POST` | `/agent/ask` | Agente com function calling |

### Ferramentas do agente

- `get_headcount` — total e distribuição por departamento
- `get_payroll_summary` — custo, líquido, encargos e quebra por área
- `simulate_hiring` — custo mensal/anual de N contratações

---

## What's next

- **Agent evals** — a golden set of questions and regression tests on tool selection, so a prompt or model change does not silently break the agent
- Step Functions to orchestrate payroll closing in stages (validate → calculate → approve → publish)
- Authentication (Cognito or JWT authorizer) and multi-tenant isolation per company
- Versioned tax tables per payroll period
- eSocial events (S-1200, S-2200, S-2299) in an integration layer
- Observability: business metrics in CloudWatch and an alarm on the DLQ
- A minimal Next.js front end consuming the API

---

## Licença

MIT.
