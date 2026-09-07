// ============================================================
// AI 客户端 (OpenAI Compatible Chat Completions + Function Calling)
// 支持多 provider 降级：先跑完 provider 1 的所有模型，
// 如果还都挂了，自动切到 provider 2、provider 3 继续跑。
// ============================================================

import type { SkillTool, AIResponse, AIMessage } from './skills';

/** 单个代理商/endpoint 的配置 */
export interface AIProvider {
  /** 展示名：provider-1 / provider-2 / provider-3 */
  name: string;
  /** 实际请求用的 URL（在 dev 环境里是 vite 代理路径，production 是原始 URL） */
  endpoint: string;
  /** API Key */
  apiKey: string;
  /** 该代理下要按顺序尝试的模型列表 */
  models: string[];
}

export interface AIConfig {
  providers: AIProvider[];
  temperature: number;
  maxTokens: number;
}

/** 把原始 endpoint 映射到 dev 代理路径（规避 CORS） */
function mapEndpointForDev(rawEndpoint: string, proxyPath: string): string {
  if (!rawEndpoint) return '';
  if (import.meta.env.DEV) return proxyPath;
  return rawEndpoint;
}

function splitModels(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function resolveProviders(): AIProvider[] {
  const providers: AIProvider[] = [];
  const env = import.meta.env;

  // ── Provider 1 ──
  const ep1 = (env.VITE_AI_ENDPOINT ?? '').trim();
  const key1 = (env.VITE_AI_KEY ?? '').trim();
  const models1 = splitModels(env.VITE_AI_MODELS);
  const fallbackModel = (env.VITE_AI_MODEL ?? 'gpt-4o-mini').trim();
  if (ep1 && key1) {
    providers.push({
      name: 'provider-1',
      endpoint: mapEndpointForDev(ep1, '/proxy-ai'),
      apiKey: key1,
      models: models1.length > 0 ? models1 : [fallbackModel],
    });
  }

  // ── Provider 2 ──
  const ep2 = (env.VITE_AI_ENDPOINT_2 ?? '').trim();
  const key2 = (env.VITE_AI_KEY_2 ?? '').trim();
  const models2 = splitModels(env.VITE_AI_MODELS_2);
  if (ep2 && key2 && models2.length > 0) {
    providers.push({
      name: 'provider-2',
      endpoint: mapEndpointForDev(ep2, '/proxy-ai-2'),
      apiKey: key2,
      models: models2,
    });
  }

  // ── Provider 3 ──
  const ep3 = (env.VITE_AI_ENDPOINT_3 ?? '').trim();
  const key3 = (env.VITE_AI_KEY_3 ?? '').trim();
  const models3 = splitModels(env.VITE_AI_MODELS_3);
  if (ep3 && key3 && models3.length > 0) {
    providers.push({
      name: 'provider-3',
      endpoint: mapEndpointForDev(ep3, '/proxy-ai-3'),
      apiKey: key3,
      models: models3,
    });
  }

  return providers;
}

export const DEFAULT_CONFIG: AIConfig = {
  providers: resolveProviders(),
  temperature: 0.85,
  maxTokens: 1200,
};

export function isConfigured(config: AIConfig = DEFAULT_CONFIG): boolean {
  return config.providers.length > 0;
}

export interface CallOptions {
  messages: AIMessage[];
  tools?: SkillTool[];
  stream?: boolean;
  onChunk?: (chunk: string) => void;
  config?: AIConfig;
  /** 当切换到备用模型 / 备用 provider 时被通知 */
  onModelSwitch?: (from: string, to: string, reason: string) => void;
}

const RETRY_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const MAX_RETRIES_PER_MODEL = 2;
const REQUEST_TIMEOUT_MS = 90_000;

/**
 * 多 provider × 多 model 降级流程：
 *   for provider in providers:
 *     for model in provider.models:
 *       for attempt in 0..MAX_RETRIES_PER_MODEL:
 *         try call
 *         on 认证错误 → 跳过本 provider 剩余尝试，切下一个 provider
 *         on 不可重试错误 → 切下一个模型
 *         on 可重试 → sleep + retry
 */
export async function callAI(options: CallOptions): Promise<AIResponse> {
  const { messages, config = DEFAULT_CONFIG } = options;
  if (!isConfigured(config)) {
    return stubResponse(messages);
  }

  let lastError: Error | null = null;
  const providers = config.providers;
  let prevAttemptLabel = '';

  for (let pIdx = 0; pIdx < providers.length; pIdx++) {
    const provider = providers[pIdx];
    const isLastProvider = pIdx === providers.length - 1;

    for (let mIdx = 0; mIdx < provider.models.length; mIdx++) {
      const currentModel = provider.models[mIdx];
      const currentLabel = `${provider.name}:${currentModel}`;
      const isLastModelInProvider = mIdx === provider.models.length - 1;
      let useStream = options.stream ?? false;

      for (let attempt = 0; attempt < MAX_RETRIES_PER_MODEL; attempt++) {
        try {
          const result = await singleCall(
            { ...options, stream: useStream },
            provider,
            currentModel,
            config
          );
          if (prevAttemptLabel && prevAttemptLabel !== currentLabel) {
            console.info(`[AI] 已切换到「${currentLabel}」并成功响应`);
          }
          return result;
        } catch (err) {
          lastError = err instanceof Error ? err : new Error(String(err));
          const status = extractStatusCode(lastError.message);
          const retryable =
            status === null ||
            RETRY_STATUS.has(status) ||
            /network|fetch|abort|timeout/i.test(lastError.message);
          const isAuth = status === 401 || status === 403;

          // 认证错：跳过当前 provider 剩余模型，切下一个 provider
          if (isAuth) {
            console.warn(
              `[AI] 「${currentLabel}」认证失败 (${status})，跳过此 provider 剩余模型`
            );
            if (!isLastProvider) {
              options.onModelSwitch?.(
                currentLabel,
                `${providers[pIdx + 1].name}:${providers[pIdx + 1].models[0]}`,
                `${status}`
              );
              prevAttemptLabel = currentLabel;
              mIdx = provider.models.length; // 跳出内层 for
              break;
            }
            throw lastError;
          }

          // 不可重试的其他错误：切下一个模型（本 provider 内）
          if (!retryable) {
            console.warn(
              `[AI] 「${currentLabel}」不可重试错误 (${status})，切换到下一模型`
            );
            const next = nextStepLabel(providers, pIdx, mIdx);
            if (next) options.onModelSwitch?.(currentLabel, next, `${status ?? 'error'}`);
            prevAttemptLabel = currentLabel;
            break;
          }

          const atLastAttemptForModel = attempt === MAX_RETRIES_PER_MODEL - 1;

          if (atLastAttemptForModel && isLastProvider && isLastModelInProvider) {
            throw lastError;
          }
          if (atLastAttemptForModel) {
            const next = nextStepLabel(providers, pIdx, mIdx);
            console.warn(
              `[AI] 「${currentLabel}」${MAX_RETRIES_PER_MODEL} 次均失败，切换到「${next}」`
            );
            if (next) options.onModelSwitch?.(currentLabel, next, `${status ?? 'network'}`);
            prevAttemptLabel = currentLabel;
            break;
          }

          // 流式首次失败 → 降级非流式重试
          if (useStream && attempt === 0) {
            useStream = false;
          }

          const delay = Math.min(1500 * 2 ** attempt, 6000);
          await new Promise((r) => setTimeout(r, delay));
          console.warn(
            `[AI] 「${currentLabel}」第 ${attempt + 1} 次失败 (${status ?? 'network'})，${delay}ms 后重试${useStream ? '' : '（非流式）'}`
          );
        }
      }
    }
  }
  throw lastError ?? new Error('AI 调用失败');
}

function nextStepLabel(
  providers: AIProvider[],
  pIdx: number,
  mIdx: number
): string | null {
  const cur = providers[pIdx];
  if (mIdx + 1 < cur.models.length) {
    return `${cur.name}:${cur.models[mIdx + 1]}`;
  }
  if (pIdx + 1 < providers.length) {
    return `${providers[pIdx + 1].name}:${providers[pIdx + 1].models[0]}`;
  }
  return null;
}

async function singleCall(
  { messages, tools, stream = false, onChunk }: CallOptions,
  provider: AIProvider,
  model: string,
  config: AIConfig
): Promise<AIResponse> {
  const body: Record<string, unknown> = {
    model,
    messages,
    temperature: config.temperature,
    max_tokens: config.maxTokens,
    stream,
  };
  if (tools && tools.length > 0) {
    body.tools = tools.map((t) => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      },
    }));
    body.tool_choice = 'auto';
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(provider.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${provider.apiKey}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`AI API 错误 ${res.status}: ${text.slice(0, 300)}`);
  }

  if (stream && res.body) {
    return parseSSEStream(res.body, onChunk);
  }

  const json = await res.json();
  return parseNonStream(json);
}

