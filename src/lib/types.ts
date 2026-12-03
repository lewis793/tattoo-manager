export type Status =
  | 'waitlist'
  | 'new'
  | 'messaged'
  | 'quoted'
  | 'booked'
  | 'in_progress'
  | 'completed'
  | 'declined';

export const STATUSES: { value: Status; label: string; client: string }[] = [
  { value: 'waitlist', label: 'Waiting list', client: "You're on my waiting list" },
  { value: 'new', label: 'New', client: 'Enquiry received' },
  { value: 'messaged', label: 'Messaged', client: 'In discussion' },
  { value: 'quoted', label: 'Awaiting deposit', client: 'Quote ready, deposit needed' },
  { value: 'booked', label: 'Booked', client: 'Booked in' },
  { value: 'in_progress', label: 'In progress', client: 'Tattoo in progress' },
  { value: 'completed', label: 'Completed', client: 'Completed' },
  { value: 'declined', label: 'Declined', client: 'Closed' },
];

export const statusLabel = (s: Status) => STATUSES.find((x) => x.value === s)?.label ?? s;

export type Colour = 'black_grey' | 'colour' | 'unsure';
export type SessionType = 'custom' | 'bottomless' | 'flash';
export type ContactMethod = 'instagram' | 'whatsapp' | 'text' | 'messenger';

/** Same scale as her Google Form. */
export const SIZES = [
  'Postage stamp (2cm)', 'Coin (3cm)', 'Key (5cm)', 'Bank card (8cm)', 'Palm (10cm)', 'Can (12cm)', 'Phone (14cm)',
  'Hand (18cm)', 'Book page (21cm)', 'Dinner plate (25cm)', 'A4 paper (29cm)', 'Half sleeve', 'Full sleeve',
  'Full back', 'Full chest', 'Bottomless: multiple sizes',
];

export const TIMINGS = [
  'As soon as you’re taking bookings again',
  'I’m flexible',
  'Within 1-3 months of bookings opening',
];

export const FLEXIBILITY = [
  'Very flexible',
  'Weekdays preferred',
  'Afternoons/evenings preferred',
  'Mornings preferred',
  'Weekends preferred',
  'I’m limited to specific day/time',
];
export const LIMITED = 'I’m limited to specific day/time';

export const CONTACT_METHODS: { value: ContactMethod; label: string; handle: string }[] = [
  { value: 'instagram', label: 'Instagram', handle: 'Your @ (your account needs to be public so I can message you)' },
  { value: 'whatsapp', label: 'WhatsApp', handle: 'WhatsApp number' },
  { value: 'text', label: 'Text message', handle: 'Mobile number' },
  { value: 'messenger', label: 'Facebook Messenger', handle: 'Your Facebook name (please message me first)' },
];

export interface EnquiryInput {
  name: string;
  email: string;
  phone: string;
  dob: string; // yyyy-mm-dd
  contact_method: ContactMethod;
  contact_handle: string;
  returning: boolean;
  session_type: SessionType;
  bottomless_hours: number | null;
  description: string;
  placement: string;
  size: string;
  colour: Colour;
  is_coverup: boolean;
  timing: string;
  flexibility: string;
  availability: string;
}

export interface Enquiry extends EnquiryInput {
  id: string;
  ref: number;
  token: string;
  created_at: string;
  status: Status;
  sessions_estimate: number | null;
  hours_per_session: number | null;
  price_estimate: string;
  deposit_amount: number | null;
  deposit_paid_at: string | null;
  client_says_paid_at: string | null;
  notes: string;
}

export interface EnquirySummary extends Enquiry {
  photo_count: number;
  awaiting_reply: boolean;
  next_session: string | null;
}

export interface Photo {
  id: string;
  enquiry_id: string;
  url: string;
  uploaded_by: 'client' | 'artist';
  created_at: string;
}

export interface Message {
  id: string;
  enquiry_id: string;
  sender: 'client' | 'artist';
  body: string;
  created_at: string;
}

export type SessionStatus = 'scheduled' | 'done' | 'cancelled';

export interface Session {
  id: string;
  enquiry_id: string;
  starts_at: string;
  duration_hours: number;
  status: SessionStatus;
}

export interface UpcomingSession extends Session {
  ref: number;
  name: string;
}

