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
  // Matches formats like: €15000, 15000, 15.000, 15 000, €15.000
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
