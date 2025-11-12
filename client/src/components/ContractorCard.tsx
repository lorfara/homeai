import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Star, MapPin, Briefcase, Award } from "lucide-react";

interface ContractorCardProps {
  name: string;
  specialization: string;
  location: string;
  rating: number;
  projectsCompleted: number;
  yearsExperience: number;
  profileImage?: string;
  portfolioImages?: string[];
}

export function ContractorCard({
  name,
  specialization,
  location,
  rating,
  projectsCompleted,
  yearsExperience,
  profileImage,
  portfolioImages = [],
}: ContractorCardProps) {
  const initials = name.split(' ').map(n => n[0]).join('');

  return (
    <Card className="hover-elevate" data-testid={`card-contractor-${name.toLowerCase().replace(' ', '-')}`}>
      <CardContent className="p-6">
        <div className="flex items-start gap-4 mb-6">
          <Avatar className="h-20 w-20">
            <AvatarImage src={profileImage} alt={name} />
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <h3 className="text-xl font-semibold mb-1" data-testid="text-contractor-name">{name}</h3>
            <p className="text-sm text-muted-foreground mb-2">{specialization}</p>
            <div className="flex items-center gap-1 mb-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={`h-4 w-4 ${i < rating ? 'fill-primary text-primary' : 'text-muted'}`}
                />
              ))}
              <span className="text-sm font-medium ml-1" data-testid="text-contractor-rating">{rating}.0</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="text-center">
            <div className="flex items-center justify-center gap-1 mb-1">
              <MapPin className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium" data-testid="text-contractor-location">{location}</p>
            <p className="text-xs text-muted-foreground">Location</p>
          </div>
          <div className="text-center">
            <div className="flex items-center justify-center gap-1 mb-1">
              <Briefcase className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium" data-testid="text-contractor-projects">{projectsCompleted}</p>
            <p className="text-xs text-muted-foreground">Projects</p>
          </div>
          <div className="text-center">
            <div className="flex items-center justify-center gap-1 mb-1">
              <Award className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium" data-testid="text-contractor-experience">{yearsExperience}yr</p>
            <p className="text-xs text-muted-foreground">Experience</p>
          </div>
        </div>

        {portfolioImages.length > 0 && (
          <div className="grid grid-cols-3 gap-2 mb-6">
            {portfolioImages.slice(0, 3).map((img, idx) => (
              <div key={idx} className="aspect-square rounded-md overflow-hidden">
                <img src={img} alt={`Portfolio ${idx + 1}`} className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        )}

        <div className="flex gap-2">
          <Button className="flex-1" data-testid="button-request-quote">Request Quote</Button>
          <Button variant="outline" className="flex-1" data-testid="button-view-profile">View Profile</Button>
        </div>
      </CardContent>
    </Card>
  );
}
