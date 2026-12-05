import LandingShell from "./LandingShell";
import LandingNav from "./LandingNav";
import { LandingSentenceProvider } from "./LandingSentence";
import HeroSection from "./HeroSection";
import ParseSection from "./ParseSection";
import ResultsSection from "./ResultsSection";
import CloseSection from "./CloseSection";
import FooterSection from "./FooterSection";

const Landing = () => {
  return (
    <LandingShell>
      <LandingSentenceProvider>
        <LandingNav />
        <main>
          <HeroSection />
          <ParseSection />
          <ResultsSection />
          <CloseSection />
        </main>
        <FooterSection />
      </LandingSentenceProvider>
    </LandingShell>
  );
};

export default Landing;
