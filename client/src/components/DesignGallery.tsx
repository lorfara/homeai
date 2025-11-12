import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import kitchenImage from "@assets/generated_images/Modern_kitchen_renovation_hero_1950377f.png";
import livingRoomImage from "@assets/generated_images/Modern_living_room_design_ba5e7d09.png";
import bathroomImage from "@assets/generated_images/Modern_bathroom_renovation_c466ef61.png";
import bedroomImage from "@assets/generated_images/Traditional_bedroom_design_cf4e90b4.png";
import loftImage from "@assets/generated_images/Industrial_loft_renovation_fb7744d2.png";
import officeImage from "@assets/generated_images/Scandinavian_home_office_113e7ec9.png";

export function DesignGallery() {
  const designs = [
    { image: kitchenImage, title: "Modern Kitchen", style: "Modern", room: "Kitchen", budget: "€25,000" },
    { image: livingRoomImage, title: "Contemporary Living", style: "Contemporary", room: "Living Room", budget: "€18,000" },
    { image: bathroomImage, title: "Luxe Bathroom", style: "Modern", room: "Bathroom", budget: "€15,000" },
    { image: bedroomImage, title: "Classic Bedroom", style: "Traditional", room: "Bedroom", budget: "€12,000" },
    { image: loftImage, title: "Industrial Loft", style: "Industrial", room: "Open Plan", budget: "€35,000" },
    { image: officeImage, title: "Scandinavian Office", style: "Scandinavian", room: "Home Office", budget: "€8,000" },
  ];

  return (
    <section className="py-24">
      <div className="container px-6">
        <div className="text-center mb-16">
          <h2 className="font-serif text-4xl md:text-5xl font-semibold mb-4">
            Design Inspiration
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Explore stunning renovations across different styles and budgets
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-7xl mx-auto">
          {designs.map((design, index) => (
            <Card key={index} className="overflow-hidden hover-elevate active-elevate-2" data-testid={`card-design-${index}`}>
              <div className="aspect-[4/3] overflow-hidden">
                <img 
                  src={design.image} 
                  alt={design.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-3">
                  <h3 className="text-xl font-semibold">{design.title}</h3>
                  <Badge variant="secondary" data-testid={`badge-budget-${index}`}>{design.budget}</Badge>
                </div>
                <div className="flex gap-2">
                  <Badge variant="outline" data-testid={`badge-style-${index}`}>{design.style}</Badge>
                  <Badge variant="outline" data-testid={`badge-room-${index}`}>{design.room}</Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
