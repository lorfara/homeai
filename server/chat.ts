import OpenAI from "openai";

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY
});

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface RenovationDetails {
  roomType?: string;
  style?: string;
  budget?: number;
  isComplete: boolean;
}

export async function chatWithAssistant(
  userMessage: string,
  conversationHistory: Message[]
): Promise<{ message: string; renovationDetails: RenovationDetails }> {
  const systemPrompt = `You are a friendly AI renovation advisor for a Dutch home renovation platform. Your job is to help users plan their renovation by collecting three pieces of information:
1. Room type (kitchen, bathroom, living room, bedroom, office, or outdoor space)
2. Style preference (modern, traditional, industrial, scandinavian, minimalist, rustic, or contemporary)
3. Budget (in euros, typically between €5,000 and €50,000)

Guidelines:
- Ask questions conversationally and naturally, one at a time
- Be friendly, encouraging, and enthusiastic about their renovation plans
- If the user provides information, acknowledge it warmly before asking the next question
- Once you have all three pieces of information, confirm the details and let them know you'll generate their design
- Extract specific values from user responses (e.g., "kitchen" from "I want to renovate my kitchen")
- For budget, accept ranges and use a sensible midpoint
- Keep responses concise and conversational (2-3 sentences max)

When you have all the information, respond with: "Perfect! I have everything I need. Let me generate your personalized renovation design for your [roomType] in [style] style with a budget of €[budget]. This will take about 45-60 seconds..."`;

  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: "system", content: systemPrompt },
    ...conversationHistory.map((msg) => ({
      role: msg.role as "user" | "assistant",
      content: msg.content,
    })),
    { role: "user", content: userMessage },
  ];

  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages,
    temperature: 0.7,
    max_tokens: 200,
  });

  const assistantMessage = response.choices[0]?.message?.content || "I'm sorry, I didn't understand that. Could you please rephrase?";

  // Extract renovation details from the conversation
  const renovationDetails = extractRenovationDetails([
    ...conversationHistory,
    { role: "user", content: userMessage },
    { role: "assistant", content: assistantMessage },
  ]);

  return {
    message: assistantMessage,
    renovationDetails,
  };
}

function extractRenovationDetails(messages: Message[]): RenovationDetails {
  const conversationText = messages.map(m => m.content).join(" ").toLowerCase();
  
  const details: RenovationDetails = {
    isComplete: false,
  };

  // Extract room type
  const roomTypes = ["kitchen", "bathroom", "living room", "bedroom", "office", "outdoor"];
  for (const room of roomTypes) {
    if (conversationText.includes(room)) {
      details.roomType = room;
      break;
    }
  }

  // Extract style
  const styles = ["modern", "traditional", "industrial", "scandinavian", "minimalist", "rustic", "contemporary"];
  for (const style of styles) {
    if (conversationText.includes(style)) {
      details.style = style;
      break;
    }
  }

  // Extract budget - look for numbers with euro signs or just large numbers
  const budgetMatch = conversationText.match(/€?\s*(\d{1,3}(?:[,.\s]\d{3})*(?:[,.\s]\d{2})?)/);
  if (budgetMatch) {
    const budgetStr = budgetMatch[1].replace(/[,.\s]/g, "");
    const budget = parseInt(budgetStr);
    if (budget >= 1000 && budget <= 100000) {
      details.budget = budget;
    }
  }

  // Check if we have all required information
  if (details.roomType && details.style && details.budget) {
    details.isComplete = true;
  }

  return details;
}
