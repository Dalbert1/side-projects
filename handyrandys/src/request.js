import { SERVICES } from './content/site'

export const EMPTY_DETAILS = { name: '', area: '', when: '', notes: '' }

export function buildMessage(selected, details) {
  const jobs = SERVICES.filter((s) => selected.includes(s.id)).map((s) => `- ${s.title}`)
  const clean = Object.fromEntries(Object.entries(details).map(([k, v]) => [k, v.trim()]))
  const parts = [`Hi Randy,${clean.name ? ` this is ${clean.name}.` : ''} I could use a hand with:`]
  parts.push(jobs.length ? jobs.join('\n') : '- (pick a job to start the list)')
  const facts = []
  if (clean.area) facts.push(`Where: ${clean.area}`)
  if (clean.when) facts.push(`When: ${clean.when}`)
  if (facts.length) parts.push(facts.join('\n'))
  if (clean.notes) parts.push(clean.notes)
  return parts.join('\n\n')
}
