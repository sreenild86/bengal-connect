import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import OpenAI from 'openai';

// WhatsApp export line patterns:
// [DD/MM/YYYY, HH:MM:SS] Name: Message   (iOS)
// DD/MM/YYYY, HH:MM - Name: Message      (Android)
// M/D/YY, HH:MM - Name: Message          (US Android)
const LINE_PATTERNS = [
  /^\[(\d{1,2}\/\d{1,2}\/\d{2,4}),\s*(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AP]M)?)\]\s*([^:]+?):\s*(.+)$/i,
  /^(\d{1,2}\/\d{1,2}\/\d{2,4}),\s*(\d{1,2}:\d{2}(?:\s*[AP]M)?)\s*-\s*([^:]+?):\s*(.+)$/i,
];

interface ParsedMessage {
  date: string;   // DD/MM/YYYY
  time: string;
  sender: string;
  text: string;
}

function parseMessage(line: string): ParsedMessage | null {
  for (const pattern of LINE_PATTERNS) {
    const m = line.match(pattern);
    if (m) {
      return { date: m[1], time: m[2], sender: m[3].trim(), text: m[4].trim() };
    }
  }
  return null;
}

function toDateObj(dateStr: string): Date | null {
  // Handles DD/MM/YYYY, D/M/YY, M/D/YY — we normalise to ISO
  const parts = dateStr.split('/');
  if (parts.length !== 3) return null;
  let [a, b, c] = parts.map(Number);
  // year
  const year = c < 100 ? 2000 + c : c;
  // Assume day/month/year (WhatsApp standard)
  return new Date(year, b - 1, a);
}

export default createEndpoint({
  description: 'Parse a WhatsApp chat export and stream an AI summary for a given date range (admin only)',
  authenticated: true,
  stream: true,
  inputSchema: z.object({
    chatText: z.string(),
    fromDate: z.string().optional(), // DD/MM/YYYY
    toDate: z.string().optional(),   // DD/MM/YYYY
    focus: z.string().optional(),    // optional focus prompt
  }),
  outputSchema: z.object({ summary: z.string(), messageCount: z.number(), dateRange: z.string() }),
  execute: async ({ input, context, stream }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Admin' && context.user.role !== 'Super Admin') throw new ZiteError({ code: 'FORBIDDEN', message: 'Admins only' });

    const lines = input.chatText.split('\n');
    const messages: ParsedMessage[] = [];
    let currentMsg: ParsedMessage | null = null;

    // Parse — handle multi-line messages
    for (const line of lines) {
      const parsed = parseMessage(line.trim());
      if (parsed) {
        if (currentMsg) messages.push(currentMsg);
        currentMsg = parsed;
      } else if (currentMsg && line.trim()) {
        currentMsg.text += ' ' + line.trim();
      }
    }
    if (currentMsg) messages.push(currentMsg);

    if (messages.length === 0) {
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'No recognisable WhatsApp messages found. Make sure you upload an exported .txt file.' });
    }

    // Filter by date range
    const fromDate = input.fromDate ? toDateObj(input.fromDate) : null;
    const toDate = input.toDate ? toDateObj(input.toDate) : null;
    if (toDate) toDate.setHours(23, 59, 59);

    const filtered = messages.filter(m => {
      const d = toDateObj(m.date);
      if (!d) return true;
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    });

    if (filtered.length === 0) {
      throw new ZiteError({ code: 'BAD_REQUEST', message: 'No messages found in the selected date range. Try a wider range.' });
    }

    // Determine actual date range in filtered messages
    const dates = filtered.map(m => m.date);
    const firstDate = dates[0];
    const lastDate = dates[dates.length - 1];
    const dateRange = firstDate === lastDate ? firstDate : `${firstDate} – ${lastDate}`;

    // Build condensed chat text for AI (cap at ~4000 lines to stay within token limits)
    const sample = filtered.length > 4000 ? filtered.slice(0, 4000) : filtered;
    const chatBlock = sample
      .map(m => `[${m.date} ${m.time}] ${m.sender}: ${m.text}`)
      .join('\n');

    const focusNote = input.focus?.trim()
      ? `\n\nFocus specifically on: ${input.focus}`
      : '';

    const systemPrompt = `You are a community assistant for "Bongo Buddies in Bengaluru" — a Bengali cultural community. 
You will be given exported WhatsApp group chat messages. Your job is to produce a clear, well-structured summary.

Format your response with these sections (use markdown headers):
## 📊 Overview
Brief stats: date range, number of participants, total messages, activity level.

## 🔥 Key Topics Discussed
Bullet points of the main subjects/threads discussed.

## 📢 Important Announcements
Any event announcements, reminders, or community notices shared.

## 😄 Highlights & Mood
Funny moments, popular reactions, general vibe of the group during this period.

## ✅ Action Items & Follow-ups
Any tasks, decisions, or things that need follow-up.${focusNote}

Keep it concise and use simple language. Write in English.`;

    const client = new OpenAI({ apiKey: process.env.ZITE_OPENAI_ACCESS_TOKEN });

    const completionStream = await client.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `Here are the WhatsApp group messages (${filtered.length} messages, ${dateRange}):\n\n${chatBlock}` },
      ],
      stream: true,
      max_tokens: 1500,
    });

    let summary = '';
    for await (const chunk of completionStream) {
      const content = chunk.choices[0]?.delta?.content ?? '';
      if (content) {
        summary += content;
        await stream.write(content);
      }
    }

    return { summary, messageCount: filtered.length, dateRange };
  },
});
