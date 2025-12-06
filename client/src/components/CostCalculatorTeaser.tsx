import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calculator, ArrowRight } from "lucide-react";

export function CostCalculatorTeaser() {
  const [roomType, setRoomType] = useState("kitchen");
  const [budget, setBudget] = useState([25000]);

  const roomOptions = [
    { value: "kitchen", label: "Kitchen", basePrice: 25000 },
    { value: "bathroom", label: "Bathroom", basePrice: 15000 },
    { value: "living", label: "Living Room", basePrice: 18000 },
    { value: "bedroom", label: "Bedroom", basePrice: 12000 },
  ];

  const currentRoom = roomOptions.find(r => r.value === roomType);

  return (
    <section className="py-24 bg-muted/30">
      <div className="container px-6">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="font-serif text-4xl md:text-5xl font-semibold mb-4">
              Estimate Your Renovation Cost
            </h2>
            <p className="text-lg text-muted-foreground">
              Get instant cost estimates tailored to your renovation scope
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calculator className="h-5 w-5 text-primary" />
                Quick Cost Estimate
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-8">
              <div className="space-y-3">
                <label className="text-sm font-medium">Room Type</label>
                <Select value={roomType} onValueChange={setRoomType}>
                  <SelectTrigger data-testid="select-room-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {roomOptions.map(room => (
                      <SelectItem key={room.value} value={room.value}>
                        {room.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <label className="text-sm font-medium">Budget Range</label>
                  <span className="text-2xl font-semibold text-primary" data-testid="text-budget-amount">
                    ${budget[0].toLocaleString()}
                  </span>
                </div>
                <Slider
                  value={budget}
                  onValueChange={setBudget}
                  min={5000}
                  max={50000}
                  step={1000}
                  data-testid="slider-budget"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>$5,000</span>
                  <span>$50,000</span>
                </div>
              </div>

              <div className="bg-muted/50 rounded-lg p-6">
                <h3 className="font-semibold mb-4">Estimated Breakdown</h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Materials</span>
                    <span className="font-medium" data-testid="text-materials-cost">${Math.round(budget[0] * 0.6).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Labor</span>
                    <span className="font-medium" data-testid="text-labor-cost">${Math.round(budget[0] * 0.35).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Permits & Fees</span>
                    <span className="font-medium" data-testid="text-fees-cost">${Math.round(budget[0] * 0.05).toLocaleString()}</span>
                  </div>
                  <div className="border-t pt-3 flex justify-between font-semibold text-lg">
                    <span>Total Estimate</span>
                    <span className="text-primary" data-testid="text-total-cost">${budget[0].toLocaleString()}</span>
                  </div>
                </div>
              </div>

              <Button className="w-full gap-2" size="lg" data-testid="button-get-detailed-quote">
                Get Detailed Quote
                <ArrowRight className="h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
