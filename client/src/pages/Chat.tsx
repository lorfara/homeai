import { useState, useRef, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Loader2, Send, Sparkles, Upload, X, ImageIcon, Save, FolderOpen, Pencil, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { extractRenovationDetails } from "@shared/renovationExtractor";
import { useAuth } from "@/hooks/useAuth";
import { useLocation } from "wouter";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

interface DesignOption {
  designId: string;
  imageUrl: string;
  conceptName: string;
  narrative: string;
  conceptPrompt: string;
  version: number;
  costBreakdown?: {
    total: number;
    labor: number;
    materials: number;
    breakdown: Record<string, number>;
  };
  modificationHistory?: Array<{
    adjustments: string;
    timestamp: string;
  }>;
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
  userBudget?: number;
  jobId?: string;
  jobStatus?: 'pending' | 'analyzing' | 'generating' | 'completed' | 'failed';
  showImageUpload?: boolean;
  showConfirmation?: boolean;
  confirmationDetails?: {
    roomType?: string;
    style?: string;
    budget?: number;
  };
  // Message-specific image state
  kitchenPhoto?: string;
  inspirationImages?: string[];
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
  const { user, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  // Get projectId from URL if present
  const urlParams = new URLSearchParams(window.location.search);
  const projectIdFromUrl = urlParams.get('projectId');

  const [currentProjectId, setCurrentProjectId] = useState<string | null>(projectIdFromUrl);
  const [projectName, setProjectName] = useState("");
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editedTitle, setEditedTitle] = useState("");
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "Hi! I'm your AI renovation advisor. I'll help you plan your home renovation project. Let's start with a simple question: Which room would you like to renovate?",
    },
  ]);
  const [input, setInput] = useState("");
  const [isGeneratingDesign, setIsGeneratingDesign] = useState(false);
  const [selectedDesign, setSelectedDesign] = useState<{
    jobId: string;
    designId: string;
    conceptName: string;
  } | null>(null);
  const [modificationInput, setModificationInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const pollTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const loadedProjectIdRef = useRef<string | null>(null);
  const urlProjectIdRef = useRef<string | null>(projectIdFromUrl);

  // Reset the loaded project ref only when navigating to a DIFFERENT project URL
  useEffect(() => {
    if (urlProjectIdRef.current !== projectIdFromUrl) {
      urlProjectIdRef.current = projectIdFromUrl;
      loadedProjectIdRef.current = null;
    }
  }, [projectIdFromUrl]);

  // Load project if projectId is in URL
  const { data: loadedProject } = useQuery({
    queryKey: ["/api/projects", projectIdFromUrl],
    queryFn: async () => {
      if (!projectIdFromUrl || !isAuthenticated) return null;
      const response = await fetch(`/api/projects/${projectIdFromUrl}`);
      if (!response.ok) throw new Error("Failed to load project");
      return response.json();
    },
    enabled: !!projectIdFromUrl && isAuthenticated,
    // Allow refetch on mount to ensure we always get latest data when navigating to a project
    refetchOnMount: true,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  // Load project data into state when available
  // Only reload messages when switching to a different project or when project data changes
  useEffect(() => {
    if (loadedProject?.success && loadedProject.project) {
      const project = loadedProject.project;
      
      // Load messages if:
      // 1. This is a different project than what we have loaded, OR
      // 2. The project data was refetched (e.g., after navigating back to an existing project)
      const isNewProject = loadedProjectIdRef.current !== project.id;
      const hasProjectMessages = project.messages && project.messages.length > 0;
      
      if (isNewProject || hasProjectMessages) {
        loadedProjectIdRef.current = project.id;
        setProjectName(project.name || "");
        setCurrentProjectId(project.id);

        // Reconstruct messages from saved data
        if (hasProjectMessages) {
          const reconstructedMessages: Message[] = project.messages.map((msg: any) => ({
            role: msg.role,
            content: msg.content,
            imageUrl: msg.imageUrl,
            designs: msg.designs,
            costBreakdown: msg.costBreakdown,
            userBudget: msg.userBudget,
            jobId: msg.jobId,
            jobStatus: msg.jobStatus,
            showImageUpload: msg.showImageUpload,
            showConfirmation: msg.showConfirmation,
            confirmationDetails: msg.confirmationDetails,
            kitchenPhoto: msg.kitchenPhoto,
            inspirationImages: msg.inspirationImages,
          }));
          setMessages(reconstructedMessages);
        }
      }
    }
  }, [loadedProject]);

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
    onSuccess: (data, { userMessage }) => {
      setIsGeneratingDesign(false);
      
      // Extract current details for confirmation UI
      const allMessages = [...messages, { role: "user" as const, content: userMessage }];
      const details = extractRenovationDetails(allMessages);
      
      const assistantMessage: Message = {
        role: "assistant",
        content: data.message,
        imageUrl: data.designImageUrl,
        costBreakdown: data.costBreakdown,
        showImageUpload: data.askingForConfirmation || false,
        confirmationDetails: details.isComplete ? {
          roomType: details.roomType,
          style: details.style,
          budget: details.budget,
        } : undefined,
      };
      
      setMessages((prev) => [...prev, assistantMessage]);
    },
    onError: (error: any) => {
      setIsGeneratingDesign(false);
      toast({
        title: "Error",
        description: error.message || "Failed to send message. Please try again.",
        variant: "destructive",
      });
    },
  });

  const regenerateMutation = useMutation({
    mutationFn: async ({ jobId, designId, adjustments, currentVersion }: { jobId: string; designId: string; adjustments: string; currentVersion: number }) => {
      const response = await apiRequest("POST", `/api/design-requests/${jobId}/designs/${designId}/regenerate`, {
        adjustments,
      });
      return await response.json();
    },
    onSuccess: (data, { jobId, designId, currentVersion }) => {
      toast({
        title: "Design modification started",
        description: "Your design is being regenerated with your requested changes...",
      });

      // Clear any existing polling
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      if (pollTimeoutRef.current) clearTimeout(pollTimeoutRef.current);

      // Poll for the updated design
      pollIntervalRef.current = setInterval(async () => {
        try {
          const response = await fetch(`/api/design-requests/${jobId}`);
          const jobData = await response.json();

          if (jobData.success && jobData.job.results) {
            // Find ALL designs with matching designId and get the latest version
            const matchingDesigns = jobData.job.results.designs.filter((d: DesignOption) => d.designId === designId);
            const updatedDesign = matchingDesigns.length > 0
              ? matchingDesigns.reduce((latest: DesignOption, current: DesignOption) => 
                  current.version > latest.version ? current : latest
                )
              : null;

            // Check if version has incremented from the baseline
            if (updatedDesign && updatedDesign.version > currentVersion) {
              if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
              if (pollTimeoutRef.current) clearTimeout(pollTimeoutRef.current);

              // Add a new message with the regenerated design
              const assistantMessage: Message = {
                role: "assistant",
                content: `Here's your modified ${updatedDesign.conceptName} design (Version ${updatedDesign.version}):`,
                designs: [updatedDesign],
                jobId,
              };

              setMessages((prev) => [...prev, assistantMessage]);
              setModificationInput("");
              
              toast({
                title: "Design updated",
                description: `Your ${updatedDesign.conceptName} design has been regenerated successfully!`,
              });
            }
          }
        } catch (error) {
          console.error("Error polling for updated design:", error);
        }
      }, 3000);

      // Clear interval after 2 minutes
      pollTimeoutRef.current = setTimeout(() => {
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        toast({
          title: "Timeout",
          description: "Design regeneration is taking longer than expected. Please refresh and check again.",
          variant: "destructive",
        });
      }, 120000);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to regenerate design. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Auto-save mutation (triggered after each interaction)
  const autoSaveMutation = useMutation({
    mutationFn: async (data: { messages: Message[]; projectName?: string }) => {
      if (!isAuthenticated) return null;

      const details = extractRenovationDetails(data.messages);

      if (currentProjectId) {
        // Update existing project
        const response = await apiRequest("PATCH", `/api/projects/${currentProjectId}`, {
          name: data.projectName || projectName || "Untitled Project",
          roomType: details.roomType || null,
          style: details.style || null,
          budget: details.budget || null,
          messages: data.messages,
        });
        return response.json();
      } else {
        // Create new project
        const response = await apiRequest("POST", "/api/projects", {
          name: data.projectName || projectName || "Untitled Project",
          roomType: details.roomType || null,
          style: details.style || null,
          budget: details.budget || null,
          messages: data.messages,
        });
        const result = await response.json();
        if (result.success) {
          setCurrentProjectId(result.project.id);
          // Update URL without refresh
          window.history.replaceState({}, '', `/chat?projectId=${result.project.id}`);
        }
        return result;
      }
    },
    onSuccess: (data) => {
      // DO NOT invalidate cache here - prevents infinite loop
      // Cache invalidation happens on manual save only
      // Auto-save just persists current state without refetching
    },
  });

  // Manual save mutation (triggered by save button)
  const manualSaveMutation = useMutation({
    mutationFn: async (data: { name: string }) => {
      if (!isAuthenticated) {
        throw new Error("You must be logged in to save projects");
      }

      const details = extractRenovationDetails(messages);

      if (currentProjectId) {
        const response = await apiRequest("PATCH", `/api/projects/${currentProjectId}`, {
          name: data.name,
          roomType: details.roomType || null,
          style: details.style || null,
          budget: details.budget || null,
          messages: messages,
        });
        return response.json();
      } else {
        const response = await apiRequest("POST", "/api/projects", {
          name: data.name,
          roomType: details.roomType || null,
          style: details.style || null,
          budget: details.budget || null,
          messages: messages,
        });
        const result = await response.json();
        if (result.success) {
          setCurrentProjectId(result.project.id);
          window.history.replaceState({}, '', `/chat?projectId=${result.project.id}`);
        }
        return result;
      }
    },
    onSuccess: (data) => {
      setShowSaveDialog(false);
      if (data.success) {
        setProjectName(data.project.name);
        toast({
          title: "Project saved",
          description: `Your project "${data.project.name}" has been saved successfully.`,
        });
        queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      }
    },
    onError: (error: any) => {
      toast({
        title: "Save failed",
        description: error.message || "Failed to save project. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Auto-save after message updates (debounced)
  useEffect(() => {
    if (messages.length > 1 && isAuthenticated) {
      const timer = setTimeout(() => {
        autoSaveMutation.mutate({ messages });
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [messages, isAuthenticated]);

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      if (pollTimeoutRef.current) clearTimeout(pollTimeoutRef.current);
    };
  }, []);

  const handleStartEditTitle = () => {
    setEditedTitle(projectName || "Untitled Project");
    setIsEditingTitle(true);
  };

  const handleSaveTitle = async () => {
    if (!editedTitle.trim() || !currentProjectId) {
      setIsEditingTitle(false);
      return;
    }

    setProjectName(editedTitle.trim());
    setIsEditingTitle(false);

    // Save the title immediately
    try {
      await apiRequest("PATCH", `/api/projects/${currentProjectId}`, {
        name: editedTitle.trim(),
      });
      toast({
        title: "Title updated",
        description: "Project title has been saved.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
    } catch (error: any) {
      toast({
        title: "Failed to update title",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleCancelEditTitle = () => {
    setIsEditingTitle(false);
    setEditedTitle("");
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'inspiration' | 'kitchen', messageIndex: number) => {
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
      
      // Update the specific message's images
      setMessages((prev) =>
        prev.map((msg, idx) => {
          if (idx !== messageIndex) return msg;
          
          if (type === 'inspiration') {
            return { 
              ...msg, 
              inspirationImages: [...(msg.inspirationImages ?? []), base64String] 
            };
          } else {
            return { ...msg, kitchenPhoto: base64String };
          }
        })
      );
    };
    reader.readAsDataURL(file);
  };

  const removeInspirationImage = (messageIndex: number, imageIndex: number) => {
    setMessages((prev) =>
      prev.map((msg, idx) =>
        idx === messageIndex
          ? { ...msg, inspirationImages: (msg.inspirationImages ?? []).filter((_, i) => i !== imageIndex) }
          : msg
      )
    );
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
    chatMutation.mutate({ userMessage: input.trim(), shouldGenerate: false });
  };

  const handleSkipImages = (messageIndex: number) => {
    // Update the message to show confirmation instead of image upload
    setMessages((prev) =>
      prev.map((msg, idx) =>
        idx === messageIndex
          ? { ...msg, showImageUpload: false, showConfirmation: true }
          : msg
      )
    );
  };

  const handleContinueToConfirmation = (messageIndex: number) => {
    // Update the message to show confirmation instead of image upload
    setMessages((prev) =>
      prev.map((msg, idx) =>
        idx === messageIndex
          ? { ...msg, showImageUpload: false, showConfirmation: true }
          : msg
      )
    );
  };

  const handleModifyDetails = (messageIndex: number) => {
    // Hide confirmation UI from this message
    setMessages((prev) =>
      prev.map((msg, idx) =>
        idx === messageIndex
          ? { ...msg, showConfirmation: false }
          : msg
      )
    );
  };

  const handleSelectDesign = (jobId: string, designId: string, conceptName: string) => {
    setSelectedDesign({ jobId, designId, conceptName });
    setModificationInput("");
  };

  const handleSubmitModification = () => {
    if (!selectedDesign || !modificationInput.trim() || regenerateMutation.isPending) return;

    // Find the LATEST version of the selected design across all messages
    const allMatchingDesigns = messages
      .flatMap(m => m.designs || [])
      .filter(d => d.designId === selectedDesign.designId);
    
    // Get the maximum version number (latest version)
    const currentVersion = allMatchingDesigns.length > 0
      ? Math.max(...allMatchingDesigns.map(d => d.version))
      : 1;

    regenerateMutation.mutate({
      jobId: selectedDesign.jobId,
      designId: selectedDesign.designId,
      adjustments: modificationInput.trim(),
      currentVersion,
    });
  };

  const handleGenerateDesign = async () => {
    if (chatMutation.isPending) return;

    // Find the most recent message with confirmation UI to get its images
    const confirmationMessage = [...messages].reverse().find(msg => msg.showConfirmation);
    if (!confirmationMessage) {
      toast({
        title: "Error",
        description: "No confirmation found. Please complete the conversation first.",
        variant: "destructive",
      });
      return;
    }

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

    // Get images from the confirmation message
    const kitchenPhoto = confirmationMessage.kitchenPhoto;
    const inspirationImages = confirmationMessage.inspirationImages ?? [];

    const confirmMessage: Message = {
      role: "user",
      content: kitchenPhoto 
        ? "Yes, generate designs based on my photos" 
        : "Yes, generate the designs",
    };

    setMessages((prev) => [...prev, confirmMessage]);
    setIsGeneratingDesign(true);

    try {
      // Create design request with images from confirmation message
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
        const response = await apiRequest("GET", `/api/design-requests/${jobId}`);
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
                    userBudget: job.results?.userBudget,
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
          <div className="flex-1">
            {isEditingTitle && currentProjectId ? (
              <div className="flex items-center gap-2">
                <Input
                  value={editedTitle}
                  onChange={(e) => setEditedTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveTitle();
                    if (e.key === 'Escape') handleCancelEditTitle();
                  }}
                  onBlur={handleSaveTitle}
                  autoFocus
                  className="text-lg font-semibold h-9"
                  data-testid="input-edit-title"
                />
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={handleSaveTitle}
                  data-testid="button-save-title"
                >
                  <Check className="w-4 h-4" />
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-semibold">
                  {projectName || "AI Renovation Advisor"}
                </h1>
                {currentProjectId && (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={handleStartEditTitle}
                    className="w-7 h-7"
                    data-testid="button-edit-title"
                  >
                    <Pencil className="w-3 h-3" />
                  </Button>
                )}
              </div>
            )}
            <p className="text-sm text-muted-foreground">
              {projectName ? "Your renovation project" : "Chat with AI to plan your renovation"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setLocation("/projects")}
                  data-testid="button-view-projects"
                >
                  <FolderOpen className="w-4 h-4 mr-2" />
                  Projects
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.location.href = "/api/logout"}
                  data-testid="button-logout"
                >
                  Logout
                </Button>
              </>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.location.href = "/api/login"}
                data-testid="button-login"
              >
                Login
              </Button>
            )}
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
                  <>
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                      {message.designs.map((design, designIndex) => {
                        const isSelected = selectedDesign?.designId === design.designId;
                        return (
                          <Card 
                            key={designIndex} 
                            className={`overflow-hidden flex flex-col ${isSelected ? 'ring-2 ring-primary' : ''}`} 
                            data-testid={`design-option-${designIndex}`}
                          >
                            <div className="p-3 bg-muted/50 border-b flex items-center justify-between gap-2">
                              <h3 className="font-semibold text-base">{design.conceptName}</h3>
                              {design.version && design.version > 1 && (
                                <span className="text-xs bg-primary/20 text-primary px-2 py-0.5 rounded" data-testid={`badge-version-${designIndex}`}>
                                  Version {design.version}
                                </span>
                              )}
                            </div>
                            <div className="p-3 flex-1 flex flex-col">
                              <img
                                src={design.imageUrl}
                                alt={design.conceptName}
                                className="w-full rounded-lg mb-3"
                                data-testid={`img-design-${designIndex}`}
                              />
                              <p className="text-xs text-muted-foreground leading-relaxed mb-3">
                                {design.narrative}
                              </p>
                              {design.costBreakdown && (
                                <div className="mt-auto pt-3 border-t space-y-2">
                                  <div className="flex justify-between text-sm font-bold">
                                    <span>Total</span>
                                    <span data-testid={`text-cost-${designIndex}`}>
                                      €{design.costBreakdown.total?.toLocaleString() || "0"}
                                    </span>
                                  </div>
                                  <div className="flex justify-between text-xs text-muted-foreground">
                                    <span>Labor</span>
                                    <span>€{design.costBreakdown.labor?.toLocaleString() || "0"}</span>
                                  </div>
                                  <div className="flex justify-between text-xs text-muted-foreground">
                                    <span>Materials</span>
                                    <span>€{design.costBreakdown.materials?.toLocaleString() || "0"}</span>
                                  </div>
                                  {design.costBreakdown.breakdown && (
                                    <details className="text-xs">
                                      <summary className="cursor-pointer font-medium text-muted-foreground hover-elevate p-1 rounded">
                                        View Details
                                      </summary>
                                      <div className="mt-2 space-y-1 pl-2">
                                        {Object.entries(design.costBreakdown.breakdown).map(([item, cost]) => (
                                          <div key={item} className="flex justify-between">
                                            <span className="capitalize">{item}</span>
                                            <span>€{(cost as number)?.toLocaleString() || "0"}</span>
                                          </div>
                                        ))}
                                      </div>
                                    </details>
                                  )}
                                </div>
                              )}
                              {message.jobId && (
                                <Button
                                  size="sm"
                                  variant={isSelected ? "default" : "outline"}
                                  className="mt-3 w-full"
                                  onClick={() => handleSelectDesign(message.jobId!, design.designId, design.conceptName)}
                                  data-testid={`button-select-design-${designIndex}`}
                                >
                                  {isSelected ? "Selected" : "Select this design"}
                                </Button>
                              )}
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                    
                    {/* Budget Alignment Notification */}
                    {message.userBudget && (() => {
                      // Only show notification if ALL designs have valid cost data
                      const designsWithCosts = message.designs.filter(d => d.costBreakdown?.total && d.costBreakdown.total > 0);
                      if (designsWithCosts.length !== message.designs.length) {
                        return null; // Don't show notification if any design is missing cost data
                      }

                      const lowestCost = Math.min(...designsWithCosts.map(d => d.costBreakdown!.total));
                      const highestCost = Math.max(...designsWithCosts.map(d => d.costBreakdown!.total));
                      const budgetBelowLowest = message.userBudget < lowestCost;
                      const budgetAboveHighest = message.userBudget > highestCost;
                      const budgetInRange = !budgetBelowLowest && !budgetAboveHighest;
                      const percentageDiff = budgetBelowLowest 
                        ? Math.round(((lowestCost - message.userBudget) / message.userBudget) * 100)
                        : 0;

                      return (
                        <Card className="p-4 bg-muted/30" data-testid="budget-notification">
                          <div className="space-y-2">
                            <h4 className="font-semibold text-sm">About Your Budget</h4>
                            <p className="text-sm text-muted-foreground leading-relaxed">
                              {budgetBelowLowest && (
                                <>
                                  Your budget of <strong>€{message.userBudget.toLocaleString()}</strong> is below current market prices for this type of renovation. 
                                  These designs reflect typical costs, which are about {percentageDiff}% higher than your budget. 
                                  You might consider adjusting your budget or scaling back the renovation scope to match available funds.
                                </>
                              )}
                              {budgetInRange && (
                                <>
                                  Your budget of <strong>€{message.userBudget.toLocaleString()}</strong> aligns well with current market prices! 
                                  The "Modern Minimalism" design offers the most cost-effective option, while other designs provide premium finishes 
                                  that may require a modest budget increase.
                                </>
                              )}
                              {budgetAboveHighest && (
                                <>
                                  Great news! Your budget of <strong>€{message.userBudget.toLocaleString()}</strong> gives you flexibility. 
                                  All these designs fit comfortably within your budget, leaving room for upgrades, premium materials, 
                                  or unexpected costs that often arise during renovations.
                                </>
                              )}
                            </p>
                          </div>
                        </Card>
                      );
                    })()}

                    {/* Design Modification Form */}
                    {selectedDesign && message.jobId && message.designs.some(d => d.designId === selectedDesign.designId) && (
                      <Card className="p-4" data-testid="modification-form">
                        <div className="space-y-3">
                          <div>
                            <h4 className="font-semibold text-sm mb-1">Modify {selectedDesign.conceptName}</h4>
                            <p className="text-xs text-muted-foreground">
                              Describe any changes you'd like to make to this design.
                            </p>
                          </div>
                          <div className="space-y-2">
                            <Input
                              placeholder="E.g., make the backsplash whiter, add more storage..."
                              value={modificationInput}
                              onChange={(e) => setModificationInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                  e.preventDefault();
                                  handleSubmitModification();
                                }
                              }}
                              data-testid="input-modification"
                            />
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                onClick={handleSubmitModification}
                                disabled={!modificationInput.trim() || regenerateMutation.isPending}
                                data-testid="button-submit-modification"
                              >
                                {regenerateMutation.isPending ? (
                                  <>
                                    <Loader2 className="w-3 h-3 mr-2 animate-spin" />
                                    Generating...
                                  </>
                                ) : (
                                  "Generate Modified Design"
                                )}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedDesign(null)}
                                data-testid="button-cancel-modification"
                              >
                                Cancel
                              </Button>
                            </div>
                          </div>
                        </div>
                      </Card>
                    )}
                  </>
                )}


                {/* Image Upload UI (inline) */}
                {message.showImageUpload && (
                  <Card className="p-4">
                    <div className="space-y-4">
                      <div>
                        <h3 className="font-semibold mb-2">Upload Photos (Optional)</h3>
                        <p className="text-sm text-muted-foreground mb-4">
                          Add photos for better personalized designs
                        </p>
                      </div>

                      {/* Kitchen Photo */}
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <ImageIcon className="w-4 h-4 text-primary" />
                          <span className="text-sm font-medium">Current Space Photo</span>
                        </div>
                        {message.kitchenPhoto ? (
                          <div className="relative">
                            <img src={message.kitchenPhoto} alt="Kitchen" className="w-full rounded-lg h-32 object-cover" />
                            <Button
                              size="icon"
                              variant="destructive"
                              className="absolute top-2 right-2"
                              onClick={() => {
                                setMessages((prev) =>
                                  prev.map((msg, idx) =>
                                    idx === index ? { ...msg, kitchenPhoto: undefined } : msg
                                  )
                                );
                              }}
                            >
                              <X className="w-4 h-4" />
                            </Button>
                          </div>
                        ) : (
                          <div>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleFileUpload(e, 'kitchen', index)}
                              className="hidden"
                              id={`kitchen-upload-${index}`}
                            />
                            <label htmlFor={`kitchen-upload-${index}`}>
                              <Button variant="outline" className="w-full" asChild data-testid="button-upload-kitchen-photo">
                                <span>
                                  <Upload className="w-4 h-4 mr-2" />
                                  Upload Photo
                                </span>
                              </Button>
                            </label>
                          </div>
                        )}
                      </div>

                      {/* Inspiration Images */}
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <Sparkles className="w-4 h-4 text-primary" />
                          <span className="text-sm font-medium">Design Inspiration ({(message.inspirationImages ?? []).length}/3)</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          {(message.inspirationImages ?? []).map((img, imgIdx) => (
                            <div key={imgIdx} className="relative">
                              <img src={img} alt={`Inspiration ${imgIdx + 1}`} className="w-full rounded h-20 object-cover" />
                              <Button
                                size="icon"
                                variant="destructive"
                                className="absolute top-1 right-1 h-6 w-6"
                                onClick={() => removeInspirationImage(index, imgIdx)}
                              >
                                <X className="w-3 h-3" />
                              </Button>
                            </div>
                          ))}
                          {(message.inspirationImages ?? []).length < 3 && (
                            <div>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleFileUpload(e, 'inspiration', index)}
                                className="hidden"
                                id={`inspiration-upload-${index}-${(message.inspirationImages ?? []).length}`}
                              />
                              <label htmlFor={`inspiration-upload-${index}-${(message.inspirationImages ?? []).length}`}>
                                <Button variant="outline" className="w-full h-20" asChild data-testid={`button-upload-inspiration-${(message.inspirationImages ?? []).length}`}>
                                  <span className="flex flex-col items-center justify-center">
                                    <Upload className="w-4 h-4 mb-1" />
                                    <span className="text-xs">Add</span>
                                  </span>
                                </Button>
                              </label>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex gap-2 pt-2">
                        <Button
                          onClick={() => handleContinueToConfirmation(index)}
                          className="flex-1"
                          data-testid="button-continue-with-images"
                        >
                          Continue
                        </Button>
                        <Button
                          onClick={() => handleSkipImages(index)}
                          variant="outline"
                          data-testid="button-skip-images"
                        >
                          Skip Images
                        </Button>
                      </div>
                    </div>
                  </Card>
                )}

                {/* Confirmation UI (inline) */}
                {message.showConfirmation && message.confirmationDetails && (
                  <Card className="p-4">
                    <div className="space-y-4">
                      <div>
                        <h3 className="font-semibold mb-2">Ready to Generate Designs?</h3>
                        <div className="space-y-1 text-sm">
                          <p>
                            <span className="font-medium">Room:</span>{" "}
                            <span className="capitalize">{message.confirmationDetails.roomType}</span>
                          </p>
                          <p>
                            <span className="font-medium">Style:</span>{" "}
                            <span className="capitalize">{message.confirmationDetails.style}</span>
                          </p>
                          <p>
                            <span className="font-medium">Budget:</span> €{message.confirmationDetails.budget?.toLocaleString()}
                          </p>
                          {message.kitchenPhoto && (
                            <p className="text-muted-foreground">✓ Space photo included</p>
                          )}
                          {(message.inspirationImages ?? []).length > 0 && (
                            <p className="text-muted-foreground">✓ {(message.inspirationImages ?? []).length} inspiration image(s)</p>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          onClick={handleGenerateDesign}
                          className="flex-1"
                          data-testid="button-generate-design"
                        >
                          Generate 3 Designs
                        </Button>
                        <Button
                          onClick={() => handleModifyDetails(index)}
                          variant="outline"
                          data-testid="button-modify-details"
                        >
                          Modify Details
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground text-center">
                        This will take 2-3 minutes to create your personalized designs
                      </p>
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
        </div>
      </div>

      {/* Save Project Dialog */}
      <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
        <DialogContent data-testid="dialog-save-project">
          <DialogHeader>
            <DialogTitle>{currentProjectId ? "Rename Project" : "Save Project"}</DialogTitle>
            <DialogDescription>
              {currentProjectId 
                ? "Give your project a memorable name" 
                : "Save your renovation project to continue later"}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="project-name">Project Name</Label>
              <Input
                id="project-name"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="e.g., Kitchen Renovation 2024"
                data-testid="input-project-name"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowSaveDialog(false)}
              data-testid="button-cancel-save"
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (projectName.trim()) {
                  manualSaveMutation.mutate({ name: projectName.trim() });
                } else {
                  toast({
                    title: "Name required",
                    description: "Please enter a project name",
                    variant: "destructive",
                  });
                }
              }}
              disabled={manualSaveMutation.isPending}
              data-testid="button-confirm-save"
            >
              {manualSaveMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Project"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
