/**
 * Cliente de LLM compatível com a API de Chat Completions da OpenAI.
 * Funciona com OpenAI, Groq, Together, OpenRouter ou qualquer endpoint
 * compatível — basta trocar LLM_BASE_URL e LLM_MODEL.
 */

export type ChatMessage = {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_call_id?: string;
  tool_calls?: ToolCall[];
};

export type ToolCall = {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
};

export type ToolDefinition = {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
};

export type ChatResponse = {
  message: ChatMessage;
  finishReason: string | null;
};

const DEFAULT_BASE_URL = 'https://api.openai.com/v1';
const DEFAULT_MODEL = 'gpt-4o-mini';

export function isLlmConfigured(): boolean {
  return Boolean(process.env.LLM_API_KEY);
}

export async function chat(
  messages: ChatMessage[],
  tools: ToolDefinition[],
  temperature = 0.2,
): Promise<ChatResponse> {
  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) throw new Error('LLM_API_KEY não configurada');

  const baseUrl = (process.env.LLM_BASE_URL ?? DEFAULT_BASE_URL).replace(/\/$/, '');
  const model = process.env.LLM_MODEL ?? DEFAULT_MODEL;

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model, messages, tools, tool_choice: 'auto', temperature }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`LLM ${response.status}: ${body.slice(0, 300)}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message: ChatMessage; finish_reason?: string }>;
  };

  const choice = data.choices?.[0];
  if (!choice) throw new Error('Resposta do LLM sem choices');

  return { message: choice.message, finishReason: choice.finish_reason ?? null };
}
