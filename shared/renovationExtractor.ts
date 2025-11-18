interface Message {
  role: "user" | "assistant";
  content: string;
}

export interface RenovationDetails {
  roomType?: string;
  style?: string;
  budget?: number;
  isComplete: boolean;
}

export function extractRenovationDetails(messages: Message[]): RenovationDetails {
  const details: RenovationDetails = {
    isComplete: false,
  };

  // Process messages in REVERSE order to prioritize most recent information
  const reversedMessages = [...messages].reverse();
  
  // Extract room type (most recent mention)
  const roomTypes = ["kitchen", "bathroom", "living room", "bedroom", "office", "outdoor"];
  for (const message of reversedMessages) {
    const content = message.content.toLowerCase();
    for (const room of roomTypes) {
      if (content.includes(room)) {
        details.roomType = room;
        break;
      }
    }
    if (details.roomType) break;
  }

  // Extract style (most recent mention)
  const styles = ["modern", "traditional", "industrial", "scandinavian", "minimalist", "rustic", "contemporary"];
  for (const message of reversedMessages) {
    const content = message.content.toLowerCase();
    for (const style of styles) {
      if (content.includes(style)) {
        details.style = style;
        break;
      }
    }
    if (details.style) break;
  }

  // Extract budget (most recent mention from USER messages only)
  // Matches formats like: €15000, 15000, 15.000, 15 000, €15.000
  for (const message of reversedMessages) {
    // Only extract budget from user messages to avoid picking up assistant's example ranges
    if (message.role !== "user") continue;
    
    const content = message.content.toLowerCase();
    const budgetMatch = content.match(/€?\s*(\d{1,3}(?:[,.\s]\d{3})*(?:[,.\s]\d{2})?)/);
    if (budgetMatch) {
      const budgetStr = budgetMatch[1].replace(/[,.\s]/g, "");
      const budget = parseInt(budgetStr);
      if (budget >= 1000 && budget <= 100000) {
        details.budget = budget;
        break;
      }
    }
  }

  // Check if we have all required information
  if (details.roomType && details.style && details.budget) {
    details.isComplete = true;
  }

  return details;
}
