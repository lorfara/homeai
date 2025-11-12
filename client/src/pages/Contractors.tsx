import { Header } from "@/components/Header";
import { ContractorDirectory } from "@/components/ContractorDirectory";
import { Footer } from "@/components/Footer";

export default function Contractors() {
  return (
    <div className="min-h-screen">
      <Header />
      <main>
        <ContractorDirectory />
      </main>
      <Footer />
    </div>
  );
}
