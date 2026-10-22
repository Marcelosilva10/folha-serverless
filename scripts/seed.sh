#!/usr/bin/env bash
# Popula o ambiente com colaboradores de exemplo.
#
# Uso:
#   API_URL="https://xxxx.execute-api.us-east-1.amazonaws.com" bash scripts/seed.sh

set -euo pipefail

: "${API_URL:?Defina API_URL com a saída do deploy (sam deploy outputs)}"

create() {
  curl -s -X POST "$API_URL/employees" \
    -H 'content-type: application/json' \
    -d "$1"
  echo
}

create '{"name":"Ana Silva","role":"Software Engineer","department":"Engenharia","grossSalary":12000,"dependents":1}'
create '{"name":"Bruno Costa","role":"Product Designer","department":"Produto","grossSalary":9500,"dependents":0}'
create '{"name":"Carla Mendes","role":"People Ops Analyst","department":"Pessoas","grossSalary":7000,"dependents":2}'
create '{"name":"Diego Rocha","role":"Tech Lead","department":"Engenharia","grossSalary":18000,"dependents":0}'
create '{"name":"Elisa Prado","role":"Customer Success","department":"Operações","grossSalary":6500,"dependents":1}'

echo "Seed concluído. Rode o fechamento:"
echo "  curl -X POST \"$API_URL/payroll/run\" -H 'content-type: application/json' -d '{\"month\":\"2026-10\"}'"
