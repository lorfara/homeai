import { Header } from "@/components/Header";
import { RenovationWizard } from "@/components/RenovationWizard";
import { Footer } from "@/components/Footer";

export default function Wizard() {
  return (
    <div className="min-h-screen">
      <Header />
      <main>
        <RenovationWizard />
      </main>
      <Footer />
    </div>
  );
}
