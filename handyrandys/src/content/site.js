// Everything Randy might want to change lives in this file.

// Add a real phone or email here and the site switches itself on:
// the request builder gets "Text Randy" / "Email Randy" buttons and the
// "coming soon" note goes away. Example: phone: '+19185550100'
export const CONTACT = {
  phone: '',
  email: '',
}

export const AREAS = ['Tulsa', 'Broken Arrow', 'Owasso', 'Jenks', 'Bixby', 'Sand Springs']

export const SERVICE_GROUPS = [
  {
    id: 'away',
    title: "While you're gone",
    blurb: 'Trips, holidays, long weekends. Somebody should be keeping an eye on the place.',
    services: [
      {
        id: 'house-sitting',
        title: 'House sitting',
        desc: 'Your place stays looked after and lived-in while you travel.',
        features: ['Daily check-ins and photos', 'Mail and packages brought in', 'Plants and lawn cared for', 'Lights and thermostat managed'],
      },
      {
        id: 'pet-sitting',
        title: 'Pet sitting',
        desc: 'Your pets stay home, on their own couch, with their own routine. No kennel.',
        features: ['Feeding and medication on schedule', 'Walks and playtime', 'Company at home', 'Daily photo updates'],
      },
      {
        id: 'check-ins',
        title: 'Home check-ins',
        desc: 'Scheduled visits to an empty house, plus a look around after Oklahoma weather rolls through.',
        features: ['Scheduled walk-throughs', 'Storm and weather checks', 'Appliances looked over', 'Photo report sent to you'],
      },
    ],
  },
  {
    id: 'home',
    title: "While you're home",
    blurb: 'The small stuff that has been on the fridge list since spring.',
    services: [
      {
        id: 'repairs',
        title: 'Small home repairs',
        desc: 'Squeaky doors, sticky locks, loose handles, and shelves still in the box.',
        features: ['Door and cabinet fixes', 'Drywall patching', 'Shelves and curtain rods hung', 'General maintenance'],
      },
      {
        id: 'caulking',
        title: 'Caulking and sealing',
        desc: 'Fresh seals that keep the water out and the air conditioning in.',
        features: ['Bathrooms and kitchens resealed', 'Windows and doors weatherproofed', 'Exterior gaps sealed', 'Clean finished lines'],
      },
      {
        id: 'touch-ups',
        title: 'Touch-up work',
        desc: 'Scuffed walls and chipped trim that are too small for a paint crew.',
        features: ['Wall and trim touch-ups', 'Cabinet refinishing', 'Baseboard repair', 'Nail holes patched'],
      },
    ],
  },
]

export const SERVICES = SERVICE_GROUPS.flatMap((g) => g.services)

// Real customer reviews only. Shape: { name: 'First L.', text: '...' }
// The section stays hidden while this list is empty.
// The original sample text is kept in sample-reviews.js and is never published.
export const REVIEWS = []
