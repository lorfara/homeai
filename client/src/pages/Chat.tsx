import { useState, useRef, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Loader2, Send, Sparkles, Upload, X, ImageIcon } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { extractRenovationDetails } from "@shared/renovationExtractor";

interface DesignOption {
  imageUrl: string;
  conceptName: string;
  narrative: string;
}

interface Message {
  role: "user" | "assistant";
  content: string;
  imageUrl?: string;
  designs?: DesignOption[];
  costBreakdown?: {
    total: number;
    labor: number;
    materials: number;
    breakdown: Record<string, number>;
  };
  jobId?: string;
  jobStatus?: 'pending' | 'analyzing' | 'generating' | 'completed' | 'failed';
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
  const [waitingForImages, setWaitingForImages] = useState(false);
  const [inspirationImages, setInspirationImages] = useState<string[]>([]);
  const [kitchenPhoto, setKitchenPhoto] = useState<string>("");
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
      
      // If we have all info but no images yet, show image upload UI
      if (data.askingForConfirmation && !kitchenPhoto && inspirationImages.length === 0) {
        setWaitingForImages(true);
        setWaitingForConfirmation(false);
      } else {
        setWaitingForConfirmation(data.askingForConfirmation || false);
      }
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

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'inspiration' | 'kitchen') => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Please upload an image smaller than 5MB",
        variant: "destructive",
      });
      return;
    }

    // Convert to base64
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      
      if (type === 'inspiration') {
        setInspirationImages(prev => [...prev, base64String]);
      } else {
        setKitchenPhoto(base64String);
      }
    };
    reader.readAsDataURL(file);
  };

  const removeInspirationImage = (index: number) => {
    setInspirationImages(prev => prev.filter((_, i) => i !== index));
  };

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
    setWaitingForImages(false);
    chatMutation.mutate({ userMessage: input.trim(), shouldGenerate: false });
  };

  const handleContinueToConfirmation = () => {
    setWaitingForImages(false);
    setWaitingForConfirmation(true);
  };

  const handleGenerateDesign = async () => {
    if (chatMutation.isPending) return;

    // Extract renovation details from conversation
    const details = extractRenovationDetails(messages);
    if (!details.roomType || !details.style || !details.budget) {
      toast({
        title: "Missing Information",
        description: "Please provide room type, style, and budget first.",
        variant: "destructive",
      });
      return;
    }

    const confirmMessage: Message = {
      role: "user",
      content: kitchenPhoto 
        ? "Yes, generate designs based on my photos" 
        : "Yes, generate the designs",
    };

    setMessages((prev) => [...prev, confirmMessage]);
    setWaitingForConfirmation(false);
    setIsGeneratingDesign(true);

    try {
      // Create design request with images
      const response = await apiRequest("POST", "/api/design-requests", {
        roomType: details.roomType,
        style: details.style,
        budget: details.budget,
        kitchenPhoto,
        inspirationImages,
      });

      const data = await response.json();
      
      if (!data.success || !data.jobId) {
        throw new Error(data.error || "Failed to create design request");
      }

      // Add a status message
      const statusMessage: Message = {
        role: "assistant",
        content: kitchenPhoto
          ? "Perfect! I'm analyzing your photos and creating 3 personalized design options. This will take about 2-3 minutes..."
          : "Great! I'm generating 3 design options for you. This will take about 2-3 minutes...",
        jobId: data.jobId,
        jobStatus: 'pending',
      };

      setMessages((prev) => [...prev, statusMessage]);

      // Start polling for job completion
      pollJobStatus(data.jobId);
    } catch (error: any) {
      setIsGeneratingDesign(false);
      toast({
        title: "Error",
        description: error.message || "Failed to start design generation",
        variant: "destructive",
      });
    }
  };

  const pollJobStatus = async (jobId: string) => {
    const maxAttempts = 120; // 2 minutes max (2 seconds per poll)
    let attempts = 0;

    const poll = async () => {
      try {
        const response = await apiRequest("GET", `/api/design-requests/${jobId}`, {});
        const data = await response.json();

        if (!data.success) {
          throw new Error(data.error || "Failed to fetch job status");
        }

        const job = data.job;

        // Update the message with current status
        setMessages((prev) =>
          prev.map((msg) =>
            msg.jobId === jobId
              ? { ...msg, jobStatus: job.status }
              : msg
          )
        );

        if (job.status === 'completed') {
          setIsGeneratingDesign(false);
          
          // Update message with results
          setMessages((prev) =>
            prev.map((msg) =>
              msg.jobId === jobId
                ? {
                    ...msg,
                    content: "Here are your 3 personalized design options! Each offers a unique interpretation of your style.",
                    designs: job.results?.designs || [],
                    costBreakdown: job.results?.costBreakdown,
                    jobStatus: 'completed',
                  }
                : msg
            )
          );
        } else if (job.status === 'failed') {
          setIsGeneratingDesign(false);
          
          // Update message to show failure
          setMessages((prev) =>
            prev.map((msg) =>
              msg.jobId === jobId
                ? {
                    ...msg,
                    content: "Sorry, I encountered an error while generating your designs. Please try again or contact support if the issue persists.",
                    jobStatus: 'failed',
                  }
                : msg
            )
          );
          
          toast({
            title: "Generation Failed",
            description: job.error || "Failed to generate designs",
            variant: "destructive",
          });
        } else if (attempts < maxAttempts) {
          attempts++;
          setTimeout(poll, 2000); // Poll every 2 seconds
        } else {
          setIsGeneratingDesign(false);
          toast({
            title: "Timeout",
            description: "Design generation is taking longer than expected. Please try again.",
            variant: "destructive",
          });
        }
      } catch (error: any) {
        setIsGeneratingDesign(false);
        toast({
          title: "Error",
          description: error.message || "Failed to check job status",
          variant: "destructive",
        });
      }
    };

    poll();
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

                {message.designs && message.designs.length > 0 && (
                  <div className="space-y-4">
                    {message.designs.map((design, designIndex) => (
                      <Card key={designIndex} className="overflow-hidden" data-testid={`design-option-${designIndex}`}>
                        <div className="p-4 bg-muted/50 border-b">
                          <h3 className="font-semibold text-lg">{design.conceptName}</h3>
                        </div>
                        <div className="p-4">
                          <img
                            src={design.imageUrl}
                            alt={design.conceptName}
                            className="w-full rounded-lg mb-3"
                            data-testid={`img-design-${designIndex}`}
                          />
                          <p className="text-sm text-muted-foreground leading-relaxed">
                            {design.narrative}
                          </p>
                        </div>
                      </Card>
                    ))}
                  </div>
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
                      This may take 2-3 minutes. Analyzing your photos and creating 3 personalized design options...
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
          {waitingForImages && !chatMutation.isPending ? (
            <div className="flex flex-col gap-4">
              <div className="text-center">
                <h3 className="font-semibold mb-2">Upload Images for Better Design</h3>
                <p className="text-sm text-muted-foreground">
                  Add photos of your current space and design inspiration to get 3 personalized design options
                </p>
              </div>
              
              {/* Kitchen Photo Upload */}
              <Card className="p-4">
                <div className="flex items-center gap-2 mb-3">
                  <ImageIcon className="w-5 h-5 text-primary" />
                  <h4 className="font-medium">Your Current Space</h4>
                  <span className="text-xs text-muted-foreground">(Required)</span>
                </div>
                {kitchenPhoto ? (
                  <div className="relative">
                    <img
                      src={kitchenPhoto}
                      alt="Your kitchen"
                      className="w-full h-48 object-cover rounded-md"
                      data-testid="img-uploaded-kitchen-photo"
                    />
                    <Button
                      size="sm"
                      variant="destructive"
                      className="absolute top-2 right-2"
                      onClick={() => setKitchenPhoto("")}
                      data-testid="button-remove-kitchen-photo"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center gap-2 p-8 border-2 border-dashed rounded-md cursor-pointer hover-elevate">
                    <Upload className="w-8 h-8 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">Click to upload a photo of your space</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, 'kitchen')}
                      data-testid="input-upload-kitchen-photo"
                    />
                  </label>
                )}
              </Card>

              {/* Inspiration Images Upload */}
              <Card className="p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="w-5 h-5 text-primary" />
                  <h4 className="font-medium">Design Inspiration</h4>
                  <span className="text-xs text-muted-foreground">(Optional - up to 3)</span>
                </div>
                <div className="grid grid-cols-3 gap-3 mb-3">
                  {inspirationImages.map((img, idx) => (
                    <div key={idx} className="relative">
                      <img
                        src={img}
                        alt={`Inspiration ${idx + 1}`}
                        className="w-full h-32 object-cover rounded-md"
                        data-testid={`img-inspiration-${idx}`}
                      />
                      <Button
                        size="sm"
                        variant="destructive"
                        className="absolute top-1 right-1"
                        onClick={() => removeInspirationImage(idx)}
                        data-testid={`button-remove-inspiration-${idx}`}
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  ))}
                </div>
                {inspirationImages.length < 3 && (
                  <label className="flex flex-col items-center gap-2 p-6 border-2 border-dashed rounded-md cursor-pointer hover-elevate">
                    <Upload className="w-6 h-6 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">Add inspiration image</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, 'inspiration')}
                      data-testid="input-upload-inspiration"
                    />
                  </label>
                )}
              </Card>

              <div className="flex gap-2 justify-center">
                <Button
                  onClick={handleContinueToConfirmation}
                  size="lg"
                  disabled={!kitchenPhoto}
                  data-testid="button-continue-to-confirmation"
                >
                  Continue to Generate
                </Button>
                <Button
                  onClick={() => {
                    setWaitingForImages(false);
                    setWaitingForConfirmation(true);
                  }}
                  variant="outline"
                  size="lg"
                  data-testid="button-skip-images"
                >
                  Skip Images
                </Button>
              </div>
            </div>
          ) : waitingForConfirmation && !chatMutation.isPending ? (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground text-center">
                Ready to generate your design? This will create 3 personalized options{kitchenPhoto ? " based on your photos" : ""}.
              </p>
              <div className="flex gap-2 justify-center">
                <Button
                  onClick={handleGenerateDesign}
                  size="lg"
                  className="gap-2"
                  data-testid="button-generate-design"
                >
                  <Sparkles className="w-4 h-4" />
                  Generate 3 Designs
                </Button>
                <Button
                  onClick={() => {
                    setWaitingForConfirmation(false);
                    setWaitingForImages(true);
                  }}
                  variant="outline"
                  size="lg"
                  data-testid="button-modify-details"
                >
                  {kitchenPhoto ? "Change Images" : "Modify Details"}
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
