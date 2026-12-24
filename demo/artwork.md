# Maker sample artwork

The built-in ImageGen tool supplied the product photography. The first three files in the public catalog and the banner also illustrate the Maker sales page. The remaining products appear only in the private demo.

| Image group | Workspace files |
| --- | --- |
| Moss & Fern catalog | `public/assets/makers/1.jpg`, `public/assets/makers/2.jpg`, `demo/images/3.jpg` through `demo/images/19.jpg` |
| Moss & Fern header | `public/assets/makers/banner.jpg` |
| Evening Tea detail | `public/assets/makers/0.jpg` |
| Sage & Stone | `demo/images/20.jpg` through `demo/images/22.jpg` |
| Wildflower Goods | `demo/images/23.jpg` through `demo/images/25.jpg` |

The illustrated marks are original SVGs in `public/assets/makers/mark.svg`, `demo/sage-and-stone.svg`, and `demo/wildflower-goods.svg`. The silent eight-second brewing guide is a canvas illustration recorded in `demo/evening-tea.webm`. The other Evening Tea photos come from the project's existing `public/assets/examples` library.

## Image generation prompts

### Moss & Fern catalog

```text
Use case: product-mockup
Produce one single large photographic contact sheet, portrait 4:5 aspect ratio, ideally 2048 x 2560 pixels. Exact rectangular grid: FOUR equal columns across, FIVE equal horizontal rows down. Twenty separate, perfectly square editorial product photographs, arranged edge to edge, zero borders, no gaps or gutters. Every photo has precisely the same dimensions. No margins, no captions or overlaid text, no grid lines. The grid occupies the entire canvas.
Art direction: beautiful modern apothecary still life photography for a small, premium, handcrafted herbal brand "Moss & Fern". Natural product photography, photorealism, sunlit warm neutral linen, off-white plaster and stone surfaces with varying backgrounds in clay, pale sage, oat and cream. Autumnal sunlight from left, botanical leaf shadows, softly blurred backgrounds and tactile textures. Clear readable elegant dark green serif "Moss & Fern" on small cream paper product labels paired with a delicate fern illustration. Product names can be on labels only. Visually distinct compositions, varied camera angles and a different fresh herb or dried flower ingredient styled beside each relevant product. Center and clearly show each whole item; all four edges of EACH square need breathing room. No people. No prices or badges.
Row 1, left to right: cylindrical sage-green tea tin labeled "Evening Tea" styled with chamomile blooms; open amber jar of golden "Calendula Balm" beside orange calendula flowers; elegant amber "Rose Mist" spray bottle with rose petals on pale pink plaster; glass jar of crystalline "Lavender Bath Soak" with a cork stopper and lavender sprig.
Row 2: kraft pouch of peppermint tea with fresh mint leaves; amber dropper bottle of echinacea tincture with purple coneflower; pair of hand-cut sage soap bars wrapped in paper bands; clear glass bottle of golden calendula body oil beside a sunny marigold.
Row 3: small jar of coarse rosemary finishing salt with rosemary; lit botanical candle in amber glass with pine bough on a dark forest green surface; kraft incense tube with several incense sticks and a ceramic holder; open kraft gift box neatly holding three small assorted apothecary products nestled in natural paper shreds.
Row 4: jar of golden wildflower honey with wooden honey dipper; small white ceramic bowl of dry rose petals with kraft pouch; hand-wrapped bundle of dried lavender tied with linen string; tin of lemon ginger tea and a slice of lemon.
Row 5: two cardboard lip balm tubes in front of mint; deep amber bottle of pump hand wash with eucalyptus; ceramic speckled stoneware mug full of freshly steeped chamomile tea; gift set of three different little herbal tea tins against pale sage.
Maintain the exact four columns x five rows square grid with each product confined to its own cell. No heavy vignettes, no glare or flat CGI.
```

### Moss & Fern header

