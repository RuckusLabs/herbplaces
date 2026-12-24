import { bloomOffer } from '../../supabase/functions/_shared/billingCatalog.js';
import { makerOffer } from '../../supabase/functions/_shared/makerBilling.js';

export const makerSalesPath = '/the-little-garden/maker';
export const makerCheckoutEnabled = import.meta.env?.VITE_MAKER_CHECKOUT_ENABLED === 'true';
export const makerCheckoutNotice = 'We’re not accepting new Maker memberships right now.';

// A session may expire during checkout. Only carry the two known Stripe
// return states through sign-in, never a user-supplied redirect URL.
export function makerAccountPath(signedIn, billing) {
  const target = ['returned', 'canceled'].includes(billing) ? `/my-maker?billing=${billing}` : '/my-maker';
  return signedIn ? target : '/login?next=' + encodeURIComponent(target);
}
export const makerSignInPath = makerAccountPath(false);

// Shared by the interactive plans and their static search pages.
export const makerPlan = {
  heading: 'Meet the people who’ll love what you make.',
  intro: 'Sell herbal goods online? Showcase up to 20 products, get featured on Instagram and TikTok, and connect with independent shop owners. No storefront required.',
  features: [
    { icon: 'line-leaf', title: 'Your Story, Logo and Banner', body: 'Give your business a home in the searchable Makers directory. Shoppers can find you by name or by what you make.' },
    { icon: 'line-bag', title: 'Up to 20 Product Pages', body: 'Each product gets up to five photos, an optional video, a description, a USD price and a link to your own shop or checkout.' },
    { icon: 'search', title: 'Built-In Search Tools', body: 'Get a shareable link and automatic SEO for your profile and each product. Preview and edit search titles and descriptions.' },
    { icon: 'grid', title: 'Control over Every Update', body: 'Choose a cover photo, reorder products and save private drafts. Preview your work and publish directly when you’re ready.' },
  ],
  reach: [
    { title: 'One Instagram Feature', body: 'We’ll introduce your business on the Little Herb Places Instagram and share the story behind a product you make.',
      image: '/assets/makers/0.jpg', alt: 'Moss & Fern Evening Tea', icon: 'instagram' },
    { title: 'One TikTok Feature', body: 'We’ll feature you on TikTok, too. Give people a look at your process, from choosing the herbs to pouring the first cup.',
      image: '/assets/examples/tea-pouring.webp', alt: 'A maker pouring ruby-colored herbal tea', icon: 'tiktok' },
    { title: 'Meet Retail Shop Owners', body: 'Shop owners can find you in the directory and contact you through your website. We’ll also make personal introductions when there’s a good fit.',
      image: '/assets/examples/shop-interior.webp', alt: 'A sunlit independent herb shop', icon: 'line-shop' },
  ],
  faqs: [
    { question: 'Do I need a physical shop?', answer: 'No. Makers have their own directory, separate from the places map. You don’t need a street address or a place claim.' },
    { question: 'How do I start selling?', answer: 'Once you activate your membership through Stripe, you can build and publish your profile yourself. Customers buy from your own shop, where you handle payment, shipping and support.' },
    { question: 'How often will you feature my business?', answer: 'Membership includes one feature on Instagram and one on TikTok. These are one-time features for each maker.' },
    { question: 'How can retailers get in touch?', answer: 'Link your website and include a wholesale contact there. Shop owners can reach you directly. We’ll make introductions when we see a fit. Each shop decides what to stock.' },
    { question: 'What happens if I cancel?', answer: 'You keep access through your current term. When it ends, your profile stays visible, editing pauses and products are hidden until you renew. You can also unpublish your profile.' },
  ],
};

export const comparison = {
  heading: 'What kind of business do you run?',
  intro: 'Start with a place people can visit or introduce products you sell online.',
  free: 'Request a place, claim ownership and correct essential details for free.',
  terms: 'Prices in USD, plus applicable tax. Paid plans renew monthly until canceled.',
  claim: 'Claiming is free and ownership approval comes before payment.',
};

export function comparisonPlans(growthEnabled, signedIn = false, checkoutEnabled = makerCheckoutEnabled) {
  return [
    {
      name: 'Bloom', icon: 'line-shop', audience: 'I have a physical location',
      image: '/assets/examples/shop-interior.webp', alt: 'An independent herb shop',
      price: bloomOffer.amount / 100, period: 'month per place',
      features: [
        'Profile on the places map', 'Story, contact details and up to 10 photos',
        growthEnabled ? 'Products, workshops and activity reports' : 'Website and social links',
        'One Instagram feature and one TikTok feature after ownership verification', 'Introductions to local makers when there’s a fit',
      ],
      action: 'Find or Claim My Place', path: '/the-little-garden/start?plan=bloom',
      secondary: 'Explore Bloom', secondaryPath: '/the-little-garden/bloom',
    },
    {
      name: 'Maker', icon: 'line-bag', audience: 'I sell products online',
      image: '/assets/makers/banner.jpg', alt: 'Herbal goods in a home studio',
      price: makerOffer.amount / 100, period: 'month',
      features: ['Branded profile and up to 20 products', 'One Instagram feature and one TikTok feature', 'Retail connections and links to your shop'],
      action: 'Explore Maker Membership', path: makerSalesPath,
      secondary: checkoutEnabled ? 'Start a Maker Profile' : signedIn ? 'My Maker Profile' : 'Explore Makers',
      secondaryPath: signedIn ? '/my-maker' : checkoutEnabled ? makerSalesPath + '#offer' : '/makers',
      notice: checkoutEnabled ? '' : makerCheckoutNotice,
    },
  ];
}
