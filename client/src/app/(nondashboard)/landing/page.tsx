import LandingShell from "./LandingShell";
import LandingNav from "./LandingNav";

// Placeholder sections keep the anchors (#top, #how, #results, #start)
// until the hero, parse, results and close sections land.
const Landing = () => {
  return (
    <LandingShell>
      <LandingNav />
      <main>
        <section className="hero" id="top">
          <div className="hero-inner">
            <h1 className="hero-title">
              <span className="line">
                <span>Describe it.</span>
              </span>
              <span className="line">
                <span className="soft">We&apos;ll find it.</span>
              </span>
            </h1>
          </div>
        </section>
        <section className="parse" id="how" aria-label="How it works" />
        <section className="results" id="results" aria-label="Listings" />
        <section className="close" id="start" aria-label="Start" />
      </main>
    </LandingShell>
  );
};

export default Landing;
