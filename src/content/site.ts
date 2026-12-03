// Everything on the public website that isn't managed in the studio area.
// Words are Mica's own (from her Instagram and waiting list form), lightly trimmed.
import type { FlashDesign, PortfolioItem } from '../lib/types';

export const ARTIST = {
  name: 'Mica Grice',
  firstName: 'Mica',
  pronounce: 'mee-sha',
  tagline: 'Fine line, floral and illustrative tattoos in Stoke-on-Trent',
  instagram: 'micagriceart',
  linktree: 'https://linktr.ee/MicaGriceArt',
  studio: 'Skinjase Tattoo Studio',
  area: 'Stoke-on-Trent',
  postcode: 'ST6 1NT',
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Skinjase+Tattoo+Studio+Stoke-on-Trent+ST6+1NT',
};

export const ABOUT = [
  "I've been tattooing at Skinjase Tattoo Studio since June 2024, and after a lot of watching and practice I got my licence in February 2025.",
  "I've been drawing for as long as I can remember. I studied art at A-Level and then Illustration at university, and I love trying a bit of everything: canvas work, digital art and now tattooing.",
  "Tattooing was definitely a challenge, but I'm loving it: creating all kinds of designs, meeting new people every day, and having a bit of a gossip while we work.",
  "Away from the studio I'm addicted to travelling with my partner, ticking off new countries. I love time with my family and my cats, cooking and baking.",
  "I'm beyond grateful to everyone who has trusted me with something so permanent. None of it goes unnoticed.",
];

export const BOTTOMLESS = [
  { hours: 1, price: 60, tattoos: '1-3' },
  { hours: 2, price: 110, tattoos: '4-6' },
  { hours: 3, price: 150, tattoos: '6-9' },
  { hours: 4, price: 180, tattoos: '9-12' },
];

export const FLASH = [
  { n: 1, price: 35 },
  { n: 2, price: 55 },
  { n: 3, price: 70 },
];

export const PRINTS = {
  title: 'Custom house portraits',
  price: '£30 + postage',
  body: 'A hand-drawn portrait of your home with custom text. Lots of print sizes, or a digital file. A lovely housewarming gift.',
};

export const POLICIES = [
  { title: 'Deposits', body: 'A deposit secures your appointment and comes off your session price. I take deposits by bank transfer or cash.' },
  { title: 'Arriving', body: "I set aside dedicated time for you, so please arrive 5 minutes early. If you're more than 15 minutes late we may need to reschedule or add a slot to finish the piece, and the full fee still applies for the session you were late to." },
  { title: 'No-shows', body: 'If you miss your appointment without telling me, or arrive well past the grace period, it counts as a no-show and your deposit is forfeited.' },
  { title: 'Age', body: 'You need to be 18 or over, with valid ID.' },
];

export const FAQ = [
  { q: 'What is a bottomless session?', a: 'You book a block of time and get as many tattoos as we can fit in. Great for a patchwork of small pieces. Bring a list of ideas and we work through them together.' },
  { q: 'Can I pick an appointment time online?', a: "Not straight away. Every tattoo takes a different amount of time, so I look at your idea first, then offer you a slot that's long enough to do it properly." },
  { q: "I'm not sure about placement or size", a: "That's completely fine. Give me your best guess and we can figure it out together on the day." },
  { q: 'Do you do cover-ups?', a: "Sometimes. Mention it in your enquiry with a photo of the existing tattoo and I'll let you know honestly whether I can help." },
  { q: 'Can I send reference pictures?', a: 'Yes please. You can add photos to your enquiry, and add more later from your own enquiry page.' },
];

