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
  // Requires explicit currency OR budget keyword context to avoid matching years, addresses, etc.
  for (const message of reversedMessages) {
    // Only extract budget from user messages to avoid picking up assistant's example ranges
    if (message.role !== "user") continue;
    
    const content = message.content.toLowerCase();
    
    // First try: Match numbers with explicit indicators
    // - Currency: $25000, 25000 dollars, 25000$
    // - Budget keywords: "budget is 25000", "my budget: 25000", "cost is 25000", "spend 25000"
    const explicitBudgetMatch = content.match(/(?:\$\s*(\d{1,}(?:[,.\s]\d{3})*(?:[,.\s]\d{2})?)|(\d{1,}(?:[,.\s]\d{3})*(?:[,.\s]\d{2})?)\s*(?:dollars?|\$)|(?:budget|cost|spend)[\s:]+(?:is|of)?\s*(\d{1,}(?:[,.\s]\d{3})*(?:[,.\s]\d{2})?)|(\d{1,}(?:[,.\s]\d{3})*(?:[,.\s]\d{2})?)\s+(?:budget|cost))/);
    if (explicitBudgetMatch) {
      // Extract the matched number from whichever group matched
      const budgetStr = (explicitBudgetMatch[1] || explicitBudgetMatch[2] || explicitBudgetMatch[3] || explicitBudgetMatch[4]).replace(/[,.\s]/g, "");
      const budget = parseInt(budgetStr);
      if (budget >= 1000 && budget <= 100000) {
        details.budget = budget;
        break;
      }
    }
    
    // Second try: If message is mostly just a number (like "25000" or "25,000"),
    // treat it as a budget since user is likely responding to a budget question
    const plainNumberMatch = content.match(/^\s*(\d{1,}(?:[,.\s]\d{3})*)\s*$/);
    if (plainNumberMatch) {
      const budgetStr = plainNumberMatch[1].replace(/[,.\s]/g, "");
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
