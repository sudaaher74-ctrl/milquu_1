import { perLitre, packPrice, A2, POUCH, BUFFALO, GHEE } from '../../data/prices';
import SeoGuideTemplate from '../../components/seo/SeoGuideTemplate';

export const OfficeMilkSupplierNaviMumbai = () => (
  <SeoGuideTemplate
    path="/office-tea-coffee-milk-supplier-navi-mumbai"
    badge="B2B Office Pantry Supply"
    title="Office Tea & Coffee Milk Supplier in Navi Mumbai"
    subtitle="Reliable 6:00 AM doorstep milk delivery for corporate offices, IT parks, coworking spaces, and commercial towers across CBD Belapur, Vashi, Airoli, Kharghar, and Panvel."
    quickAnswer={`MilQuuFresh supplies fresh, unadulterated Cow Milk (${perLitre(POUCH)}) and Buffalo Milk (${perLitre(BUFFALO)}) to corporate office pantries in Navi Mumbai before 7:00 AM with convenient Cash on Delivery (COD) and instant UPI payment on delivery.`}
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
    subtitle="Consistent fat-rich Buffalo Milk, Cow Milk, Fresh Malai Paneer, and Dahi delivered early morning for cafes, sweet shops, restaurants, and cloud kitchens."
    quickAnswer="MilQuuFresh supplies bulk Pure Cow Milk, rich Buffalo Milk (ideal for specialty coffee, tea, and sweets), and Fresh Paneer to cafes, bakeries, and restaurants across Navi Mumbai with morning 4–7 AM delivery."
    sections={[
      {
        heading: 'Why Cafes, Bakeries & Restaurants Choose MilQuuFresh',
        body: 'Consistent milk fat and zero water adulteration directly improve espresso microfoam, chai thickness, and homemade paneer/curd yield.',
        bullets: [
          `Pure Buffalo Milk (${perLitre(BUFFALO)}) for thick coffee froth, rabri, kheer, and mithai`,
          `Pure Cow Milk (${perLitre(POUCH)}) for daily tea, bakery batters, and kitchen prep`,
          'Fresh Malai Paneer & Dahi delivered on the same morning dispatch'
        ]
      }
    ]}
    faqs={[
      {
        question: 'What is the minimum daily order for bulk HoReCa supply?',
        answer: 'Bulk HoReCa supply starts at 10 Litres per day with flexible morning and evening delivery slots.'
      }
    ]}
    ctaTitle="Join Bulk Dairy Waitlist"
    ctaLink="/corporate-milk-delivery-navi-mumbai"
  />
);

export const A2VsRegularCowMilk = () => (
  <SeoGuideTemplate
    path="/a2-cow-milk-vs-regular-cow-milk-navi-mumbai"
    badge="AI & Nutrition Guide"
    title="A2 Gir Cow Milk vs Regular Cow Milk: Which Is Better for Your Family?"
    subtitle="A clear, science-backed comparison of A2 beta-casein Gir cow milk vs regular cow milk, digestion, price in Navi Mumbai, and daily delivery."
    quickAnswer={`A2 Cow Milk (${perLitre(A2)} at MilQuuFresh) comes from indigenous Gir cows carrying only the A2 beta-casein protein, which many people find gentler on digestion. Regular Pure Cow Milk (${perLitre(POUCH)}) is a balanced, lighter everyday milk ideal for families, tea, and coffee.`}
    comparisonTable={{
      heading: 'A2 Cow Milk vs Regular Cow Milk Comparison',
      headers: ['Feature', 'A2 Gir Cow Milk', 'Pure Cow Milk'],
      rows: [
        ['Price (1 Litre)', perLitre(A2), perLitre(POUCH)],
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
    subtitle="Understand the difference in cold-chain time, preservatives, processing, and why MilQuuFresh batches sell out within 10–15 minutes."
    quickAnswer="Supermarket packet milk can sit in multi-stage supply chains for 48–72 hours before reaching your fridge. MilQuuFresh dispatches same-day farm-sourced batches between 4:00 AM and 7:00 AM across Navi Mumbai with zero preservatives."
    comparisonTable={{
      heading: 'Farm-Fresh Milk vs Packet Milk',
      headers: ['Parameter', 'MilQuuFresh Farm-Direct', 'Supermarket Packet Milk'],
      rows: [
        ['Farm-to-Home Time', 'Same morning (4 AM – 7 AM)', '48 – 72+ hours in transit'],
        ['Preservatives / Neutralizers', 'Zero (100% pure)', 'Varies by multi-day cold chain'],
        ['Delivery Convenience', 'Doorstep by 7:00 AM daily', 'Requires store pickup'],
        ['Batch Availability', 'Limited daily capacity (sells out in 10–15 min)', 'Mass industrial stock']
      ]
    }}
    faqs={[
      {
        question: 'Why does MilQuuFresh sell out in 10 to 15 minutes?',
        answer: 'We do not stockpile multi-day factory milk. Each morning batch is strictly capped to fresh farm supply across Navi Mumbai and Mumbai.'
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
