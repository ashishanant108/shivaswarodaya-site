// Site-wide settings. Paste the real links here when they are ready.
// Leave a link as '' to hide that icon everywhere on the site.
export const social = [
  { id: 'youtube',   label: 'YouTube',   href: 'https://www.youtube.com/@MaShaktiDevpriya' },
  { id: 'instagram', label: 'Instagram', href: 'https://www.instagram.com/shri_anand_shakti_ashram' },
  { id: 'facebook',  label: 'Facebook',  href: '' },   // hidden until a link is shared
  { id: 'whatsapp',  label: 'WhatsApp',  href: '' },   // hidden until a link is shared
];

export const contactEmail = 'swarodayashiva@gmail.com';

// Used on the Privacy and Terms pages. Fill in before launch.
export const legal = {
  operator: 'The Shakti Multiversity',
  address: 'Shri Shaktipuram, Langha Forest Range, Binhar, Uttarakhand 248125, India',
  grievanceOfficer: 'the Privacy Contact, The Shakti Multiversity',   // name a person here when one is appointed
  courtsCity: 'Dehradun, Uttarakhand',
  lastUpdated: '23 November 2026',
};

// "Complete Shiva Swarodaya" video series by Ma Shakti Devpriya.
export const swarodayaSeries = {
  english: 'https://www.youtube.com/playlist?list=PLXIZhgO2mfLviYHy3IDbuA08akAOt7nT2',
  hindi: 'https://www.youtube.com/watch?v=6W8Pavz-g8c&list=PLQfOihHEzn-M',   // Ma's Hindi series (verified 5 Dec 2026)
  hindiChannel: 'https://www.youtube.com/SacredassociationOrg',
};

// Weekly sessions and dates: the "Publish to web" CSV link of the Google Sheet
// (see src/components/Sessions.astro for the columns). Leave '' until ready.
export const calendarSheetCsv = '';

// Student experiences, shown on the Home page once there is at least one.
// Only publish with the student's written permission. No health or cure claims.
export const experiences: { quote: string; name: string; place?: string }[] = [];

// Registration and contact forms (Tracker A-95). Paste the Web app URL of the
// Google Apps Script here (tools/google-apps-script/SETUP.md). Registrations are
// saved in the Google Sheet (swarodayashiva@gmail.com); the script sends the course emails.
// Until it is filled in, the forms show a preview message and nothing is sent.
export const formEndpoint = 'https://script.google.com/macros/s/AKfycbxeQyF_M-MsQ7E8AqSZjJJ1nI5Pmt1pyiPJI09BwdDR1dERERXxwVuWbqg-cLWO1JLZ6w/exec';

// Books by Ma Shakti Devpriya and Acharya Agyaatadarshan Anand Nath (Books page and Home).
// cover: a file in public/images/books/ ('' = a designed placeholder cover); link: '' while not yet available.
export const books: { id: string; title: string; subtitle?: string; author: string; status: string; cover: string; link: string; text: string }[] = [
  {
    id: 'swara-vigyaan',
    title: 'Swara Vigyaan',
    author: 'Ma Shakti Devpriya',
    status: 'Coming soon',
    cover: '',
    link: '',
    text: 'Ma Shakti Devpriya’s book on Swara Yoga, setting out its practices in detail as they are taught in her tradition. Readers of the book are also eligible to join the weekly practice sessions.',
  },
  {
    id: 'tattva-shakti-vigyaan',
    title: 'Tattva Shakti Vigyaan',
    subtitle: 'Introducing Tantra to Modern Man',
    author: 'Ma Shakti Devpriya',
    status: '',
    cover: 'tattva-shakti-vigyaan.webp',
    link: 'https://shaktimultiversity.com/shop/tattva-shakti-vigyaan-introducing-tantra-to-modern-man',
    text: 'An introduction to Tantra and the tattvas for today’s reader, clearing away common misunderstandings about what Tantra is.',
  },
  {
    id: 'dhyana-sutras',
    title: 'Dhyana Sutras',
    author: 'Acharya Agyaatadarshan Anand Nath',
    status: '',
    cover: 'dhyana-sutras.webp',
    link: 'https://www.amazon.in/DHYANA-SUTRAS-Ancient-operating-System/dp/9358694149',
    text: 'On meditation and the workings of the mind, drawn from the author’s retreats and teaching, with the weight on practice rather than theory.',
  },
  {
    id: 'silent-guru',
    title: 'The Silent Guru',
    author: 'Acharya Agyaatadarshan Anand Nath',
    status: '',
    cover: 'silent-guru.webp',
    link: 'https://shaktimultiversity.com/shop/the-silent-guru',
    text: 'A verse-by-verse commentary on Adi Shankaracharya’s Dakshinamurti Stotram, with reflections, exercises, a forty-day sadhana and guided meditations.',
  },
];
