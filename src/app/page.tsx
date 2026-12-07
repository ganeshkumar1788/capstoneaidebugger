import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { CapabilitiesSection } from "@/components/sections/capabilities-section";
import { Esp32CaseStudySection } from "@/components/sections/esp32-case-study-section";
import { FinalCtaSection } from "@/components/sections/final-cta-section";
import { HeroSection } from "@/components/sections/hero-section";
import { HowItWorksSection } from "@/components/sections/how-it-works-section";
import { McuEcosystemSection } from "@/components/sections/mcu-ecosystem-section";
import { ProblemSection } from "@/components/sections/problem-section";

export default function HomePage() {
  return (
    <div className="relative min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Navbar />
      <main id="main-content">
        <HeroSection />
        <ProblemSection />
        <CapabilitiesSection />
        <HowItWorksSection />
        <Esp32CaseStudySection />
        <McuEcosystemSection />
        <FinalCtaSection />
      </main>
      <Footer />
    </div>
  );
}
