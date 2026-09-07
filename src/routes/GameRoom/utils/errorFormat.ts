// ============================================================
// AI 请求错误信息 → 人类可读提示
// ----------------------------------------------------------
// 按 HTTP / 网络常见情况分类，尽量让玩家能看出"再试一下就好"还是
// "需要修配置"。
// ============================================================

export function formatErrorForUser(msg: string): string {
  if (/空回复|流式中断|未产出叙事|卡在工具调用/i.test(msg)) {
    return 'AI 返回了空回复或流式推演提前中断。通常是备用模型暂时不稳定，点击下方"重试"即可。';
  }
  if (/502|503|504|Bad Gateway|Service Unavailable|Gateway Timeout/i.test(msg)) {
    return 'AI 中转服务暂时不可达 (5xx)。通常是 gpt-agent.cc 或上游 API 临时过载。点击下方"重试"可再次尝试。';
  }
  if (/401|403|Unauthorized|Forbidden/i.test(msg)) {
    return 'AI 认证失败。请检查 .env 中的 VITE_AI_KEY 是否正确。';
  }
  if (/429|rate.?limit/i.test(msg)) {
    return '触发速率限制。稍等 10-30 秒后再重试。';
  }
  if (/abort|timeout/i.test(msg)) {
    return '请求超时（>90s）。网络或上游慢，点击重试。';
  }
  return `AI 调用失败: ${msg.slice(0, 240)}`;
}
