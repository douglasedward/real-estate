import LandingShell from "./LandingShell";
import LandingNav from "./LandingNav";
import { LandingSentenceProvider } from "./LandingSentence";
import HeroSection from "./HeroSection";
import ParseSection from "./ParseSection";
import ResultsSection from "./ResultsSection";

// A placeholder keeps the #start anchor until the close section lands.
const Landing = () => {
  return (
    <LandingShell>
      <LandingSentenceProvider>
        <LandingNav />
        <main>
          <HeroSection />
          <ParseSection />
          <ResultsSection />
          <section className="close" id="start" aria-label="Start" />
        </main>
      </LandingSentenceProvider>
    </LandingShell>
  );
};

export default Landing;
