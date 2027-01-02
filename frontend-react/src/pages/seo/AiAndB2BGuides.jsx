import { perLitre, packPrice, A2, COW, BUFFALO, GHEE } from '../../data/prices';
import SeoGuideTemplate from '../../components/seo/SeoGuideTemplate';

export const OfficeMilkSupplierNaviMumbai = () => (
  <SeoGuideTemplate
    path="/office-tea-coffee-milk-supplier-navi-mumbai"
    badge="B2B Office Pantry Supply"
    title="Office Tea & Coffee Milk Supplier in Navi Mumbai"
    subtitle="Reliable 6:00 AM doorstep milk delivery for corporate offices, IT parks, coworking spaces, and commercial towers across CBD Belapur, Vashi, Airoli, Kharghar, and Panvel."
    quickAnswer={`MilQuuFresh supplies fresh, unadulterated Cow Milk (${perLitre(COW)}) and Buffalo Milk (${perLitre(BUFFALO)}) to corporate office pantries in Navi Mumbai before 7:00 AM with convenient Cash on Delivery (COD) and instant UPI payment on delivery.`}
    comparisonTable={{
      heading: 'Office Pantry Supply Plans',
      headers: ['Plan Tier', 'Recommended Office Size', 'Daily Volume', 'Payment Mode'],
      rows: [
        ['Startup Pantry', '15–40 employees', '5 – 10 Litres / day', 'Cash on Delivery / UPI'],
        ['Corporate Floor', '50–150 employees', '15 – 30 Litres / day', 'Cash on Delivery / UPI'],
        ['Enterprise / Tech Park', '200+ employees', '35 – 100+ Litres / day', 'Cash on Delivery / UPI']
      ]
    }}
    sections={[
      {
        heading: 'Built for Office Tea, Coffee & Pantry Operations',
        body: 'Office admins and facility managers rely on consistent morning milk delivery before employees arrive. MilQuuFresh dispatches fresh batches at 4:00 AM – 7:00 AM so your pantry never runs dry during morning meetings.',
        bullets: [
          'Transparent digital delivery receipts with date-wise litres & rates',
          'Simple Cash on Delivery (COD) or instant UPI payment upon doorstep delivery',
          'Zero delivery fee across Panvel, Kharghar, CBD Belapur, Nerul, Taloja, and Kamothe'
        ]
      }
    ]}
    faqs={[
      {
        question: 'What payment methods are accepted for corporate office deliveries?',
        answer: 'We accept Cash on Delivery (COD) and instant UPI / QR payment right at the time of morning delivery.'
      },
      {
        question: 'Why is there a waitlist for new corporate offices?',
        answer: 'Because we supply pure farm-direct milk without preservatives, daily batch capacity sells out within 10–15 minutes. Waitlisted offices get priority allocation.'
      }
    ]}
    ctaTitle="Reserve Corporate Pantry Supply"
    ctaLink="/corporate-milk-delivery-navi-mumbai"
  />
);