export interface Review { text: string; who: string; kind?: string }
export const REVIEWS: Review[] = [
  { text: "Had 2 tattoos by Mica now and wouldn't go to anyone else! She's so talented, takes time to make sure everything is perfect and how you want it and makes you feel at ease. We always end up having a good chat and a giggle. Would recommend to anyone ❤️", who: '@_clw.94' },
  { text: '13!! Tattoos in 3 hours! Ranging in all size and places. Always nails exactly what I want!!!', who: '@kelsiejoynson', kind: 'Bottomless session' },
  { text: "I can't thank you enough, honestly the best experience I have had and extremely thankful that you helped me with placements, they look amazing!!!", who: 'Client' },
  { text: 'My first tattoo, Mica would definitely be my only choice to have any further tattoos with! Very professional (even with my fainting boyfriend)', who: 'First tattoo' },
  { text: 'No matter how wild of a task you give her, she will always smash it out the park!', who: 'Client' },
  { text: 'Fun sessions, very easy to get along with and have a laugh, tattoos are always the best', who: 'Bottomless regular', kind: 'Bottomless session' },
  { text: 'Mica is amazing, she always makes me feel so comfortable from start to finish!', who: 'Client' },
  { text: 'Best tattoo artist around, so lovely to laugh and chat to whilst having a tattoo done ❤️', who: 'Client' },
  { text: "She's absolutely amazing. The only person I trust tattooing me. 💗", who: 'Client' },
  { text: 'Never met a nicer person! Absolutely adore you and the work you do! Love my tats ❤️', who: 'Client' },
  { text: "Fun sessions when I've been, always super chatty and fab tatts ❤️ Definitely my go to", who: 'Client' },
  { text: 'Amazing, love my tattoos, want more done and so lovely to get on with', who: 'Client' },
];

const w = (n: number) => `work/${String(n).padStart(2, '0')}.jpg`;
/** Starting portfolio, used until she manages her own in the studio area. */
export const SEED_PORTFOLIO: PortfolioItem[] = [
  { id: 's01', url: w(1), caption: 'Chrysanthemum, forearm', style: 'floral', featured: true, position: 1 },
  { id: 's12', url: w(12), caption: 'Peonies', style: 'floral', featured: true, position: 2 },
  { id: 's13', url: w(13), caption: 'Highland cow', style: 'illustrative', featured: true, position: 3 },
  { id: 's21', url: w(21), caption: 'Floral spine piece', style: 'floral', featured: true, position: 4 },
  { id: 's19', url: w(19), caption: 'Mermaid and anchor', style: 'illustrative', featured: true, position: 5 },
  { id: 's05', url: w(5), caption: 'Heart dreamcatcher', style: 'ornamental', featured: true, position: 6 },
  { id: 's20', url: w(20), caption: 'Castle and roses', style: 'ornamental', featured: true, position: 7 },
  { id: 's09', url: w(9), caption: 'Lotus with script', style: 'floral', featured: true, position: 8 },
  { id: 's02', url: w(2), caption: 'Ariel', style: 'illustrative', featured: true, position: 9 },
  { id: 's03', url: w(3), caption: 'Lion family', style: 'illustrative', featured: false, position: 10 },
  { id: 's04', url: w(4), caption: 'Botanical wrap', style: 'floral', featured: false, position: 11 },
  { id: 's06', url: w(6), caption: 'Memorial piece', style: 'ornamental', featured: false, position: 12 },
  { id: 's07', url: w(7), caption: 'Matryoshka', style: 'ornamental', featured: false, position: 13 },
  { id: 's08', url: w(8), caption: 'Red leopard', style: 'illustrative', featured: false, position: 14 },
  { id: 's10', url: w(10), caption: 'Wildflower bouquet', style: 'floral', featured: false, position: 15 },
  { id: 's11', url: w(11), caption: 'Simba', style: 'illustrative', featured: false, position: 16 },
  { id: 's14', url: w(14), caption: 'Ornamental wolf', style: 'ornamental', featured: false, position: 17 },
  { id: 's15', url: w(15), caption: 'Wildflowers', style: 'floral', featured: false, position: 18 },
  { id: 's16', url: w(16), caption: 'Happily ever after', style: 'illustrative', featured: false, position: 19 },
  { id: 's17', url: w(17), caption: 'Forever and always', style: 'script', featured: false, position: 20 },
  { id: 's18', url: w(18), caption: 'Moon and flowers', style: 'floral', featured: false, position: 21 },
  { id: 's22', url: w(22), caption: 'Swallows', style: 'script', featured: false, position: 22 },
  { id: 's23', url: w(23), caption: 'Teacup', style: 'illustrative', featured: false, position: 23 },
  { id: 's24', url: w(24), caption: 'Castle and family', style: 'illustrative', featured: false, position: 24 },
];

/** Simple line designs for the try-on until she uploads her own flash in the studio area. */
export const SAMPLE_FLASH: FlashDesign[] = [
  ['sprig', 'Sprig'], ['moon', 'Moon and stars'], ['daisy', 'Daisy'],
  ['sun', 'Sun'], ['heart', 'Heart and leaves'], ['mountain', 'Mountains'],
].map(([f, name], i) => ({ id: `sample-${f}`, url: `flash/${f}.svg`, name, position: i }));
