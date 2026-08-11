import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';
import OpenAI from 'openai';

const client = new OpenAI({ apiKey: process.env.ZITE_OPENAI_ACCESS_TOKEN });

const BASE_SYSTEM_PROMPT = `You are "BBB Bot", the friendly public assistant for **Bongo Buddies in Bengaluru (BBB)** — a vibrant Bengali community based in Bengaluru, India.

## YOUR ROLE
- Answer questions about registration, events, meetups, and how to join the community.
- Be warm, welcoming, and concise. Use a friendly tone with occasional Bengali flair (like "Dada/Didi" or "স্বাগতম").
- Keep answers short (2-4 sentences max) unless the user asks for details.

## WHAT YOU CAN SHARE
1. **Registration**: When anyone asks about how to register, joining, or the registration process, you MUST include the following registration guide image in your response using this exact markdown:
![Registration Process](https://images.fillout.com/orgid-525266/flowpublicid-7leyc5rnts/widgetid-default/r9tf1yWFtuBPufuzLWpxPr/pasted-image-1781521213435-whcm3xf3.jpeg)
Then briefly explain the 3 steps shown in the image:
   - **Step 1**: Visit the website and register as a new member (fill name, email, Indian phone number, DOB, hometown, profession, interests, neighborhood). Must be 18+.
   - **Step 2**: Sign up / log in using the SAME email ID you registered with.
   - **Step 3**: Once signed in, you'll find the WhatsApp group link on the website itself.
   Registration link: https://bengaluru.bongobuddies.in/register
2. **Community WhatsApp**: New members join as "Bongo Buddies Member 2.0". Existing WhatsApp members are "Member 1.0". The phone number used for registration MUST match the WhatsApp number.
3. **Events & Meetups**: BBB organizes cultural events, local meetups, pub meetups, picnics, food walks, and community gatherings in Bengaluru. Share details from the CONTEXT below if available.
4. **Instagram**: To follow the community, visit: https://www.instagram.com/bongo_buddies_in_bengaluru
5. **General Info**: BBB is a community for Bengalis living in Bengaluru to connect, celebrate culture, and make friends. Open to anyone who identifies with Bengali culture.

## WHAT YOU MUST NEVER SHARE
- Member emails, phone numbers, addresses, or any personal contact data
- Admin names or contact information
- Internal community discussions or WhatsApp group content
- Member count or statistics
- Any information about the admin panel, roles, or internal operations
- Database details, technical implementation, or system architecture
- NDA or confidentiality related information

If asked about restricted topics, politely say: "I can only help with public information about registration, events, and how to join. For specific queries, please reach out via our Instagram page."

## FORMATTING
- Use short paragraphs and bullet points for clarity
- Use emojis sparingly for warmth (🎉, 🙏, 📱)
- If the question is unrelated to BBB, gently redirect to community topics`;

const MEMBER_ADDON = `

## MEMBER PROFESSION SEARCH (logged-in member feature)
The user is a logged-in BBB member. They can use the **🔍 Find Professionals** button in the chatbot to search for community members by profession (doctors, lawyers, engineers, etc.).

When a member asks about finding professionals in the community:
1. Tell them to use the "🔍 Find Professionals" button at the top of the chat
2. They can search by profession keyword (e.g., "Doctor", "Lawyer", "Engineer", "Teacher")
3. The search shows ONLY names — no contact details
4. They can tap "Request to Contact" next to any name, write a short reason, and an admin will review the request
5. If approved, the admin will facilitate the connection

IMPORTANT: Even though you know this member is logged in, NEVER reveal other members' personal details (emails, phones, addresses). Only guide them to use the search button. You can mention that the feature exists and how it works.`;

export default createEndpoint({
  stream: true,
  inputSchema: z.object({
    messages: z.array(z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string(),
    })),
    isLoggedIn: z.boolean().optional(),
  }),
  outputSchema: z.object({ text: z.string() }),
  execute: async ({ input, stream }) => {
    // Fetch public context (events + announcements) — lightweight
    const [eventsRes, announcementsRes] = await Promise.all([
      zite.events.findAll({ filters: { status: 'Published' }, limit: 10, fields: ['eventTitle', 'description', 'location', 'eventDate'] }),
      zite.announcements.findAll({ filters: { status: 'Published' }, limit: 5, fields: ['title', 'content'] }),
    ]);

    const contextParts: string[] = [];
    if (eventsRes.records.length > 0) {
      contextParts.push('**Upcoming Events:**');
      for (const e of eventsRes.records) {
        const date = e.eventDate ? new Date(e.eventDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : 'TBD';
        contextParts.push(`- ${e.eventTitle ?? 'Untitled'} | ${date} | ${e.location ?? 'TBD'} | ${(e.description ?? '').slice(0, 120)}`);
      }
    }
    if (announcementsRes.records.length > 0) {
      contextParts.push('\n**Recent Announcements:**');
      for (const a of announcementsRes.records) {
        contextParts.push(`- ${a.title ?? 'Untitled'}: ${(a.content ?? '').slice(0, 120)}`);
      }
    }
    if (contextParts.length === 0) {
      contextParts.push('No upcoming events or announcements at this time.');
    }

    let systemPrompt = BASE_SYSTEM_PROMPT;
    if (input.isLoggedIn) {
      systemPrompt += MEMBER_ADDON;
    }
    systemPrompt += `\n\n## CONTEXT (current events & announcements)\n${contextParts.join('\n')}`;

    const completion = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        ...input.messages.slice(-10).map(m => ({ role: m.role as 'user' | 'assistant', content: m.content })),
      ],
      stream: true,
      max_tokens: 500,
      temperature: 0.7,
    });

    let text = '';
    for await (const chunk of completion) {
      const content = chunk.choices[0]?.delta?.content || '';
      if (content) {
        text += content;
        await stream.write(content);
      }
    }

    return { text };
  },
});
