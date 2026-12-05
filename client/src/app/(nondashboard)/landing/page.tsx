import LandingShell from "./LandingShell";
import LandingNav from "./LandingNav";
import { LandingSentenceProvider } from "./LandingSentence";
import HeroSection from "./HeroSection";

// Placeholder sections keep the anchors (#how, #results, #start) until the
// parse, results and close sections land.
const Landing = () => {
  return (
    <LandingShell>
      <LandingSentenceProvider>
        <LandingNav />
        <main>
          <HeroSection />
          <section className="parse" id="how" aria-label="How it works" />
          <section className="results" id="results" aria-label="Listings" />
          <section className="close" id="start" aria-label="Start" />
        </main>
      </LandingSentenceProvider>
    </LandingShell>
  );
};

export default Landing;
