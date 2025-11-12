import { ContractorCard } from '../ContractorCard';
import contractorMaleImage from "@assets/generated_images/Contractor_profile_photo_male_76528fff.png";
import kitchenImage from "@assets/generated_images/Modern_kitchen_renovation_hero_1950377f.png";
import bathroomImage from "@assets/generated_images/Modern_bathroom_renovation_c466ef61.png";
import livingRoomImage from "@assets/generated_images/Modern_living_room_design_ba5e7d09.png";

export default function ContractorCardExample() {
  return (
    <div className="p-8 max-w-md">
      <ContractorCard
        name="Jan de Vries"
        specialization="Kitchen & Bathroom Specialist"
        location="Amsterdam"
        rating={5}
        projectsCompleted={127}
        yearsExperience={15}
        profileImage={contractorMaleImage}
        portfolioImages={[kitchenImage, bathroomImage, livingRoomImage]}
      />
    </div>
  );
}
