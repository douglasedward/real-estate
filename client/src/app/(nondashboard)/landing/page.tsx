import LandingShell from "./LandingShell";
import LandingNav from "./LandingNav";
import { LandingSentenceProvider } from "./LandingSentence";
import HeroSection from "./HeroSection";
import ParseSection from "./ParseSection";

// Placeholder sections keep the anchors (#results, #start) until the
// results and close sections land.
const Landing = () => {
  return (
    <LandingShell>
      <LandingSentenceProvider>
        <LandingNav />
        <main>
          <HeroSection />
          <ParseSection />
          <section className="results" id="results" aria-label="Listings" />
          <section className="close" id="start" aria-label="Start" />
        </main>
      </LandingSentenceProvider>
    </LandingShell>
  );
};

export default Landing;
