import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { tavily } from "@tavily/core";
import { neon } from "@neondatabase/serverless";
import * as cheerio from "cheerio";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const tvly = tavily({ apiKey: process.env.TAVILY_API_KEY });
const sql = neon(process.env.DATABASE_URL!);

const SEARCH_QUERIES = [
  "NATO DIANA 2026 cohort open applications deadline 2026",
  "European Defence Fund 2026 open call apply now",
  "defense innovation grant open 2026 deadline",
  "EIC accelerator defense 2026 open call",
  "NATO innovation fund 2026 apply open",
  "military technology competition 2026 open registration",
  "defense startup grant Europe 2026 currently open",
  "subsea autonomous systems funding 2026 open call",
];

export async function POST() {
  try {
    const results: any[] = [];

    for (const query of SEARCH_QUERIES) {
      const response = await tvly.search(query, {
        maxResults: 3,
        includeAnswer: false,
        days: 90,
      });
      results.push(...response.results);
    }

    const unique = results.filter(
      (r, i, self) => i === self.findIndex((t) => t.url === r.url)
    );

    const saved = [];

    for (const result of unique.slice(0, 15)) {
      let fullContent = result.content;
      try {
        const pageRes = await fetch(result.url, { signal: AbortSignal.timeout(5000) });
        const html = await pageRes.text();
        const $ = cheerio.load(html);
        $("script, style, nav, footer, header").remove();
        fullContent = $("body").text().replace(/\s+/g, " ").slice(0, 3000);
      } catch {
        fullContent = result.content;
      }
      const prompt = `
You are a defense funding analyst. Today's date is May 2, 2026.

A Belgian electromechanical engineering student (4th year) is looking for grants, competitions, and funded programs to apply to. She specializes in: autonomous underwater vehicles, submarine systems, embedded hardware, ESP32, LoRa, defense tech, naval systems.

Here is an opportunity:
Title: ${result.title}
URL: ${result.url}
Description: ${fullContent}

FIRST: Look for any registration deadline, application deadline, closing date, or "closes" date mentioned anywhere in the title or description.
- If you find a deadline and it is before May 2, 2026, the score MUST be 0. No exceptions.
- If the words "closed", "ended", "expired", "2025 cohort", "2024 cohort" appear anywhere, the score MUST be 0.
- If the deadline is after May 2, 2026 or no deadline is mentioned, score it 0-10 based on relevance to her profile.

SECOND: Write 2 sentences. If expired, say it is expired and why it was relevant. If open, explain why it matches her profile.

Reply in this exact JSON format, nothing else:
{"score": 7, "rationale": "your explanation here"}
      `;

      const message = await anthropic.messages.create({
        model: "claude-sonnet-4-6",
        max_tokens: 300,
        messages: [{ role: "user", content: prompt }],
      });

      const text =
        message.content[0].type === "text" ? message.content[0].text : "";

      let score = 0;
      let rationale = "";

      try {
        const clean = text.replace(/```json|```/g, "").trim();
        const parsed = JSON.parse(clean);
        score = parsed.score;
        rationale = parsed.rationale;
      } catch {
        rationale = text.replace(/```json|```/g, "").trim();
      }

      await sql`
        INSERT INTO opportunities (title, source, url, description, score, rationale)
        VALUES (${result.title}, ${"web"}, ${result.url}, ${result.content}, ${score}, ${rationale})
        ON CONFLICT DO NOTHING
      `;

      saved.push({ title: result.title, score, rationale, url: result.url });
    }

   const sorted = saved
      .filter((a) => a.score > 0)
      .sort((a, b) => b.score - a.score);
    return NextResponse.json({ success: true, opportunities: sorted });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