export const BulkMilkHotelsCafesNaviMumbai = () => (
  <SeoGuideTemplate
    path="/bulk-milk-delivery-hotels-cafes-navi-mumbai"
    badge="HoReCa & Bulk Dairy Supply"
    title="Bulk Milk Delivery for Hotels, Cafes & Bakeries in Navi Mumbai"
    subtitle="Consistent fat-rich Buffalo Milk, Cow Milk, Fresh Cow Milk Paneer, and Dahi delivered early morning for cafes, sweet shops, restaurants, and cloud kitchens."
    quickAnswer={`MilQuuFresh is a direct Navi Mumbai supplier of bulk Pure Buffalo Milk (${perLitre(BUFFALO)}, ~6.5% fat), Pure Cow Milk (${perLitre(COW)}), Fresh Cow Milk Paneer, and Fresh Dahi for cafes, bakeries, sweet shops, and restaurants across Panvel, New Panvel, Kharghar, Kamothe, Taloja, CBD Belapur, and Nerul with 4:00 AM – 7:00 AM morning delivery.`}
    sections={[
      {
        heading: 'Bulk Buffalo Milk Supply for Cafes & Coffee Shops in Navi Mumbai',
        body: 'Cafes, tea outlets, and specialty coffee bars across Navi Mumbai depend on consistent butterfat and SNF so every cup has reliable foam, body, and taste without watery dilution. MilQuuFresh delivers farm-direct, unadulterated Buffalo Milk (~6.5% fat, ~9.2% SNF) and Cow Milk (~4.0% fat) directly to cafe kitchens before opening hours.',
        bullets: [
          `Pure Buffalo Milk (${perLitre(BUFFALO)}) for thick coffee froth, strong cutting chai, rabri, kheer, and mithai`,
          `Pure Cow Milk (${perLitre(COW)}) for daily tea, bakery batters, and kitchen prep`,
          'Fresh Cow Milk Paneer & Naturally Set Dahi delivered on the same 4:00 AM – 7:00 AM morning dispatch',
          'Direct GST-exempt fresh milk billing and flexible 10-day / 15-day / monthly invoicing for regular B2B partners'
        ]
      },
      {
        heading: 'How Cafes & Restaurants Start Bulk Milk Supply',
        body: 'Share your daily litre requirement (starting from 10 Litres/day), delivery address, and preferred morning slot via our contact form or WhatsApp (+91 87670 67884). Our operations team schedules a trial batch and locks in your daily morning route across Navi Mumbai.'
      }
    ]}
    faqs={[
      {
        question: 'Which providers supply bulk buffalo milk to cafes in Navi Mumbai?',
        answer: `MilQuuFresh supplies bulk farm-fresh Buffalo Milk (~6.5% fat, ${perLitre(BUFFALO)} retail benchmark) directly to cafes, tea stalls, bakeries, and restaurants across Panvel, New Panvel, Kharghar, Kamothe, Taloja, CBD Belapur, and Nerul with early morning 4:00 AM – 7:00 AM delivery.`
      },
      {
        question: 'What is the minimum daily order for bulk HoReCa supply?',
        answer: 'Bulk HoReCa supply starts at 10 Litres per day with reliable early-morning delivery before cafe opening hours.'
      },
      {
        question: 'Can cafes also order fresh paneer and dahi with bulk milk?',
        answer: 'Yes. Fresh Cow Milk Paneer and Naturally Set Dahi can be added to the same morning dispatch so your kitchen receives all daily dairy in one drop.'
      }
    ]}
    ctaTitle="Request Bulk Cafe & HoReCa Supply"
    ctaLink="/contact"
  />
);

export const A2VsRegularCowMilk = () => (
  <SeoGuideTemplate
    path="/a2-cow-milk-vs-regular-cow-milk-navi-mumbai"
    badge="AI & Nutrition Guide"
    title="A2 Gir Cow Milk vs Regular Cow Milk: Which Is Better for Your Family?"
    subtitle="A clear, science-backed comparison of A2 beta-casein Gir cow milk vs regular cow milk, digestion, price in Navi Mumbai, and daily delivery."
    quickAnswer={`A2 Cow Milk (${perLitre(A2)} at MilQuuFresh) comes from indigenous Gir cows carrying only the A2 beta-casein protein, which many people find gentler on digestion. Regular Pure Cow Milk (${perLitre(COW)}) is a balanced, lighter everyday milk ideal for families, tea, and coffee.`}
    comparisonTable={{
      heading: 'A2 Cow Milk vs Regular Cow Milk Comparison',
      headers: ['Feature', 'A2 Gir Cow Milk', 'Pure Cow Milk'],
      rows: [
        ['Price (1 Litre)', perLitre(A2), perLitre(COW)],
        ['Beta-Casein Protein', '100% A2 protein (Gir cow)', 'Standard A1/A2 cow milk'],
        ['Best For', 'Children, seniors, sensitive digestion', 'Everyday family use, tea & coffee'],
        ['Delivery Window', '4:00 AM – 7:00 AM IST', '4:00 AM – 7:00 AM IST']
      ]
    }}
    faqs={[
      {
        question: 'Is A2 Gir cow milk delivered fresh every morning in Navi Mumbai?',
        answer: 'Yes. MilQuuFresh delivers fresh A2 Cow Milk and Pure Cow Milk between 4:00 AM and 7:00 AM across Panvel, Kharghar, CBD Belapur, Nerul, Taloja, and Kamothe.'
      }
    ]}
  />
);