function extractStatusCode(msg: string): number | null {
  const m = msg.match(/错误\s+(\d{3})/) ?? msg.match(/\b(\d{3})\b/);
  return m ? Number(m[1]) : null;
}

function parseNonStream(json: Record<string, any>): AIResponse {
  const choice = json.choices?.[0];
  const msg = choice?.message ?? {};
  return {
    content: msg.content ?? '',
    toolCalls: (msg.tool_calls ?? []).map((tc: any) => ({
      id: tc.id,
      name: tc.function.name,
      arguments: tryParseJSON(tc.function.arguments),
    })),
    finishReason: choice?.finish_reason,
  };
}

async function parseSSEStream(
  body: ReadableStream<Uint8Array>,
  onChunk?: (chunk: string) => void
): Promise<AIResponse> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let content = '';
  const toolCallsMap: Record<number, any> = {};
  let finishReason = '';
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      const l = line.trim();
      if (!l.startsWith('data:')) continue;
      const payload = l.slice(5).trim();
      if (payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload);
        const delta = parsed.choices?.[0]?.delta ?? {};
        if (delta.content) {
          content += delta.content;
          onChunk?.(delta.content);
        }
        if (delta.tool_calls) {
          for (const tc of delta.tool_calls) {
            const idx = tc.index ?? 0;
            if (!toolCallsMap[idx]) {
              toolCallsMap[idx] = { id: tc.id ?? '', name: '', argumentsBuf: '' };
            }
            if (tc.id) toolCallsMap[idx].id = tc.id;
            if (tc.function?.name) toolCallsMap[idx].name = tc.function.name;
            if (tc.function?.arguments) toolCallsMap[idx].argumentsBuf += tc.function.arguments;
          }
        }
        if (parsed.choices?.[0]?.finish_reason) finishReason = parsed.choices[0].finish_reason;
      } catch {
        // ignore
      }
    }
  }

  const toolCalls = Object.values(toolCallsMap).map((tc: any) => ({
    id: tc.id,
    name: tc.name,
    arguments: tryParseJSON(tc.argumentsBuf),
  }));

  return { content, toolCalls, finishReason };
}

function tryParseJSON(s: string | undefined): Record<string, unknown> {
  if (!s) return {};
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}

// ---- Stub (未配置 API 时) ----
function stubResponse(messages: AIMessage[]): AIResponse {
  const last = messages[messages.length - 1];
  const userInput = typeof last?.content === 'string' ? last.content : '';
  const stubResponses = [
    `亚空间的低语回荡在你的耳边……\n\n（AI GM 尚未接入真实 API。请在 .env 中配置 VITE_AI_ENDPOINT 与 VITE_AI_KEY。）\n\n你说："${userInput.slice(0, 80)}"。周围的蒸汽压缩管轻轻共鸣，仿佛整个 Hive 都在倾听。`,
    `审判庭的档案暂时无法验证你的请求。帝皇沉默地注视着你。\n\n（提示：接入 AI 后，这里将是完整的剧情叙事。）`,
  ];
  return {
    content: stubResponses[Math.floor(Math.random() * stubResponses.length)],
    toolCalls: [],
    finishReason: 'stop',
  };
}
