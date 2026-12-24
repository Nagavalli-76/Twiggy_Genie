const highlights = [
  {
    number: "120",
    label: "restaurants",
    description: "Across six cities in the original challenge dataset.",
  },
  {
    number: "3,000",
    label: "dishes",
    description: "With source IDs, prices, allergens and dietary details intact.",
  },
  {
    number: "40",
    label: "real-world intents",
    description: "The original requests that will shape and test Genie.",
  },
];

const steps = [
  {
    number: "01",
    title: "Tell Genie what sounds good",
    description:
      "Share a craving, your city, budget, dietary needs or anything you need to avoid.",
  },
  {
    number: "02",
    title: "Explore grounded choices",
    description:
      "Restaurant and menu suggestions come from the challenge catalogue, not made-up listings.",
  },
  {
    number: "03",
    title: "Review before ordering",
    description:
      "Your cart and order total are checked before you explicitly confirm checkout.",
  },
];

export default function Home() {
  return (
    <main>
      <header className="site-header">
        <a aria-label="Twiggy Genie home" className="wordmark" href="#">
          <span aria-hidden="true" className="wordmark-mark">
            t
          </span>
          <span>twiggy <strong>genie</strong></span>
        </a>
        <nav aria-label="Main navigation" className="main-nav">
          <a href="#how-it-works">How it works</a>
          <a href="#catalogue">Our catalogue</a>
          <a className="nav-cta" href="#how-it-works">
            Meet your Genie <span aria-hidden="true">↗</span>
          </a>
        </nav>
      </header>

      <section aria-labelledby="hero-title" className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><span /> YOUR NEXT CRAVING, CONSIDERED</p>
          <h1 id="hero-title">
            Good food,
            <br />
            <em>found</em> with feeling.
          </h1>
          <p className="hero-intro">
            Tell Twiggy Genie what you love, what you avoid, and what you&apos;re
            in the mood for. We&apos;ll help you find a meal that feels just right.
          </p>
          <a className="primary-button" href="#how-it-works">
            Find your next favourite <span aria-hidden="true">→</span>
          </a>
          <p className="hero-note">
            Thoughtful picks. Clear ingredients. Your call at checkout.
          </p>
        </div>

        <div aria-label="Food discovery illustration" className="hero-art">
          <div className="art-orbit art-orbit-one" />
          <div className="art-orbit art-orbit-two" />
          <div className="art-sun" />
          <div className="art-card art-card-top">
            <span className="art-card-icon">✳</span>
            <span>made for your mood</span>
          </div>
          <div aria-hidden="true" className="art-plate">
            <div className="plate-ring">
              <div className="plate-food">
                <span className="food-leaf leaf-one" />
                <span className="food-leaf leaf-two" />
                <span className="food-leaf leaf-three" />
                <span className="food-dot dot-one" />
                <span className="food-dot dot-two" />
                <span className="food-dot dot-three" />
                <span className="food-dot dot-four" />
                <span className="food-sauce" />
                <span className="food-herb">✳</span>
              </div>
            </div>
          </div>
          <div className="art-card art-card-bottom">
            <span aria-hidden="true" className="sparkle">✦</span>
            <span><strong>your taste,</strong><br />your way</span>
          </div>
          <span aria-hidden="true" className="art-caption">a little magic, a lot of good food</span>
        </div>
      </section>

      <section aria-label="Challenge dataset at a glance" className="proof-strip" id="catalogue">
        <div className="proof-intro">
          <span className="proof-icon" aria-hidden="true">✳</span>
          <p>Rooted in real<br /><strong>choices.</strong></p>
        </div>
        {highlights.map((item) => (
          <div className="proof-item" key={item.label}>
            <p className="proof-number">{item.number}</p>
            <p className="proof-label">{item.label}</p>
            <p className="proof-description">{item.description}</p>
          </div>
        ))}
      </section>

      <section aria-labelledby="steps-title" className="steps-section" id="how-it-works">
        <div className="section-heading">
          <p className="eyebrow">A BETTER WAY TO PICK</p>
          <h2 id="steps-title">Your cravings, <em>in good hands.</em></h2>
        </div>
        <div className="steps-grid">
          {steps.map((step) => (
            <article className="step-card" key={step.number}>
              <span className="step-number">{step.number}</span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </article>
          ))}
        </div>
      </section>

      <footer className="site-footer">
        <a aria-label="Twiggy Genie home" className="wordmark footer-wordmark" href="#">
          <span aria-hidden="true" className="wordmark-mark">t</span>
          <span>twiggy <strong>genie</strong></span>
        </a>
        <p>Good food should feel good, too.</p>
        <span>Built with care · Challenge dataset v1</span>
      </footer>
    </main>
  );
}
