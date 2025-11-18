import OpenAI from "openai";
import { extractRenovationDetails, type RenovationDetails } from "../shared/renovationExtractor";

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY
});

interface Message {
  role: "user" | "assistant";
  content: string;
}

export async function chatWithAssistant(
  userMessage: string,
  conversationHistory: Message[],
  isRespondingToConfirmation: boolean = false
): Promise<{ message: string; renovationDetails: RenovationDetails; readyToGenerate: boolean; askingForConfirmation: boolean }> {
  const systemPrompt = `You are a friendly AI renovation advisor for a Dutch home renovation platform. Your job is to help users plan their renovation by collecting three pieces of information:
1. Room type (kitchen, bathroom, living room, bedroom, office, or outdoor space)
2. Style preference (modern, traditional, industrial, scandinavian, minimalist, rustic, or contemporary)
3. Budget (in euros, typically between €5,000 and €50,000)

Guidelines:
- Ask questions conversationally and naturally, one at a time
- Be friendly, encouraging, and enthusiastic about their renovation plans
- If the user provides information, acknowledge it warmly before asking the next question
- Once you have all three pieces of information, summarize what you've collected and ask if they'd like you to generate their design
- Extract specific values from user responses (e.g., "kitchen" from "I want to renovate my kitchen")
- For budget, accept ranges and use a sensible midpoint
- Keep responses concise and conversational (2-3 sentences max)

When you have all the information, respond with something like: "Perfect! So we have a [roomType] renovation in [style] style with a budget of €[budget]. Would you like me to generate your personalized design visualization?"

DO NOT mention that generation will take 45-60 seconds unless the user has already confirmed they want to proceed.`;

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

  let assistantMessage = response.choices[0]?.message?.content || "I'm sorry, I didn't understand that. Could you please rephrase?";

  // Extract renovation details from the conversation
  const renovationDetails = extractRenovationDetails([
    ...conversationHistory,
    { role: "user", content: userMessage },
    { role: "assistant", content: assistantMessage },
  ]);

  // Determine if we should ask for confirmation
  // Show confirmation whenever we have complete info AND user isn't already confirming
  const shouldAskForConfirmation = renovationDetails.isComplete && !isRespondingToConfirmation;
  
  // If we just completed collecting all info, prompt for image upload
  if (shouldAskForConfirmation) {
    assistantMessage += "\n\nGreat! Now you can optionally upload photos to help me create more personalized designs. Would you like to add photos of your current space or design inspiration images?";
  }
  
  // Check if user is confirming generation
  const userIsDeclining = /\b(no|not|nope|wait|later|don't|cancel)\b/i.test(userMessage);
  const userConfirmedGeneration = isRespondingToConfirmation && !userIsDeclining;

  return {
    message: assistantMessage,
    renovationDetails,
    readyToGenerate: userConfirmedGeneration && renovationDetails.isComplete,
    askingForConfirmation: shouldAskForConfirmation,
  };
}
