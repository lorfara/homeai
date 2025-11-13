import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ArrowRight, ArrowLeft, Sparkles } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

const roomTypes = [
  { id: "kitchen", label: "Kitchen", icon: "🍳" },
  { id: "bathroom", label: "Bathroom", icon: "🚿" },
  { id: "living", label: "Living Room", icon: "🛋️" },
  { id: "bedroom", label: "Bedroom", icon: "🛏️" },
  { id: "office", label: "Home Office", icon: "💼" },
  { id: "outdoor", label: "Outdoor", icon: "🌳" },
];

const styleOptions = [
  { id: "modern", label: "Modern", description: "Clean lines, minimalist aesthetic" },
  { id: "traditional", label: "Traditional", description: "Classic, timeless elegance" },
  { id: "industrial", label: "Industrial", description: "Urban, raw materials" },
  { id: "scandinavian", label: "Scandinavian", description: "Light, natural, functional" },
];

interface DesignResponse {
  success: boolean;
  designImageUrl: string;
  estimatedCost: number;
  costBreakdown: {
    baseLabor: number;
    materials: number;
    total: number;
    breakdown: Record<string, number>;
  };
}

export function RenovationWizard() {
  const [step, setStep] = useState(1);
  const [selectedRoom, setSelectedRoom] = useState("");
  const [selectedStyle, setSelectedStyle] = useState("");
  const [budget, setBudget] = useState([25000]);
  const [designData, setDesignData] = useState<DesignResponse | null>(null);
  const { toast } = useToast();

  const totalSteps = 4;
  const progress = (step / totalSteps) * 100;

  const generateDesignMutation = useMutation({
    mutationFn: async (): Promise<DesignResponse> => {
      const response = await apiRequest("POST", "/api/generate-design", {
        roomType: selectedRoom,
        style: selectedStyle,
        budget: budget[0],
      });
      return await response.json();
    },
    onSuccess: (data) => {
      setDesignData(data);
    },
    onError: (error: any) => {
      toast({
        title: "Design Generation Failed",
        description: error.message || "Failed to generate design. Please try again.",
        variant: "destructive",
      });
      setStep(3);
    },
  });

  const handleNext = () => {
    if (step < 3) {
      setStep(step + 1);
    } else if (step === 3) {
      setDesignData(null);
      setStep(4);
      generateDesignMutation.mutate();
    }
  };

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
  };

  return (
    <div className="min-h-screen bg-muted/30 py-12">
      <div className="container px-6 max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="font-serif text-4xl font-semibold mb-4 text-center">
            Plan Your Renovation
          </h1>
          <Progress value={progress} className="mb-2" data-testid="progress-wizard" />
          <p className="text-sm text-muted-foreground text-center">
            Step {step} of {totalSteps}
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>
              {step === 1 && "Select Room Type"}
              {step === 2 && "Choose Your Style"}
              {step === 3 && "Set Your Budget"}
              {step === 4 && "Your Design Preview"}
            </CardTitle>
          </CardHeader>
          <CardContent className="min-h-[400px]">
            {step === 1 && (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {roomTypes.map(room => (
                  <button
                    key={room.id}
                    onClick={() => setSelectedRoom(room.id)}
                    className={`p-6 rounded-lg border-2 hover-elevate active-elevate-2 transition-all ${
                      selectedRoom === room.id 
                        ? 'border-primary bg-primary/5' 
                        : 'border-border'
                    }`}
                    data-testid={`button-room-${room.id}`}
                  >
                    <div className="text-4xl mb-2">{room.icon}</div>
                    <div className="font-medium">{room.label}</div>
                  </button>
                ))}
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                {styleOptions.map(style => (
                  <button
                    key={style.id}
                    onClick={() => setSelectedStyle(style.id)}
                    className={`w-full p-6 rounded-lg border-2 text-left hover-elevate active-elevate-2 transition-all ${
                      selectedStyle === style.id 
                        ? 'border-primary bg-primary/5' 
                        : 'border-border'
                    }`}
                    data-testid={`button-style-${style.id}`}
                  >
                    <h3 className="font-semibold text-lg mb-1">{style.label}</h3>
                    <p className="text-sm text-muted-foreground">{style.description}</p>
                  </button>
                ))}
              </div>
            )}

            {step === 3 && (
              <div className="space-y-8 py-8">
                <div className="space-y-4">
                  <div className="flex justify-between items-baseline">
                    <Label>Your Budget</Label>
                    <span className="text-3xl font-semibold text-primary" data-testid="text-wizard-budget">
                      €{budget[0].toLocaleString()}
                    </span>
                  </div>
                  <Slider
                    value={budget}
                    onValueChange={setBudget}
                    min={5000}
                    max={50000}
                    step={1000}
                    data-testid="slider-wizard-budget"
                  />
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>€5,000</span>
                    <span>€50,000</span>
                  </div>
                </div>

                <div className="bg-muted/50 rounded-lg p-6 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Room:</span>
                    <Badge>{roomTypes.find(r => r.id === selectedRoom)?.label}</Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Style:</span>
                    <Badge>{styleOptions.find(s => s.id === selectedStyle)?.label}</Badge>
                  </div>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="text-center py-12">
                {generateDesignMutation.isPending ? (
                  <div className="space-y-4">
                    <Sparkles className="h-16 w-16 mx-auto text-primary animate-pulse" />
                    <h3 className="text-xl font-semibold">Generating your AI design...</h3>
                    <p className="text-muted-foreground">This may take up to 60 seconds</p>
                  </div>
                ) : designData ? (
                  <div className="space-y-6">
                    <div className="w-full rounded-lg overflow-hidden">
                      <img 
                        src={designData.designImageUrl} 
                        alt="AI-generated renovation design" 
                        className="w-full h-auto"
                        data-testid="img-generated-design"
                      />
                    </div>
                    <h3 className="text-2xl font-semibold">Your Design is Ready!</h3>
                    <div className="bg-muted/50 rounded-lg p-6 space-y-3">
                      <div className="flex justify-between items-baseline">
                        <span className="text-muted-foreground">Estimated Total Cost:</span>
                        <span className="text-primary font-semibold text-2xl" data-testid="text-estimated-cost">
                          €{designData.estimatedCost.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Labor:</span>
                        <span>€{designData.costBreakdown.baseLabor.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Materials:</span>
                        <span>€{designData.costBreakdown.materials.toLocaleString()}</span>
                      </div>
                      {Object.entries(designData.costBreakdown.breakdown).map(([key, value]) => (
                        <div key={key} className="flex justify-between text-sm text-muted-foreground">
                          <span className="capitalize">{key}:</span>
                          <span>€{value.toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-4 justify-center">
                      <Button size="lg" data-testid="button-save-project">Save Project</Button>
                      <Button size="lg" variant="outline" data-testid="button-find-contractors">Find Contractors</Button>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex justify-between mt-6">
          <Button
            variant="outline"
            onClick={handleBack}
            disabled={step === 1 || generateDesignMutation.isPending}
            data-testid="button-wizard-back"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          {step < 4 && (
            <Button
              onClick={handleNext}
              disabled={
                (step === 1 && !selectedRoom) ||
                (step === 2 && !selectedStyle) ||
                generateDesignMutation.isPending
              }
              data-testid="button-wizard-next"
            >
              {step === 3 ? 'Generate Design' : 'Next'}
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