```text
Use case: product-mockup
Reference image: use the first row of the supplied Moss & Fern 20-product catalogue only as the visual identity, real packaging, fonts, colour and label reference. Create a NEW photograph of those four products arranged together in one continuous realistic scene. No contact sheet, no collage, no frames.
Create a panoramic landscape herb studio photograph for a premium botanical maker’s website masthead. Very wide, horizontal 3:1 aspect ratio (e.g. 3072x1024). The website crops to 3.8:1 across the centre, or 2.4:1 on phones. Keep the ENTIRE four hero products inside the central 65 percent of the height, in the middle 55 percent of the width. Step back from the scene to leave airy headroom and foreground. Occupy the full canvas edge to edge. No letterboxing.
Setting: sunlit botanical artisan workshop. Editorial still life on a broad old honey-oak work table where afternoon light pours through the window at upper left. A loose natural fold of flax linen under the products. Lovely little handcrafted grouping viewed front-on at table height with a soft depth of field. The focal point is the real first-row collection from the reference, sharp labels facing the camera. From left to right: closed matte sage green "Evening Tea" tin, open low dark amber "Calendula Balm" jar with golden balm in front, slender amber glass "Rose Mist" spray bottle with black pump, then clear cylindrical cork-topped "Lavender Bath Soak" jar with pink white bath salts and lavender buds. Each has its authentic cream label, elegant black serif "Moss & Fern", tiny illustrated green fern and the product name exactly as shown in the reference.
Style the wider scene with casually set-down freshly cut fern fronds, a few cream chamomile blossoms scattered across the table, a loose calendula flower and dried lavender sprigs. At the LEFT edge, a textured ceramic bowl holding dried golden calendula and an armful of gathered chamomile in a cropped vintage pottery pitcher. At the RIGHT edge, a loose bundle of dried lavender tied with flax string and botanical greenery. In the softly blurred distance are wooden shelves of amber apothecary jars, a glimpse of a sunlit garden and hanging dried herbs. Authentic atelier, luminous natural colours, soft directional late-afternoon shadows, tactile materials. Understated art direction with very realistic analog film photography, no excessive yellow filter. The arrangement feels naturally composed, beautifully handmade. Photorealistic, premium advertising quality. No people or body parts, no oversize type, no text except on packaging, no watermark.
```

### Evening Tea

```text
Use case: product-mockup
High-resolution square 1:1 product photo, a single photograph. From the attached reference contact sheet, isolate and recreate ONLY the top-left square panel at full resolution. Make this one panel fill the entire image, following the original precisely.
The solitary subject is the Moss & Fern Evening Tea tin. Five-sixths of the image height, a cylindrical sage green matte tin with a snug matching sage lid slightly darker at its rim, light cream rectangular paper label with a slight fibrous texture centered on the tin, centered black traditional high-contrast serif text "Moss & Fern" across the top of that label, delicate hand-engraved olive green botanical fern frond angled from lower left to upper right in the middle of the label and the words "Evening Tea" in the same black serif type along the bottom of the label. Typography must be beautiful, exactly spelled, no other lettering. Recreate the tin proportions, scale, styling and camera angle of the first cell. The tin stands on a natural ecru linen cloth on a kitchen worktable with a few white daisy-like chamomile flowers with yellow centres either side, and in the lower left foreground a little hand-carved wooden spoon with dry tea leaves and chamomile amongst them, partly cropped. In the background a warm sunlit muted creamy beige wall with soft blurry shadows of leaves projected on the wall in late afternoon sun. Warm natural side light, soft directionally falling shadows, nuanced greens, tactile linen and real botanical details, quiet earth tones. Sharp product edges and exquisite photographic texture, soft background. Beautiful, highly believable premium editorial still-life photograph. Show the entire tin and lid, with breathing room above and below. No other packaging, no superimposed text or prices, no graphic overlay, no borders, and absolutely no grid. One square product shot.
```

### Sage & Stone and Wildflower Goods

```text
Use case: product-mockup. Create one photorealistic independent makers catalog contact sheet for a private demo of herbal products. EXACT geometrical grid 3 columns by 2 rows of 6 equal square professional photos, landscape sheet 3:2 aspect ratio, edge to edge with absolutely no gutter, margins, dividers or outer border. Each cell is its own separate full-bleed photo square. Six close-up editorial magazine product still lifes in warm natural light with tactile paper labels, true glass, detailed foliage and soft real shadows, elevated artisan design. No callouts or text on the canvas. The label on each product is the only place text occurs. All text precisely spelled.
TOP ROW three separate skincare photos for "Sage & Stone". Texture of limestone, warm muted clay, sage herbs, desert shadows. Elegant minimalist typographic packaging in tactile terracotta and buff paper. Top left: amber glass tall bottle with black dropper on a piece of travertine with a desert sage sprig. Label "Sage & Stone" and "Sage Oil". Top middle: neatly stacked artisan pale pink hand-cut soaps with rose clay speckles wrapped with a single band with "Sage & Stone" and "Rose Clay Soap" and dried rose petals, natural light. Top right: small open round low tin filled with silky pale green balm, lid propped up labeled "Sage & Stone" and "Desert Balm" with a sprig of rosemary.
BOTTOM ROW three separate gourmet herbal pantry photos for "Wildflower Goods". Bright pastoral atmosphere, soft checked linens and a little outdoor greenery at the edges, summery buttercream and pale blue typographic labels, tiny marigold illustration. Bottom left: glass bottle of dark purple elderberry syrup with black cap, fresh berries. Label "Wildflower Goods" and "Elderberry Syrup". Bottom middle: heavy glass jar of glowing amber honey, a few blue lavender stems, label "Wildflower Goods" and "Lavender Honey". Bottom right: glass corked bottle full of luminous pink rose cordial among fresh pink roses, small label "Wildflower Goods" and "Rose Cordial". Framing: subjects well-centered, entire package, dominant, breathing space at all sides, different compositions. Keep the SIX SQUARE photographs equal size.
```
