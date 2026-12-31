import { useState } from 'react'
import RequestBuilder from './components/RequestBuilder'
import Services from './components/Services'
import { AREAS, REVIEWS } from './content/site'
import { EMPTY_DETAILS } from './request'

const PHOTO = `${import.meta.env.BASE_URL}images/randy.jpeg`

const LINKS = [
  { label: 'Services', href: '#services' },
  { label: 'About Randy', href: '#about' },
  { label: 'Service area', href: '#area' },
]

function Header({ count }) {
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-paper px-5">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4">
        <a href="#top" className="font-slab text-xl font-bold whitespace-nowrap sm:text-2xl">Handy Randy's</a>
        <div className="flex items-center gap-7">
          <nav aria-label="Main" className="hidden md:block">
            <ul className="flex gap-7">
              {LINKS.map((l) => (
                <li key={l.href}><a href={l.href} className="py-3 font-medium underline-offset-4 hover:underline">{l.label}</a></li>
              ))}
            </ul>
          </nav>
          <a href="#request" className="flex min-h-11 items-center gap-2 rounded-md bg-blue-deep px-4 font-semibold whitespace-nowrap text-white transition-colors hover:bg-ink">
            My list
            <span className="grid h-6 min-w-6 place-items-center rounded-full bg-white px-1.5 text-sm text-blue-deep tabular-nums">
              {count}<span className="sr-only"> {count === 1 ? 'job' : 'jobs'}</span>
            </span>
          </a>
        </div>
      </div>
    </header>
  )
}

function Hero() {
  return (
    <section className="canvas text-white">
      <div className="px-5">
      <div className="mx-auto grid max-w-6xl items-center gap-12 py-12 sm:py-16 md:grid-cols-[1.15fr_1fr] lg:py-20">
        <div>
          <h1 className="text-5xl leading-[1.02] sm:text-6xl lg:text-7xl">Every Tulsa house needs a Randy.</h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed sm:text-xl">
            He'll watch the house, feed the dog, and fix the door that sticks. House sitting, pet care, and small repairs around Tulsa.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#services" className="inline-flex min-h-13 items-center rounded-md bg-thread px-6 font-semibold text-ink transition-colors hover:bg-white">Pick what you need</a>
            <a href="#about" className="inline-flex min-h-13 items-center rounded-md border-2 border-white px-6 font-semibold transition-colors hover:bg-white hover:text-ink">Meet Randy</a>
          </div>
        </div>
        <figure className="snapshot mx-auto w-full max-w-72 bg-white p-3 pb-4 text-ink sm:max-w-80 lg:max-w-sm">
          <img
            src={PHOTO}
            width="720"
            height="932"
            fetchPriority="high"
            alt="An old family snapshot of Randy smiling in brown work overalls, holding a waving little boy in a matching pair"
            className="block h-auto w-full"
          />
          <figcaption className="pt-3 text-center font-slab text-lg font-semibold">Randy and the junior crew</figcaption>
        </figure>
      </div>
      </div>
      <div className="stitching" aria-hidden="true" />
    </section>
  )
}

function About() {
  return (
    <section id="about" aria-labelledby="about-title" className="bg-white px-5 py-16 sm:py-24">
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
        <h2 id="about-title" className="text-4xl leading-tight sm:text-5xl">Ask for Randy, get Randy.</h2>
        <div className="grid max-w-prose gap-5 text-lg leading-relaxed">
          <p>
            Handy Randy's isn't a franchise or an app. There's no call center and nobody trying to upsell you. It's one person who
            shows up when he says he will and finishes what he starts.
          </p>
          <p>
            Handing over your house keys is a big deal, and so is leaving your dog with somebody. Randy treats your place the way
            he'd want his own treated.
          </p>
          <p>
            So if you're headed to see the grandkids, stuck on a work trip, or just tired of looking at that list on the fridge, he's
            your guy.
          </p>
        </div>
      </div>
    </section>
  )
}

function Reviews() {
  if (!REVIEWS.length) return null
  return (
    <section aria-labelledby="reviews-title" className="px-5 py-16 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <h2 id="reviews-title" className="text-4xl sm:text-5xl">What the neighbors say</h2>
        <div className="mt-10 grid gap-10 md:grid-cols-2">
          {REVIEWS.map((r) => (
            <figure key={r.name}>
              <blockquote className="text-lg leading-relaxed">"{r.text}"</blockquote>
              <figcaption className="mt-3 font-semibold">{r.name}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}

function Area() {
  return (
    <section id="area" aria-labelledby="area-title" className="canvas px-5 py-16 text-white sm:py-20">
      <div className="mx-auto max-w-6xl">
        <h2 id="area-title" className="text-xl font-semibold sm:text-2xl">Where Randy works</h2>
        <ul className="mt-4 flex flex-wrap gap-x-8 gap-y-1 font-slab text-3xl font-bold sm:text-5xl sm:leading-tight">
          {AREAS.map((a) => <li key={a}>{a}</li>)}
        </ul>
        <p className="mt-5 text-lg">Just outside one of these? Ask anyway.</p>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="bg-ink px-5 py-10 text-white">
      <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 sm:flex-row sm:items-center">
        <div>
          <p className="font-slab text-xl font-bold">Handy Randy's</p>
          <p className="mt-1">House sitting, pet care, and small repairs in Tulsa, Oklahoma.</p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6">
            {LINKS.map((l) => (
              <li key={l.href}><a href={l.href} className="inline-block py-3 underline underline-offset-4 hover:text-thread">{l.label}</a></li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  )
}

export default function App() {
  const [selected, setSelected] = useState([])
  const [details, setDetails] = useState(EMPTY_DETAILS)
  const toggle = (id) => setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))

  return (
    <div id="top">
      <a href="#main" className="sr-only z-[60] rounded-md bg-ink px-4 py-3 font-semibold text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <Header count={selected.length} />
      <main id="main" tabIndex={-1} className="outline-none">
        <Hero />
        <Services selected={selected} onToggle={toggle} />
        <About />
        <Reviews />
        <Area />
        <RequestBuilder selected={selected} onToggle={toggle} details={details} onDetails={setDetails} />
      </main>
      <Footer />
    </div>
  )
}