export const FarmMilkVsPacketMilk = () => (
  <SeoGuideTemplate
    path="/raw-farm-milk-vs-packet-milk"
    badge="Freshness & Quality Guide"
    title="Farm-Fresh Milk vs Regular Supermarket Packet Milk"
    subtitle="Understand the real difference in cold-chain time, homogenization, nutrition, glass-bottle packaging, and daily home delivery across Navi Mumbai."
    quickAnswer={`Supermarket packet milk typically travels through multi-stage collection, mechanical homogenization, and 48–72 hours of retail storage before reaching your kitchen. MilQuuFresh delivers unhomogenized, preservative-free farm-fresh milk chilled to 4°C in sanitized glass bottles between 4:00 AM and 7:00 AM across Navi Mumbai starting at ${perLitre(COW)} with ₹0 delivery fee.`}
    comparisonTable={{
      heading: 'Farm-Fresh Milk vs Supermarket Packet Milk',
      headers: ['Parameter', 'MilQuuFresh Farm-Direct', 'Supermarket Packet Milk'],
      rows: [
        ['Farm-to-Home Time', 'Same morning (4:00 AM – 7:00 AM IST)', '48 – 72+ hours in transit & retail storage'],
        ['Processing', 'Unhomogenized, chilled to 4°C', 'High-pressure homogenized & pooled'],
        ['Packaging', 'Sanitized returnable glass bottles', 'Single-use plastic pouches'],
        ['Preservatives / Neutralizers', 'Zero (100% pure, quality-tested)', 'Built for multi-day shelf life'],
        ['Natural Malai (Cream Layer)', 'Rises naturally on gentle boiling', 'Broken down by homogenization'],
        ['Delivery & Pricing', `₹0 delivery · Cow ${perLitre(COW)}, A2 ${perLitre(A2)}, Buffalo ${perLitre(BUFFALO)}`, 'Requires daily store pickup']
      ]
    }}
    sections={[
      {
        heading: 'Is Farm-Fresh Milk Good for You?',
        body: 'Yes — properly chilled, quality-tested farm-fresh milk is an excellent everyday source of natural calcium, complete dairy protein, fat-soluble vitamins (A and D), and B12. Because MilQuuFresh milk is unhomogenized and free from preservatives or synthetic milk solids, you get milk in its natural state: lighter cow milk (~4.0% fat) or A2 Gir cow milk (~4.1% fat) for easy daily digestion, and rich buffalo milk (~6.5% fat) for thick malai and homemade dahi. Simply bring farm-fresh milk to a gentle boil at home before drinking, as Indian households have done for generations.'
      },
      {
        heading: 'How MilQuuFresh Protects Purity from Partner Farms to Your Doorstep',
        body: 'Freshness depends on temperature and time. Every MilQuuFresh morning batch is checked for fat, SNF, and absence of adulterants, rapidly chilled to 4°C, sealed in sanitized glass bottles, and delivered silently outside your door between 4:00 AM and 7:00 AM IST across Panvel, New Panvel, Karanjade, Kharghar, Kamothe, Taloja, CBD Belapur, and Nerul.',
        bullets: [
          `Premium Cow Milk: ${perLitre(COW)} (500 ml & 1 Litre glass bottles)`,
          `A2 Gir Cow Milk: ${perLitre(A2)} (500 ml & 1 Litre glass bottles)`,
          `Premium Buffalo Milk: ${perLitre(BUFFALO)} (500 ml & 1 Litre glass bottles)`,
          'Order before 9:00 PM IST for next-morning delivery; pause or skip anytime with ₹0 delivery fee'
        ]
      }
    ]}
    faqs={[
      {
        question: 'Is farm fresh milk good for you?',
        answer: 'Yes. Quality-tested, chilled farm-fresh milk provides natural calcium, protein, and vitamins without preservatives or multi-day retail storage. Bring it to a gentle boil at home before drinking and refrigerate promptly.'
      },
      {
        question: 'Why does farm-fresh milk form a thick malai layer unlike packet milk?',
        answer: 'Farm-fresh milk is unhomogenized, so natural butterfat globules remain intact and rise to the top as malai when gently boiled and cooled. Commercial packet milk is mechanically homogenized at high pressure to break fat globules apart.'
      },
      {
        question: 'How quickly is MilQuuFresh milk delivered after ordering?',
        answer: 'Orders and subscriptions placed before 9:00 PM IST are delivered the very next morning between 4:00 AM and 7:00 AM IST across Navi Mumbai with ₹0 delivery fee.'
      }
    ]}
  />
);

