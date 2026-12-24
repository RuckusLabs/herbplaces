import { bloomOffer } from '../../supabase/functions/_shared/billingCatalog.js';

export const bloomSocialTitle = 'One Instagram Feature and One TikTok Feature';

export const gardenPlanNotes = [
  { number: 1, label: 'free access', text: 'Businesses can request a listing, claim ownership, and correct essential information for free.' },
  { number: 2, label: 'billing terms', text: `Bloom costs ${bloomOffer.label}. It renews monthly until your billing contact cancels in Manage Billing with Stripe. Editing continues through the paid period. Published listings stay visible afterward.` },
  { number: 3, label: 'ownership verification', text: 'Ownership verification is independent of payment. A verified listing is not an endorsement of products or medical advice.' },
];

export const ownerSteps = [
  { title: 'Find your place', text: 'Search by business name or city. If your place is missing, request a free listing and track it in Your Listing Requests.' },
  { title: 'Claim your listing', text: 'Choose Claim This Place on your listing. Sign in, confirm your email and explain your connection to the business.' },
  { title: 'Track your claim', text: 'Our team reviews ownership separately from listing requests. Check My Places for updates. There’s no charge for review.' },
  { title: 'Choose Bloom', text: 'After approval, your billing contact can subscribe in My Places when purchases are open. All approved managers can then edit.' },
];

export const planPages = {
  bloom: {
    name: 'Bloom', icon: 'sun', heroPhoto: '/assets/examples/shop-interior.webp', heroAlt: 'A sunlit botanical shop with a wooden workshop table', heroPosition: 'center 48%', eyebrow: 'For the people behind the place',
    heading: 'Help the right people choose your place.',
    title: 'Bloom | Manage Your Herb Business Listing | Little Herb Places',
    description: `Manage your herb shop, practice or garden listing with Bloom. Share up to 10 photos and your story for ${bloomOffer.label}.`,
    intro: 'Show visitors around your space with photos. List products, services and workshops, then link directly to your shop, booking calendar or class registration page.',
    price: bloomOffer.amount / 100, priceNote: 'USD / month per place · plus applicable tax · renews monthly',
    priceFootnote: 'Prices are in USD, plus applicable tax. Bloom renews monthly until your billing contact cancels in My Places.',
    sectionTitle: 'What’s included in Bloom.',
    sectionIntro: 'Listing requests, ownership claims and essential corrections are free. Bloom lets your team edit your story, photos and links directly on your place page.',
    features: [
      { icon: 'plan-story', title: 'Your Story', text: 'Write a tagline and describe what visitors will find in your shop, garden or practice.' },
      { icon: 'plan-gallery', title: 'Photo Gallery', text: 'Arrange up to 10 photos of your space and choose the cover image visitors see first.' },
      { icon: 'plan-contact', title: 'Hours and Contact Details', text: 'Keep your website and social links alongside your hours, address and phone number so visitors can plan ahead.' },
      { icon: 'plan-social', title: bloomSocialTitle, text: 'Once we verify ownership, we’ll introduce your place with one post on each channel.' },
      { icon: 'plan-connections', title: 'Local Maker Connections', text: 'When we see a good fit, we’ll introduce you to nearby makers. You might stock their products or host a workshop together.' },
      { growthOnly: true, icon: 'plan-action', title: 'Booking and Shopping Links', text: 'Choose one prominent button to send visitors to your online shop, booking calendar, classes or contact page.' },
      { growthOnly: true, icon: 'plan-announcement', title: 'Seasonal Announcements', text: 'Schedule one announcement or offer at a time. Choose when it appears and when it comes down.' },
      { growthOnly: true, icon: 'plan-offerings', title: 'Products and Services', text: 'Feature up to 10 products or services with prices, descriptions, gallery photos and links to shop or book.' },
      { growthOnly: true, icon: 'plan-events', title: 'Workshops and Events', text: 'List up to 10 workshops or events with dates, time zones, locations and links to register.' },
      { growthOnly: true, icon: 'plan-report', title: 'Activity Reports', text: 'Compare profile views and link clicks across two 30-day periods. Download a CSV with daily totals.' },
      { growthOnly: true, emailOnly: true, icon: 'plan-email', title: 'Monthly Email Summary', text: 'Each approved manager can opt in to an email comparing the last two calendar months of activity.' },
      { growthOnly: true, icon: 'plan-access', title: 'Specialties and Accessibility', text: 'Share your specialties, languages spoken and practical details such as step-free entrances or seating for workshops.' },
      { icon: 'plan-team', title: 'Team Access', text: 'One subscription covers every approved manager at your place. Each person signs in with their own account.' },
    ],
    showcaseTitle: 'A look inside a Bloom listing.',
    showcaseText: 'See how a visitor can explore photos, check opening hours and plan a visit to a neighborhood apothecary.',
    showcaseNote: 'Visitors shop, book or register on the sites you link to. Reports count views and clicks. They can’t confirm bookings or sales.',
    faqs: [
      { question: 'Does my place need Bloom to be listed?', answer: 'No. You can request a listing and claim ownership for free. Choose Bloom when you want to edit your story, upload photos and add links.' },
      { question: 'What can I update for free?', answer: 'Ask our team to correct your address, hours, phone number or operating status for free. Approved managers can also make these changes in Essential Details where available.' },
      { question: 'What if my place isn’t in the directory yet?', answer: 'Request a free listing. When our team adds it or finds an existing one, open the listing and submit your claim. Listing approval does not automatically approve you as a manager.' },
      { question: 'When do I pay?', answer: 'Only after our team approves your claim and your billing contact chooses to subscribe in My Places. Approval alone never starts a subscription.' },
      { question: 'Is the price per manager or per place?', answer: `Bloom costs ${bloomOffer.label}. All approved managers are included. Each additional place needs its own subscription.` },
      { question: 'Can I cancel?', answer: 'Yes. Your billing contact can stop the next renewal in My Places under Manage Billing with Stripe. Editing continues through the paid period. Your published listing stays visible afterward.' },
    ],
  },

};

export const getPlanFeatures = (plan, growthEnabled = false, emailReportsEnabled = false) => planPages[plan].features.filter(feature => (!feature.growthOnly || growthEnabled) && (!feature.emailOnly || emailReportsEnabled));
export const getPlanIntro = (plan, growthEnabled = false) => plan === 'bloom' && !growthEnabled
  ? 'Describe your shop, garden or practice, share up to 10 photos and keep your website, social links and hours current on your listing.'
  : planPages[plan].intro;

export const getBusinessPlans = ({ growthEnabled = false, bloomAvailable = false, emailReportsEnabled = false } = {}) => [
  { name: 'Bloom', icon: 'sun', description: 'Help the right people choose your business.', price: `$${bloomOffer.amount / 100}`,
    features: [
      'Your Story and up to 10 Photos', 'Hours, Contact Details, and Links',
      `${bloomSocialTitle} after Ownership Verification`, 'Introductions to Local Makers When There’s a Fit',
      ...(growthEnabled ? ['A Clear Booking or Shopping Action', '10 Products or Services', '10 Workshops or Events', 'Specialties and a Current Announcement', '30-day Activity Report and CSV'] : []),
      ...(growthEnabled && emailReportsEnabled ? ['Optional Monthly Email Summary'] : []), 'All Approved Managers Included',
    ],
    available: bloomAvailable, path: '/the-little-garden/bloom', action: 'Explore Bloom' },
];
