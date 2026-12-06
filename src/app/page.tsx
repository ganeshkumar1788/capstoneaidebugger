import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { ApplicationsSection } from "@/components/sections/applications-section";
import { ArchitectureSection } from "@/components/sections/architecture-section";
import { CapabilitiesSection } from "@/components/sections/capabilities-section";
import { Esp32CaseStudySection } from "@/components/sections/esp32-case-study-section";
import { FinalCtaSection } from "@/components/sections/final-cta-section";
import { HeroSection } from "@/components/sections/hero-section";
import { HowItWorksSection } from "@/components/sections/how-it-works-section";
import { McuEcosystemSection } from "@/components/sections/mcu-ecosystem-section";
import { MultiAgentSection } from "@/components/sections/multi-agent-section";
import { ProblemSection } from "@/components/sections/problem-section";
import { TechStackSection } from "@/components/sections/tech-stack-section";

export default function HomePage() {
  return (
    <div className="relative min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Navbar />
      <main id="main-content">
        <HeroSection />
        <ProblemSection />
        <CapabilitiesSection />
        <ArchitectureSection />
        <HowItWorksSection />
        <MultiAgentSection />
        <Esp32CaseStudySection />
        <McuEcosystemSection />
        <TechStackSection />
        <ApplicationsSection />
        <FinalCtaSection />
      </main>
      <Footer />
    </div>
  );
}
