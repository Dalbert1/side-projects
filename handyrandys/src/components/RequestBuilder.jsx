import { useRef, useState } from 'react'
import { Check, Copy, Mail, MessageSquare, Share2 } from 'lucide-react'
import { AREAS, CONTACT, SERVICES } from '../content/site'
import { buildMessage } from '../request'

const field = 'mt-1.5 block w-full rounded-md border border-field bg-white px-3.5 py-3 text-base text-ink placeholder:text-ink-soft'
const action = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-md px-5 py-3 font-semibold transition-colors'
const primary = `${action} bg-blue-deep text-white hover:bg-ink`
const secondary = `${action} border-2 border-blue-deep text-blue-deep hover:bg-blue-pale`

const hasContact = Boolean(CONTACT.phone || CONTACT.email)
const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

export default function RequestBuilder({ selected, onToggle, details, onDetails }) {
  const [status, setStatus] = useState('')
  const noteRef = useRef(null)
  const message = buildMessage(selected, details)
  const ready = selected.length > 0

  const edit = (key) => (e) => {
    setStatus('')
    onDetails({ ...details, [key]: e.target.value })
  }

  const toggle = (id) => {
    setStatus('')
    onToggle(id)
  }

  // Returns true when there is something worth sending.
  const check = (e) => {
    if (ready) return true
    e.preventDefault()
    setStatus('Pick at least one job first, then try again.')
    return false
  }

  const copy = async (e) => {
    if (!check(e)) return
    try {
      await navigator.clipboard.writeText(message)
      setStatus('Copied. Paste it anywhere you like.')
    } catch {
      window.getSelection()?.selectAllChildren(noteRef.current)
      setStatus('Your browser blocked copying. The message is selected, so you can copy it yourself.')
    }
  }

  const share = async (e) => {
    if (!check(e)) return
    try {
      await navigator.share({ title: "Request for Handy Randy's", text: message })
      setStatus('')
    } catch (err) {
      if (err?.name !== 'AbortError') setStatus('Sharing did not work here. Try the copy button.')
    }
  }

  return (
    <section id="request" aria-labelledby="request-title" className="bg-blue-pale px-5 py-16 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <h2 id="request-title" className="text-4xl sm:text-5xl">Write up your list</h2>
        <p className="mt-4 max-w-xl text-lg">
          {hasContact
            ? 'Fill in what you know. Your message to Randy writes itself, and you send it from your own phone or email.'
            : "Fill in what you know and your message to Randy writes itself. His phone and email aren't posted here yet, so for now you can copy it or share it."}
        </p>

        <div className="mt-10 grid items-start gap-10 lg:grid-cols-[1fr_24rem] lg:gap-14">
          <form onSubmit={(e) => e.preventDefault()} className="grid gap-6">
            <fieldset>
              <legend className="font-semibold">What do you need?</legend>
              <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                {SERVICES.map((s) => (
                  <label
                    key={s.id}
                    className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-field bg-white px-3.5 py-2.5 has-checked:border-blue-deep has-checked:ring-1 has-checked:ring-blue-deep"
                  >
                    <input
                      type="checkbox"
                      checked={selected.includes(s.id)}
                      onChange={() => toggle(s.id)}
                      className="size-5 accent-blue-deep"
                    />
                    {s.title}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="grid gap-6 sm:grid-cols-2">
              <label className="font-semibold">
                Your name
                <input className={`${field} font-normal`} autoComplete="name" maxLength={80} value={details.name} onChange={edit('name')} />
              </label>
              <label className="font-semibold">
                Part of town
                <select className={`${field} h-[3.125rem] font-normal`} value={details.area} onChange={edit('area')}>
                  <option value="">Choose one</option>
                  {AREAS.map((a) => <option key={a}>{a}</option>)}
                  <option>Somewhere nearby</option>
                </select>
              </label>
            </div>
            <label className="font-semibold">
              When?
              <input className={`${field} font-normal`} maxLength={120} placeholder="A date, a week, or whenever" value={details.when} onChange={edit('when')} />
            </label>
            <label className="font-semibold">
              Anything Randy should know?
              <textarea
                className={`${field} font-normal`}
                rows={4}
                maxLength={800}
                aria-describedby="notes-tip"
                placeholder="Two dogs, one squeaky back door"
                value={details.notes}
                onChange={edit('notes')}
              />
              <span id="notes-tip" className="mt-2 block text-sm font-normal">Leave out door codes and alarm codes. Share those in person.</span>
            </label>
          </form>

          <div className="lg:sticky lg:top-24">
            <h3 className="text-xl">Your message</h3>
            <div ref={noteRef} className="mt-3 rounded-md bg-white p-5 leading-relaxed break-words whitespace-pre-wrap shadow-[0_2px_10px_rgb(31_36_40/0.12)]">
              {message}
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              {CONTACT.phone && (
                <a className={primary} onClick={check} href={`sms:${CONTACT.phone}?&body=${encodeURIComponent(message)}`}>
                  <MessageSquare size={18} aria-hidden="true" /> Text Randy
                </a>
              )}
              {CONTACT.email && (
                <a
                  className={CONTACT.phone ? secondary : primary}
                  onClick={check}
                  href={`mailto:${CONTACT.email}?subject=${encodeURIComponent('Help around the house')}&body=${encodeURIComponent(message)}`}
                >
                  <Mail size={18} aria-hidden="true" /> Email Randy
                </a>
              )}
              <button type="button" onClick={copy} className={hasContact ? secondary : primary}>
                {status.startsWith('Copied') ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />} Copy message
              </button>
              {canShare && (
                <button type="button" onClick={share} className={secondary}>
                  <Share2 size={18} aria-hidden="true" /> Share
                </button>
              )}
            </div>
            <p role="status" className="mt-3 min-h-6 font-semibold">{status}</p>
            <p className="text-sm">This page doesn't send or save anything you type.</p>
          </div>
        </div>
      </div>
    </section>
  )
}
