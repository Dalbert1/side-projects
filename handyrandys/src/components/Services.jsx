import { Check, Plus } from 'lucide-react'
import { SERVICE_GROUPS } from '../content/site'

export default function Services({ selected, onToggle }) {
  return (
    <section id="services" aria-labelledby="services-title" className="px-5 py-16 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <h2 id="services-title" className="max-w-2xl text-4xl sm:text-5xl">What Randy can take off your plate</h2>
        <p className="mt-4 max-w-xl text-lg text-ink-soft">
          Tap the plus on anything you need. It goes on your list, and the list turns into a message at the bottom of the page.
        </p>

        {SERVICE_GROUPS.map((group) => (
          <div key={group.id} className="mt-14 grid gap-6 lg:grid-cols-[15rem_1fr] lg:gap-12">
            <div>
              <h3 className="text-2xl">{group.title}</h3>
              <p className="mt-2 max-w-md text-ink-soft">{group.blurb}</p>
            </div>
            <ul className="border-t-2 border-ink">
              {group.services.map((s) => (
                <Service key={s.id} service={s} picked={selected.includes(s.id)} onToggle={onToggle} />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

function Service({ service, picked, onToggle }) {
  return (
    <li className="grid grid-cols-[1fr_auto] gap-x-5 gap-y-4 border-b border-line py-6 sm:py-7">
      <div>
        <h4 className="text-xl sm:text-2xl">{service.title}</h4>
        <p className="mt-1 max-w-prose">{service.desc}</p>
      </div>
      <button
        type="button"
        aria-pressed={picked}
        aria-label={`${service.title} on my list`}
        onClick={() => onToggle(service.id)}
        className={`flex h-12 min-w-12 items-center justify-center gap-2 self-start rounded-md border-2 px-3 font-semibold transition-colors ${
          picked ? 'border-blue-deep bg-blue-deep text-white' : 'border-blue-deep text-blue-deep hover:bg-blue-pale'
        }`}
      >
        {picked ? <Check size={20} aria-hidden="true" /> : <Plus size={20} aria-hidden="true" />}
        <span className="hidden sm:inline">{picked ? 'On the list' : 'Add to list'}</span>
      </button>
      <ul className="col-span-2 grid gap-x-8 gap-y-1 text-ink-soft sm:grid-cols-2">
        {service.features.map((f) => (
          <li key={f} className="flex gap-2.5">
            <span aria-hidden="true" className="mt-[0.7em] h-0.5 w-3 shrink-0 bg-duck" />
            {f}
          </li>
        ))}
      </ul>
    </li>
  )
}
