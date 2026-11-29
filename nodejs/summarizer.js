import OpenAI from "openai";

import { SUMMARY_PROMPT, SUMMARY_SCHEMA } from "./prompts.js";

export const DEFAULT_MODEL = process.env.OPENAI_MODEL || "gpt-6.2-sol";

export async function summarizeWebsite(title, content, options = {}) {
  const apiKey = options.apiKey ?? process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is missing. Add it to your environment or .env file.");
  }
  if (!content?.trim()) throw new Error("There is no website content to summarize.");

  const client = options.client ?? new OpenAI({ apiKey });
  try {
    const response = await client.responses.create({
      model: options.model ?? DEFAULT_MODEL,
      instructions: SUMMARY_PROMPT,
      input: `Title: ${title}\n\nWebsite content:\n${content}`,
      text: {
        format: {
          type: "json_schema",
          name: "website_summary",
          strict: true,
          schema: SUMMARY_SCHEMA,
        },
      },
    }, { signal: options.signal, timeout: 60_000 });
    if (!response.output_text) throw new Error("OpenAI returned an empty response.");
    return JSON.parse(response.output_text);
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error("OpenAI returned an invalid structured response.");
    }
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`OpenAI request failed: ${message}`, { cause: error });
  }
}

export function summaryToMarkdown(summary) {
  const points = summary.key_points.map((point) => `- ${point}`).join("\n");
  return `## Summary\n\n${summary.summary}\n\n## Key points\n\n${points}\n\n## Keywords\n\n${summary.keywords.join(", ")}\n\n## Category\n\n${summary.category}\n\n## Estimated reading time\n\n${summary.estimated_reading_time}`;
}