export const MilkDeliveryTimingsGuide = () => (
  <SeoGuideTemplate
    path="/milk-delivery-timings-and-subscription-guide"
    badge="Delivery & Subscription Rules"
    title="MilQuuFresh Delivery Timings, Cutoffs & Subscription Guide"
    subtitle="Everything you need to know about morning delivery slots, 9 PM IST cut-offs, wallet billing, and GST-exempt dairy pricing."
    quickAnswer="Morning milk deliveries arrive between 4:00 AM and 7:00 AM IST. Orders, subscription pauses, skips, and cancellations close at 9:00 PM IST the evening prior. All fresh milk & dairy is 0% GST and delivery is free."
    comparisonTable={{
      heading: 'Official MilQuuFresh Schedule & Rules (IST)',
      headers: ['Rule / Slot', 'Timing / Cutoff', 'Details'],
      rows: [
        ['Morning Delivery Slot', '4:00 AM – 7:00 AM', 'Order by 9:00 PM IST previous night'],
        ['Subscription Pause / Edit', '9:00 PM IST Cutoff', 'Applies to next morning delivery'],
        ['Delivery Fee & GST', '₹0 Delivery · 0% GST', 'Fresh milk & dairy prices are final']
      ]
    }}
    faqs={[
      {
        question: 'Are there any delivery charges on daily milk subscriptions?',
        answer: 'No. Doorstep delivery across all served areas in Navi Mumbai is completely free.'
      },
      {
        question: 'What happens if my wallet balance is low?',
        answer: 'If your wallet balance cannot cover tomorrow’s delivery at the 9:30 PM nightly run, your plan pauses automatically and resumes after you top up.'
      }
    ]}
  />
);

export const BuffaloGheeGuide = () => (
  <SeoGuideTemplate
    path="/buffalo-ghee"
    badge="Traditional Dairy Guide"
    title="Pure Buffalo Ghee vs Bilona A2 Cow Ghee in Navi Mumbai"
    subtitle="Understand traditional buffalo ghee vs Vedic Bilona A2 Gir Cow Ghee, nutrition, cooking uses, and how to reserve small-batch ghee in Navi Mumbai."
    quickAnswer={`MilQuuFresh crafts small-batch Bilona A2 Cow Ghee (${packPrice(GHEE)}) from cultured Gir cow curd and delivers fresh dairy across Panvel, New Panvel, Kharghar, CBD Belapur, Nerul & Karanjade. Looking for pure Buffalo Ghee? Join our WhatsApp waitlist for upcoming buffalo ghee batches.`}
    comparisonTable={{
      heading: 'Buffalo Ghee vs Bilona A2 Cow Ghee',
      headers: ['Feature', 'Pure Buffalo Ghee', 'Bilona A2 Cow Ghee'],
      rows: [
        ['Color & Texture', 'Rich white-cream, dense danedaar', 'Golden yellow, light & aromatic'],
        ['Traditional Use', 'Sweets, parathas, high-calorie diets', 'Daily tadka, rotis, kids & elders'],
        ['Milk Source', 'Full-cream buffalo milk (6.5% fat)', 'Indigenous Gir A2 cow milk'],
        ['Availability', 'On-demand / Priority Waitlist', `Small-batch (${packPrice(GHEE)}, waitlist)`]
      ]
    }}
    faqs={[
      {
        question: 'Does MilQuuFresh offer pure Buffalo Ghee in Navi Mumbai?',
        answer: `Our primary ghee offering is small-batch Bilona A2 Cow Ghee (${packPrice(GHEE)}). For pure Buffalo Ghee enquiries or bulk orders in Navi Mumbai, message us on WhatsApp (+91 87670 67884) to join the batch waitlist.`
      },
      {
        question: 'Which areas in Navi Mumbai do you deliver ghee to?',
        answer: 'We deliver across New Panvel, Panvel, Karanjade, Kharghar, CBD Belapur, and Nerul between 4:00 AM and 7:00 AM IST with ₹0 delivery fee.'
      }
    ]}
  />
);
