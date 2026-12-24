// Fictional local preview accounts. The public directory reads published profiles from Supabase.
import { emptyMaker, emptyProduct, makerSlug } from '../src/utilities/makers.js';
import sageLogo from './sage-and-stone.svg?url';
import wildflowerLogo from './wildflower-goods.svg?url';
import brew from './evening-tea.webm?url';

const photos = import.meta.glob('./images/*.jpg', { eager: true, query: '?url', import: 'default' });
const cover = index => index < 3 ? `/assets/makers/${index}.jpg` : photos[`./images/${index}.jpg`];

const teaPhotos = [
  ['chamomile-tea', 'Chamomile flowers floating in a glass cup of tea'],
  ['herb-spoons', 'Wooden spoons filled with dried herbs and flowers'],
  ['tea-jars', 'Glass jars of loose tea on the blending table'],
  ['tea-pouring', 'Tea being poured from a glass pot in the garden'],
].map(([file, alt]) => ({ url: `/assets/examples/${file}.webp`, alt }));

function profile(details, catalog) {
  const products = catalog.map(([index, name, price, description, alt]) => {
    const slug = makerSlug(name);
    return {
      ...emptyProduct(), name, slug, price: price.toFixed(2), description,
      buy_url: `${details.website}shop/${slug}`,
      images: [{ url: cover(index), alt }, ...(index === 0 ? teaPhotos : [])],
      video: index === 0 ? brew : '',
    };
  });
  return { ...emptyMaker(), ...details, products };
}

const moss = profile({
  name: 'Moss & Fern', slug: 'moss-and-fern',
  website: 'https://mossandfern.example/', logo: '/assets/makers/mark.svg', banner: '/assets/makers/banner.jpg',
  tagline: 'Small-batch botanical goods for the pantry and bath.',
  description: 'We’re two sisters growing herbs in the foothills of the Cascades. Each summer we gather calendula, mint and lavender by hand, then turn the harvest into teas, balms and soaps in our little garden studio.',
}, [
  [0, 'Evening Tea', 18.50, 'Whole chamomile blossoms, lemon balm and a pinch of lavender. We blend each batch by hand and pack it in a reusable 30 g tin.\n\nSteep one teaspoon per cup in hot water for five minutes.', 'A green tin of Moss & Fern Evening Tea surrounded by chamomile blossoms'],
  [1, 'Calendula Balm', 24, 'Calendula flowers steep in sunflower oil for six weeks before we strain the oil and stir in beeswax. The finished balm softens with the warmth of your fingertips.', 'Moss & Fern Calendula Balm with golden calendula flowers'],
  [2, 'Rose Mist', 22, 'We distill fresh rose petals in small batches. This fine spray carries the soft scent of our garden roses, with no added perfume.', 'A bottle of Moss & Fern Rose Mist beside pink roses'],
  [3, 'Lavender Bath Soak', 28, 'Mineral bath salts mixed with whole lavender buds. Each corked glass jar comes with a cotton drawstring bag to keep the petals together in the bath.', 'A corked jar of pink and white bath salts flecked with purple flowers'],
  [4, 'Peppermint Tea', 16, 'We pick our peppermint just before it flowers, then dry the leaves in the shade. Brew it hot or chill a pot for a bright, minty iced tea.', 'A brown paper pouch of peppermint tea beside fresh mint leaves'],
  [5, 'Echinacea Tincture', 26, 'A single-herb extract made with echinacea root from our autumn harvest. We bottle each batch in amber glass with a dropper and a harvest date on the label.', 'An amber dropper bottle with a pink coneflower'],
  [6, 'Sage Soap', 12, 'A hand-cut olive oil soap with finely milled sage leaves. Each speckled bar cures on wooden racks for six weeks before we wrap it in paper.', 'Two pale green bars of sage soap with paper bands'],
  [7, 'Calendula Body Oil', 34, 'Golden calendula petals give this light sunflower oil its color. We leave it unscented so the delicate, grassy fragrance of the flowers comes through.', 'A clear glass bottle of golden body oil next to a calendula bloom'],
  [8, 'Rosemary Salt', 14, 'Flaky sea salt tossed with finely chopped rosemary and a little dried lemon zest. Sprinkle over roasted potatoes or warm focaccia just before serving.', 'A glass jar of rosemary finishing salt and a sprig of rosemary'],
  [9, 'Botanical Candle', 32, 'Fir needle and cedarwood bring the scent of a forest walk indoors. We pour soy wax into amber jars and center each cotton wick by hand.', 'A lit candle in an amber jar against dark evergreen branches'],
  [10, 'Incense', 18, 'Twenty hand-rolled incense sticks with cedar, pine resin and a soft hint of sandalwood. The reusable paper tube keeps the sticks together between uses.', 'A kraft paper tube and four incense sticks in a ceramic holder'],
  [11, 'Apothecary Gift Box', 76, 'Our rose mist, calendula balm and echinacea tincture nestled in shredded paper with flowers from the garden. Include a short note at checkout and we’ll write it by hand.', 'A gift box holding rose mist, calendula balm and echinacea tincture'],
  [12, 'Wildflower Honey', 20, 'A summer harvest from hives at the edge of our herb beds. This amber honey has a light floral finish that pairs well with tea or a slice of warm toast.', 'A clear jar of wildflower honey and a wooden honey dipper'],
  [13, 'Rose Petals', 14, 'Deep pink petals gathered in the morning and dried on mesh screens. Use them to fill a linen sachet or add a splash of color to a handmade wreath.', 'A bowl and paper pouch of dried rose petals'],
  [14, 'Dried Lavender', 15, 'A hand-tied bundle of dried lavender from our summer harvest. Stand the stems in a dry vase or tuck a few buds into a cotton sachet.', 'Purple lavender stems tied with a natural linen ribbon'],
  [15, 'Lemon Ginger Tea', 18, 'Dried lemon peel, sliced ginger root and lemongrass make a bright infusion with a warm finish. Packed loose in a reusable tin.', 'A tea tin beside sliced lemon and fresh ginger root'],
  [16, 'Mint Lip Balm', 8, 'A smooth blend of cocoa butter, beeswax and a touch of peppermint oil. The small paper tube fits easily in a pocket or travel bag.', 'Two paper tubes of mint lip balm with a fresh sprig of mint'],
  [17, 'Eucalyptus Wash', 24, 'A liquid hand soap with a clean eucalyptus scent. The refillable amber pump bottle is made for a busy kitchen or bathroom sink.', 'An amber pump bottle of hand wash with round eucalyptus leaves'],
  [18, 'Stoneware Tea Cup', 38, 'A local potter throws these round cups in small batches. Each one holds about ten ounces and has a roomy handle and a speckled cream glaze.', 'A speckled stoneware cup filled with chamomile tea'],
  [19, 'Herbal Tea Trio', 48, 'Three small tins of loose-leaf tea to sample side by side. Try the mellow chamomile, tart hibiscus and fragrant holy basil on their own or blend them together.', 'Three green tins of chamomile, hibiscus and holy basil tea'],
]);
moss.products[0].seo_title = 'Evening Tea with Chamomile | Moss & Fern';
moss.products[0].seo_description = 'Loose-leaf chamomile, lemon balm and lavender from our garden. Hand-blended in small batches and packed in a reusable 30 g tin.';

