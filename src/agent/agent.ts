import type { ChatMessage, ToolCall } from './llm';
import { chat, isLlmConfigured } from './llm';
import { executeTool, toolDefinitions } from './tools';
import { getPayroll, listEmployees } from '../lib/dynamo';
import { formatBRL } from '../lib/http';

const SYSTEM_PROMPT = `Você é o "Otto", agente de people ops de uma plataforma de folha de pagamento.
Responda em português do Brasil, de forma direta e objetiva (máximo 6 frases).

Regras:
- NUNCA invente números. Use sempre as ferramentas disponíveis.
- Valores monetários estão em centavos nos dados; apresente em reais (R$).
- Se a folha do mês não estiver processada, diga isso e sugira rodar o fechamento.
- Quando a pergunta envolver contratação, use simulate_hiring e deixe claro que é
  uma estimativa mensal e anual de custo para a empresa.
- Se a pergunta fugir de people ops/folha, explique brevemente que seu escopo é esse.`;

export type AgentResult = {
  answer: string;
  demo: boolean;
  model: string;
  toolsUsed: string[];
};

export async function runAgent(input: {
  question: string;
  month: string;
}): Promise<AgentResult> {
  if (!isLlmConfigured()) {
    return runDemoAgent(input);
  }

  const messages: ChatMessage[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: input.question },
  ];
  const toolsUsed: string[] = [];

  for (let step = 0; step < 5; step += 1) {
    const response = await chat(messages, toolDefinitions);
    const message = response.message;
    messages.push(message);

    const calls: ToolCall[] = message.tool_calls ?? [];
    if (calls.length === 0) {
      return {
        answer: message.content?.trim() || 'Não consegui formular uma resposta.',
        demo: false,
        model: process.env.LLM_MODEL ?? 'gpt-4o-mini',
        toolsUsed,
      };
    }

    for (const call of calls) {
      toolsUsed.push(call.function.name);
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(call.function.arguments || '{}') as Record<string, unknown>;
      } catch {
        args = {};
      }

      const result = await executeTool(call.function.name, args);
      messages.push({
        role: 'tool',
        tool_call_id: call.id,
        content: JSON.stringify(result),
      });
    }
  }

  return {
    answer: 'Não consegui concluir a análise em tempo hábil. Tente reformular a pergunta.',
    demo: false,
    model: process.env.LLM_MODEL ?? 'gpt-4o-mini',
    toolsUsed,
  };
}

/**
 * Modo demonstração: sem LLM_API_KEY o endpoint continua respondendo,
 * usando os mesmos dados. Serve para rodar o projeto sem custo de API.
 */
async function runDemoAgent(input: { question: string; month: string }): Promise<AgentResult> {
  const [employees, payroll] = await Promise.all([
    listEmployees(),
    getPayroll(input.month),
  ]);

  const byDepartment: Record<string, number> = {};
  for (const employee of employees) {
    byDepartment[employee.department] = (byDepartment[employee.department] ?? 0) + 1;
  }

  const departmentText =
    Object.entries(byDepartment)
      .map(([department, count]) => `${department}: ${count}`)
      .join(' · ') || 'nenhum colaborador cadastrado';

  const payrollText = payroll.summary
    ? `A folha de ${input.month} tem ${payroll.summary.employeeCount} colaboradores e custo total de ${formatBRL(
        payroll.summary.totalEmployerCost,
      )} para a empresa.`
    : `A folha de ${input.month} ainda não foi processada. Rode POST /payroll/run com {"month":"${input.month}"}.`;

  return {
    answer:
      `[modo demonstração — defina LLM_API_KEY para respostas geradas] ` +
      `Headcount atual: ${employees.length} (${departmentText}). ${payrollText}`,
    demo: true,
    model: 'demo',
    toolsUsed: ['get_headcount', 'get_payroll_summary'],
  };
}
