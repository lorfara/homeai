import { useState, useRef, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Loader2, Send, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { extractRenovationDetails } from "@shared/renovationExtractor";

interface Message {
  role: "user" | "assistant";
  content: string;
  imageUrl?: string;
  costBreakdown?: {
    total: number;
    labor: number;
    materials: number;
    breakdown: Record<string, number>;
  };
}

interface ChatResponse {
  message: string;
  designImageUrl?: string;
  estimatedCost?: number;
  costBreakdown?: {
    total: number;
    labor: number;
    materials: number;
    breakdown: Record<string, number>;
  };
  askingForConfirmation?: boolean;
}

export default function Chat() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "Hi! I'm your AI renovation advisor. I'll help you plan your home renovation project. Let's start with a simple question: Which room would you like to renovate?",
    },
  ]);
  const [input, setInput] = useState("");
  const [isGeneratingDesign, setIsGeneratingDesign] = useState(false);
  const [waitingForConfirmation, setWaitingForConfirmation] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const chatMutation = useMutation({
    mutationFn: async ({ userMessage, shouldGenerate }: { userMessage: string; shouldGenerate: boolean }): Promise<ChatResponse> => {
      // Only trigger design generation if explicitly requested via button
      if (shouldGenerate) {
        setIsGeneratingDesign(true);
      }

      const response = await apiRequest("POST", "/api/chat", {
        message: userMessage,
        conversationHistory: messages,
        isRespondingToConfirmation: shouldGenerate,
      });
      return await response.json();
    },
    onSuccess: (data) => {
      setIsGeneratingDesign(false);
      const assistantMessage: Message = {
        role: "assistant",
        content: data.message,
        imageUrl: data.designImageUrl,
        costBreakdown: data.costBreakdown,
      };
      setMessages((prev) => [...prev, assistantMessage]);
      
      // Update confirmation state based on backend response
      setWaitingForConfirmation(data.askingForConfirmation || false);
    },
    onError: (error: any) => {
      setIsGeneratingDesign(false);
      setWaitingForConfirmation(false);
      toast({
        title: "Error",
        description: error.message || "Failed to send message. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || chatMutation.isPending) return;

    const userMessage: Message = {
      role: "user",
      content: input.trim(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setWaitingForConfirmation(false); // Reset confirmation state when user sends regular message
    chatMutation.mutate({ userMessage: input.trim(), shouldGenerate: false });
  };

  const handleGenerateDesign = () => {
    if (chatMutation.isPending) return;

    const confirmMessage: Message = {
      role: "user",
      content: "Yes, generate the design",
    };

    setMessages((prev) => [...prev, confirmMessage]);
    setWaitingForConfirmation(false);
    chatMutation.mutate({ userMessage: "Yes, generate the design", shouldGenerate: true });
  };

  return (
    <div className="flex flex-col h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-semibold">AI Renovation Advisor</h1>
            <p className="text-sm text-muted-foreground">Chat with AI to plan your renovation</p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
          {messages.map((message, index) => (
            <div
              key={index}
              className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}
              data-testid={`message-${message.role}-${index}`}
            >
              {message.role === "assistant" && (
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Sparkles className="w-4 h-4 text-primary" />
                </div>
              )}
              <div className={`flex flex-col gap-3 max-w-[80%]`}>
                <Card
                  className={`p-4 ${
                    message.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-card"
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                </Card>

                {message.imageUrl && (
                  <Card className="p-4">
                    <img
                      src={message.imageUrl}
                      alt="Generated renovation design"
                      className="w-full rounded-lg"
                      data-testid="img-chat-generated-design"
                    />
                  </Card>
                )}

                {message.costBreakdown && (
                  <Card className="p-4">
                    <h3 className="font-semibold mb-3">Cost Breakdown</h3>
                    <div className="space-y-2">
                      <div className="flex justify-between text-lg font-bold border-b pb-2">
                        <span>Total Estimated Cost</span>
                        <span data-testid="text-chat-estimated-cost">
                          €{message.costBreakdown.total?.toLocaleString() || "0"}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm text-muted-foreground">
                        <span>Labor</span>
                        <span>€{message.costBreakdown.labor?.toLocaleString() || "0"}</span>
                      </div>
                      <div className="flex justify-between text-sm text-muted-foreground">
                        <span>Materials</span>
                        <span>€{message.costBreakdown.materials?.toLocaleString() || "0"}</span>
                      </div>
                      {message.costBreakdown.breakdown && (
                        <div className="mt-4 pt-3 border-t">
                          <p className="text-sm font-medium mb-2">Detailed Breakdown</p>
                          {Object.entries(message.costBreakdown.breakdown).map(([item, cost]) => (
                            <div key={item} className="flex justify-between text-sm">
                              <span className="capitalize">{item}</span>
                              <span>€{(cost as number)?.toLocaleString() || "0"}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </Card>
                )}
              </div>
              {message.role === "user" && (
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-medium">You</span>
                </div>
              )}
            </div>
          ))}

          {chatMutation.isPending && (
            <div className="flex gap-3 justify-start" data-testid="loading-indicator">
              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Sparkles className="w-4 h-4 text-primary" />
              </div>
              <Card className="p-4 bg-card">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="text-sm text-muted-foreground">
                      {isGeneratingDesign 
                        ? "Generating your AI design..."
                        : "Thinking..."}
                    </span>
                  </div>
                  {isGeneratingDesign && (
                    <p className="text-xs text-muted-foreground">
                      This may take 45-60 seconds. Creating your personalized renovation visualization...
                    </p>
                  )}
                </div>
              </Card>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input */}
      <div className="border-t bg-card">
        <div className="max-w-4xl mx-auto px-4 py-4">
          {waitingForConfirmation && !chatMutation.isPending ? (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground text-center">
                Ready to generate your design? This will take about 45-60 seconds.
              </p>
              <div className="flex gap-2 justify-center">
                <Button
                  onClick={handleGenerateDesign}
                  size="lg"
                  className="gap-2"
                  data-testid="button-generate-design"
                >
                  <Sparkles className="w-4 h-4" />
                  Generate Design
                </Button>
                <Button
                  onClick={() => setWaitingForConfirmation(false)}
                  variant="outline"
                  size="lg"
                  data-testid="button-modify-details"
                >
                  Modify Details
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex gap-2">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type your message..."
                disabled={chatMutation.isPending}
                className="flex-1"
                data-testid="input-chat-message"
              />
              <Button
                type="submit"
                disabled={!input.trim() || chatMutation.isPending}
                data-testid="button-send-message"
              >
                <Send className="w-4 h-4" />
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
