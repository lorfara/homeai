import { useState } from "react";
import { ContractorCard } from "./ContractorCard";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search } from "lucide-react";
import contractorMaleImage from "@assets/generated_images/Contractor_profile_photo_male_76528fff.png";
import contractorFemaleImage from "@assets/generated_images/Contractor_profile_photo_female_38c7465a.png";
import kitchenImage from "@assets/generated_images/Modern_kitchen_renovation_hero_1950377f.png";
import bathroomImage from "@assets/generated_images/Modern_bathroom_renovation_c466ef61.png";
import livingRoomImage from "@assets/generated_images/Modern_living_room_design_ba5e7d09.png";
import bedroomImage from "@assets/generated_images/Traditional_bedroom_design_cf4e90b4.png";
import loftImage from "@assets/generated_images/Industrial_loft_renovation_fb7744d2.png";
import officeImage from "@assets/generated_images/Scandinavian_home_office_113e7ec9.png";

//todo: remove mock functionality
const contractors = [
  {
    name: "Jan de Vries",
    specialization: "Kitchen & Bathroom Specialist",
    location: "Amsterdam",
    rating: 5,
    projectsCompleted: 127,
    yearsExperience: 15,
    profileImage: contractorMaleImage,
    portfolioImages: [kitchenImage, bathroomImage, livingRoomImage],
  },
  {
    name: "Sophie Bakker",
    specialization: "Complete Home Renovations",
    location: "Rotterdam",
    rating: 5,
    projectsCompleted: 89,
    yearsExperience: 12,
    profileImage: contractorFemaleImage,
    portfolioImages: [bedroomImage, loftImage, officeImage],
  },
  {
    name: "Pieter Jansen",
    specialization: "Modern Interior Design",
    location: "Utrecht",
    rating: 4,
    projectsCompleted: 156,
    yearsExperience: 18,
    profileImage: contractorMaleImage,
    portfolioImages: [loftImage, kitchenImage, bathroomImage],
  },
  {
    name: "Emma van Dam",
    specialization: "Bathroom & Wetroom Expert",
    location: "Amsterdam",
    rating: 5,
    projectsCompleted: 94,
    yearsExperience: 10,
    profileImage: contractorFemaleImage,
    portfolioImages: [bathroomImage, livingRoomImage, bedroomImage],
  },
];

export function ContractorDirectory() {
  const [searchTerm, setSearchTerm] = useState("");
  const [locationFilter, setLocationFilter] = useState("all");
  const [specializationFilter, setSpecializationFilter] = useState("all");

  return (
    <div className="min-h-screen bg-muted/30 py-12">
      <div className="container px-6">
        <div className="mb-12">
          <h1 className="font-serif text-4xl md:text-5xl font-semibold mb-4 text-center">
            Find Trusted Contractors
          </h1>
          <p className="text-lg text-muted-foreground text-center max-w-2xl mx-auto">
            Browse verified professionals ready to bring your renovation vision to life
          </p>
        </div>

        <div className="max-w-6xl mx-auto mb-8">
          <div className="grid md:grid-cols-3 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search contractors..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
                data-testid="input-search-contractors"
              />
            </div>
            <Select value={locationFilter} onValueChange={setLocationFilter}>
              <SelectTrigger data-testid="select-location-filter">
                <SelectValue placeholder="Location" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Locations</SelectItem>
                <SelectItem value="amsterdam">Amsterdam</SelectItem>
                <SelectItem value="rotterdam">Rotterdam</SelectItem>
                <SelectItem value="utrecht">Utrecht</SelectItem>
              </SelectContent>
            </Select>
            <Select value={specializationFilter} onValueChange={setSpecializationFilter}>
              <SelectTrigger data-testid="select-specialization-filter">
                <SelectValue placeholder="Specialization" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Specializations</SelectItem>
                <SelectItem value="kitchen">Kitchen</SelectItem>
                <SelectItem value="bathroom">Bathroom</SelectItem>
                <SelectItem value="complete">Complete Home</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-8">
          {contractors.map((contractor, idx) => (
            <ContractorCard key={idx} {...contractor} />
          ))}
        </div>
      </div>
    </div>
  );
}
