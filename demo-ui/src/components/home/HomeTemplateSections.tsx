import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CheckCircle2, HeartHandshake, MessageCircle } from "lucide-react";

const questions = [
  ["Can I look around without signing up?", "Absolutely. Explore the campaigns and read community stories at your own pace. You only need an account when you want to take part."],
  ["Is this a real payment service?", "No. This is a student project. Campaigns, balances and donations are simulated, and no money is collected."],
  ["Can I start a fundraiser?", "Yes. Tell your story, add a goal and submit your campaign for review. You can save a draft and come back whenever you are ready."],
];

export function HomeTemplateSections() {
  return (
    <>
      <section className="human-community-feature" aria-labelledby="community-intro">
        <figure className="community-photo">
          <Image src="/photos/hero.webp" alt="Hands passing a box of groceries" fill sizes="(max-width:850px) 100vw, 42vw"/>
          <figcaption>Illustrative photograph</figcaption>
        </figure>
        <div className="community-intro">
          <span className="eyebrow">More than a donation</span>
          <h2 id="community-intro">Good things happen when we stay connected.</h2>
          <p>Meet people who care about the same things you do. Read their experiences, share your own, and learn from the little things that make a difference.</p>
          <Link href="/community" className="home-inline-link"><MessageCircle size={19}/> Meet the community <ArrowRight size={16}/></Link>
          <div className="human-trust-list">
            <div><CheckCircle2 size={19}/><span><strong>Know where you stand</strong><small>Review the campaign goal, status and contributions.</small></span></div>
            <div><HeartHandshake size={19}/><span><strong>Give at your own pace</strong><small>Try a contribution with your demo wallet.</small></span></div>
          </div>
        </div>
      </section>
      <section className="home-faq human-faq">
        <div className="faq-heading"><h2>Good to know.</h2><p className="muted">A few answers before you get started.</p></div>
        <div className="faq-list">{questions.map(([q,a])=><details className="faq-item" key={q}><summary>{q}<span aria-hidden="true">+</span></summary><p>{a}</p></details>)}</div>
      </section>
      <section className="human-start">
        <div><h2>Have a cause close to your heart?</h2><p>Tell your story and invite others to be part of it.</p></div>
        <Link href="/campaigns/create" className="btn btn-primary">Start a fundraiser <ArrowRight size={17}/></Link>
      </section>
    </>
  );
}
