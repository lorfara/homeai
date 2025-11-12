import { Card, CardContent } from "@/components/ui/card";
import { MessageSquare, Palette, Users } from "lucide-react";

export function HowItWorks() {
  const steps = [
    {
      icon: MessageSquare,
      title: "Chat with AI",
      description: "Tell us about your renovation goals, style preferences, and budget through our conversational interface",
    },
    {
      icon: Palette,
      title: "Get Designs & Costs",
      description: "Receive AI-generated design mockups and detailed cost breakdowns tailored to your requirements",
    },
    {
      icon: Users,
      title: "Connect with Contractors",
      description: "Browse verified contractors, compare quotes, and choose the perfect professional for your project",
    },
  ];

  return (
    <section className="py-24 bg-muted/30">
      <div className="container px-6">
        <div className="text-center mb-16">
          <h2 className="font-serif text-4xl md:text-5xl font-semibold mb-4">
            How It Works
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Three simple steps to turn your renovation dreams into reality
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <Card key={index} className="hover-elevate" data-testid={`card-step-${index + 1}`}>
                <CardContent className="pt-8 pb-8 text-center">
                  <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6">
                    <Icon className="h-8 w-8 text-primary" />
                  </div>
                  <h3 className="text-xl font-semibold mb-3">{step.title}</h3>
                  <p className="text-muted-foreground leading-relaxed">
                    {step.description}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}