export type Style = 'floral' | 'ornamental' | 'illustrative' | 'script';
export const STYLES: { value: Style; label: string }[] = [
  { value: 'floral', label: 'Fine line & floral' },
  { value: 'ornamental', label: 'Ornamental' },
  { value: 'illustrative', label: 'Illustrative' },
  { value: 'script', label: 'Small & script' },
];

export interface PortfolioItem {
  id: string;
  url: string;
  caption: string;
  style: Style;
  featured: boolean;
  position: number;
  instagram?: string;
}

/** A ready-made design clients can try on and book. */
export interface FlashDesign {
  id: string;
  url: string;
  name: string;
  position: number;
}

export type BooksMode = 'open' | 'waitlist' | 'closed';

export interface Settings {
  studio_name: string;
  artist_name: string;
  monzo_link: string;
  default_deposit: number;
  books_mode: BooksMode;
  waitlist_message: string;
  books_closed_message: string;
  booking_policy: string;
  aftercare: string;
}

export interface EnquiryDetail {
  enquiry: Enquiry;
  photos: Photo[];
  messages: Message[];
  sessions: Session[];
}

export interface PortalView {
  enquiry: Omit<Enquiry, 'notes' | 'id'>;
  messages: Message[];
  sessions: Session[];
  photo_count: number;
  settings: Settings;
}

export interface Api {
  mode: 'demo' | 'supabase';
  // public
  getSettings(): Promise<Settings>;
  listPortfolio(): Promise<PortfolioItem[]>;
  submitEnquiry(input: EnquiryInput, files: File[]): Promise<{ token: string; ref: number }>;
  getPortal(token: string): Promise<PortalView | null>;
  clientPostMessage(token: string, body: string): Promise<void>;
  clientMarkPaid(token: string): Promise<void>;
  clientUploadPhotos(token: string, files: File[]): Promise<void>;
  // artist
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  isSignedIn(): Promise<boolean>;
  listEnquiries(): Promise<EnquirySummary[]>;
  getEnquiry(id: string): Promise<EnquiryDetail | null>;
  updateEnquiry(id: string, patch: Partial<Enquiry>): Promise<void>;
  artistPostMessage(id: string, body: string): Promise<void>;
  addSession(id: string, starts_at: string, duration_hours: number): Promise<void>;
  updateSession(sessionId: string, patch: Partial<Session>): Promise<void>;
  deleteSession(sessionId: string): Promise<void>;
  listSessions(fromIso: string, toIso: string): Promise<UpcomingSession[]>;
  saveSettings(s: Settings): Promise<void>;
  addPortfolio(file: File, caption: string, style: Style): Promise<void>;
  updatePortfolio(id: string, patch: Partial<PortfolioItem>): Promise<void>;
  deletePortfolio(id: string): Promise<void>;
  // flash designs (public read, artist manages)
  listFlash(): Promise<FlashDesign[]>;
  addFlash(file: File, name: string): Promise<void>;
  updateFlash(id: string, patch: Partial<FlashDesign>): Promise<void>;
  deleteFlash(id: string): Promise<void>;
}

export const DEFAULT_SETTINGS: Settings = {
  studio_name: 'Skinjase Tattoo Studio',
  artist_name: 'Mica',
  monzo_link: '',
  default_deposit: 30,
  books_mode: 'waitlist',
  waitlist_message:
    "I'm currently taking some time away on maternity leave, but I'm still taking enquiries for my return. Join my waiting list with as much detail as possible about the tattoo you'd like. Once I have a better idea of my return date and availability, I'll work through the list and contact you to arrange your appointment.",
  books_closed_message: "My books are closed right now. Keep an eye on my Instagram for when they open again.",
  booking_policy:
    'To secure your appointment slot, a deposit is required, which comes off your session price. Please arrive 5 minutes early. If you’re more than 15 minutes late we might need to reschedule, and the full fee still applies. Missing your appointment without notice means your deposit is forfeited.',
  aftercare:
    'Leave the wrap on for 2-4 hours. Wash gently with unscented soap and lukewarm water, pat dry, and apply a thin layer of aftercare balm 2-3 times a day. No swimming, sunbathing or picking for 2-3 weeks.',
};