const sage = profile({
  name: 'Sage & Stone', slug: 'sage-and-stone',
  website: 'https://sageandstone.example/', logo: sageLogo, banner: '/assets/pages/home/hero.jpg',
  tagline: 'Botanical oils, soaps and balms made in the high desert.',
  description: 'Our workshop looks out over a courtyard of clay pots filled with herbs. We dry the leaves on screens, infuse our oils in glass jars and cut every bar of soap by hand.',
}, [
  [20, 'Sage Oil', 28, 'We steep dried garden sage in jojoba oil, then filter it twice for a clear, golden finish. The amber bottle comes with a glass dropper.', 'Sage oil in an amber dropper bottle surrounded by stone and sage leaves'],
  [21, 'Rose Clay Soap', 14, 'Rose clay gives this hand-cut soap its soft blush color. We scatter a few dried rose petals over each batch before slicing it into bars.', 'Two pink soap bars topped with dried rose petals'],
  [22, 'Desert Balm', 22, 'A pocket-sized tin of beeswax and herb-infused oil with a light rosemary scent. The firm balm melts as you rub it between your hands.', 'An open silver tin of green balm on a sunlit stone'],
]);

const wildflower = profile({
  name: 'Wildflower Goods', slug: 'wildflower-goods',
  website: 'https://wildflowergoods.example/', logo: wildflowerLogo, banner: '/assets/pages/home/herb-image-1.jpg',
  tagline: 'Seasonal syrups, floral honey and cordials for the kitchen.',
  description: 'Our kitchen follows the flowering season, from the first garden roses to the last clusters of elderberries. We work with nearby growers and beekeepers to bottle each harvest in small batches.',
}, [
  [23, 'Elderberry Syrup', 24, 'We simmer ripe elderberries with cane sugar and lemon juice for a rich, tart syrup. Add a splash to sparkling water or drizzle it over vanilla ice cream.', 'A bottle of dark purple elderberry syrup with freshly picked berries'],
  [24, 'Lavender Honey', 19, 'A spoonful of this lavender honey adds a delicate floral note to warm biscuits, plain yogurt or a cup of black tea. Packed in a reusable glass jar.', 'A golden jar of honey with purple lavender flowers'],
  [25, 'Rose Cordial', 26, 'Fragrant rose petals and fresh lemon juice give this cordial its pink hue and bright finish. Mix one part cordial with four parts cold soda water and pour over ice.', 'A corked bottle of pink rose cordial among garden roses'],
]);

export const profiles = [moss, sage, wildflower];
