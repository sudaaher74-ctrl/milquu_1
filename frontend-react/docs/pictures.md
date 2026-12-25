# Pictures

Pages load slowly on phones when pictures are heavy. Before adding one, run:

    node scripts/compress-picture.js public/img/products/new.png

It writes a WebP copy next to the original. Use the `.webp` address on the site and in the shop's product list.
Aim for under 150 KB: 720 px wide for products, 1000–1200 px for wide photos.
The build leaves WebP files as they are.
