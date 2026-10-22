# Trilha de aprendizado — construa você mesmo

Este arquivo é o contrato do nosso modo de trabalho:

> **Eu não escrevo o código por você.** Eu dou especificação, critérios de aceite e revisão.

O código em `src/` hoje é **referência**. Se você quiser aprender de verdade, trabalhe em uma branch separada com os arquivos esvaziados (veja o fim do arquivo).

## Regras de ouro

1. **Sem copiar de `src/`.** Se precisar, consulte a documentação, não a solução.
2. **20 minutos travado antes de pedir ajuda.** Ao pedir, peça **dica**, não código.
3. **Um exercício por vez.** Não avance sem o critério de aceite passar.
4. **Explique em voz alta** o que você escreveu. Se não conseguir, ainda não entendeu.

---

## Exercício 0 — Entender o terreno (30 min)

Antes de digitar qualquer linha, responda por escrito (pode ser no papel):

- O que é uma API HTTP e o que é uma função Lambda?
- Por que existe uma fila entre `POST /payroll/run` e o cálculo?
- O que é uma tabela DynamoDB e o que é uma GSI?

**Critério de aceite:** você consegue explicar os três sem ler nada.

---

## Exercício 1 — Subir o LocalStack e criar os recursos (40 min)

```bash
docker compose up -d
docker compose ps
curl -s http://localhost:4566/_localstack/health
```

A resposta do health deve mostrar `"dynamodb": "available"` e `"sqs": "available"`.

Crie a tabela (single-table, com a GSI `GSI1`). Use `aws dynamodb create-table --help` como referência. Requisitos:

- nome: `folha-local`
- chaves: `PK` (hash) e `SK` (range), ambas string
- GSI chamada `GSI1`, chaves `GSI1PK` e `GSI1SK`, projeção `ALL`
- billing mode: `PAY_PER_REQUEST`

Crie as filas:

- `payroll-dlq`
- `payroll-queue`, com RedrivePolicy apontando para a DLQ e `maxReceiveCount: 3`

Todas as chamadas precisam de `--endpoint-url http://localhost:4566`.

**Verificação:**

```bash
aws --endpoint-url http://localhost:4566 dynamodb describe-table --table-name folha-local
aws --endpoint-url http://localhost:4566 sqs list-queues
aws --endpoint-url http://localhost:4566 sqs get-queue-attributes \
  --queue-url http://localhost:4566/000000000000/payroll-queue \
  --attribute-names RedrivePolicy
```

**Pergunta que você deve saber responder:** por que a GSI existe? O que aconteceria na listagem de colaboradores sem ela?

---

## Exercício 2 — Rodar a API local (30 min)

```bash
npm install
sam build
sam local start-api --env-vars local/env.json --port 3000
```

Em outro terminal:

```bash
curl http://localhost:3000/employees
```

**Critério de aceite:** retorna `{"count":0,"employees":[]}`.

**Pergunta:** o que o `--env-vars` está injetando? Por que `AWS_ENDPOINT_URL` é necessário?

---

## Exercício 3 — O cálculo (o mais importante) (2–4 h)

Reescreva `src/domain/payroll.ts` do zero. Os testes em `tests/payroll.test.ts` são a especificação — **não olhe a implementação atual**.

Regras:

- INSS é progressivo: cada faixa incide só sobre a parcela do salário dentro dela, respeitando o teto.
- IRRF incide sobre `bruto - INSS - (dependentes × dedução)`, com parcela a deduzir.
- FGTS é 8% do bruto e **não** desconta do líquido.
- Custo da empresa = bruto + FGTS + provisões (13º e férias).
- Tudo em centavos, inteiro. Arredonde só no final de cada cálculo.

**Critério de aceite:** `npm test` verde, com os 8 testes passando.

**Pergunta de entrevista:** por que calcular faixa por faixa em vez de aplicar a alíquota do topo sobre o total? O que muda para quem ganha acima do teto?

---

## Exercício 4 — Cadastro e listagem (2 h)

Implemente:

- `src/handlers/createEmployee.ts` — valida entrada, converte reais para centavos, grava no DynamoDB.
- `src/handlers/listEmployees.ts` — consulta a GSI e devolve ordenado por nome.

**Critério de aceite:**

```bash
curl -X POST http://localhost:3000/employees \
  -H 'content-type: application/json' \
  -d '{"name":"Ana","role":"Eng","department":"Engenharia","grossSalary":12000,"dependents":1}'

curl http://localhost:3000/employees
```

O primeiro retorna `201` com o colaborador; o segundo retorna `count: 1`.

**Pergunta:** o que acontece se `grossSalary` chegar como string `"12000"`? Seu código aceita? Deveria?

---

## Exercício 5 — Processamento assíncrono (3 h)

Implemente:

- `src/handlers/runPayroll.ts` — valida o mês e enfileira no SQS. Responde `202`.
- `src/handlers/payrollWorker.ts` — consome a fila, calcula e grava itens + resumo.

**Critério de aceite:**

1. `POST /payroll/run` com `{"month":"2026-10"}` retorna `202`.
2. Em alguns segundos, `GET /payroll/2026-10` retorna o resumo com `employeeCount` correto.
3. Rodar o fechamento **duas vezes** não duplica nada.

**Pergunta:** o que é idempotência e por que ela importa aqui? O que aconteceria com um `PutItem` que somasse valores em vez de sobrescrever?

---

## Exercício 6 — O agente (3–4 h)

Implemente:

- `src/agent/tools.ts` — as três ferramentas: `get_headcount`, `get_payroll_summary`, `simulate_hiring`.
- `src/agent/agent.ts` — o loop: envia a pergunta, recebe `tool_calls`, executa, devolve o resultado ao modelo, repete até ter resposta final.

**Critério de aceite:** com `LLM_API_KEY` configurada, a pergunta *"quanto custa contratar 3 engenheiros por 12 mil?"* retorna um valor calculado, e a resposta inclui `toolsUsed: ["simulate_hiring"]`.

**Pergunta central:** por que o LLM não pode calcular a folha sozinho? O que você ganha colocando o cálculo em código determinístico?

---

## Como trabalhar sem espiar a solução

```bash
# 1. guarde a solução atual numa branch
git checkout -b solucao-referencia

# 2. volte para a main e crie a branch de trabalho
git checkout main
git checkout -b aprendizado

# 3. esvazie os arquivos que vai reescrever (mantenha as assinaturas)
#    comece pelo Exercício 3: src/domain/payroll.ts
```

Se quiser, eu crio a branch `aprendizado` com os arquivos reduzidos a stubs (assinatura + `// TODO`) e os testes intactos. Aí você implementa um por vez e eu reviso.
