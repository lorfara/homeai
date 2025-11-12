import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { HowItWorks } from "@/components/HowItWorks";
import { DesignGallery } from "@/components/DesignGallery";
import { CostCalculatorTeaser } from "@/components/CostCalculatorTeaser";
import { Footer } from "@/components/Footer";

export default function Home() {
  return (
    <div className="min-h-screen">
      <Header />
      <main>
        <Hero />
        <HowItWorks />
        <DesignGallery />
        <CostCalculatorTeaser />
      </main>
      <Footer />
    </div>
  );
}
