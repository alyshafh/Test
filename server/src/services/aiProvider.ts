// Thin wrapper around an optional, configurable AI provider.
//
// The API key lives only in server-side environment variables and is
// never sent to the browser. If no key is configured, callers should
// fall back to the rule-based advisor output - this module simply
// reports whether it's usable and, if so, asks the provider to turn
// already-computed facts into plain-English narrative.
import type { AdvisorAnalysis } from './advisorEngine.js';

export function isAiProviderConfigured(): boolean {
  return Boolean(process.env.AI_API_KEY);
}

export function aiProviderName(): string | null {
  if (!isAiProviderConfigured()) return null;
  return process.env.AI_PROVIDER || 'openai-compatible';
}

interface EnrichedNarrative {
  summary: string[];
  risks: string[];
  opportunitiesForImprovement: string[];
  recommendedActions: string[];
  suggestedMarketingActivities: string[];
}

// Asks the configured AI provider to rewrite the rule-based narrative in a
// warmer, more natural voice - but strictly instructed to use only the
// facts/metrics it is given, and never invent figures. If the call fails
// for any reason, the caller should keep using the rule-based narrative.
export async function enrichWithAi(
  analysis: Pick<AdvisorAnalysis, 'facts' | 'metrics' | 'trends' | 'summary' | 'risks' | 'opportunitiesForImprovement' | 'recommendedActions' | 'suggestedMarketingActivities'>
): Promise<EnrichedNarrative> {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) {
    throw new Error('No AI provider is configured.');
  }
  const baseUrl = process.env.AI_BASE_URL || 'https://api.openai.com/v1';
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  const systemPrompt = `You are a business development advisor for a UK IT services company.
You will be given recorded business facts, calculated metrics and a draft rule-based analysis.
Rewrite the five sections (summary, risks, opportunitiesForImprovement, recommendedActions, suggestedMarketingActivities)
in a warmer, more specific tone, using ONLY the numbers and facts provided - never invent prospects,
revenue, meetings or trends that are not given to you. Reply with strict JSON only, matching this shape:
{"summary": string[], "risks": string[], "opportunitiesForImprovement": string[], "recommendedActions": string[], "suggestedMarketingActivities": string[]}`;

  const userPrompt = JSON.stringify({
    facts: analysis.facts,
    metrics: analysis.metrics,
    trends: analysis.trends,
    draftNarrative: {
      summary: analysis.summary,
      risks: analysis.risks,
      opportunitiesForImprovement: analysis.opportunitiesForImprovement,
      recommendedActions: analysis.recommendedActions,
      suggestedMarketingActivities: analysis.suggestedMarketingActivities,
    },
  });

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.4,
      response_format: { type: 'json_object' },
    }),
  });

  if (!response.ok) {
    throw new Error(`AI provider returned HTTP ${response.status}`);
  }
  const body = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = body.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('AI provider returned an empty response.');
  }
  const parsed = JSON.parse(content) as EnrichedNarrative;
  return parsed;
}
