import { perLitre, milkPrice, packPrice, A2, COW, BUFFALO, GHEE, PANEER } from '../../data/prices';
import 'react';
import { Link } from 'react-router-dom';
import LocationLandingTemplate from '../../components/seo/LocationLandingTemplate';

const OrganicMilkKharghar = () => {
  return (
    <LocationLandingTemplate
      locationName="Kharghar"
      slug="organic-milk-kharghar"
      title="Fresh Milk Delivery in Kharghar | Cow, A2 & Buffalo Milk | MilQuuFresh"
      description={`Order farm-fresh cow milk (${perLitre(COW)}), A2 Gir cow milk (${perLitre(A2)}), buffalo milk (${perLitre(BUFFALO)}), fresh dahi, cow milk paneer & Bilona ghee in Kharghar. Delivered 4–7 AM with ₹0 delivery fee.`}
      keywords="milk delivery kharghar, fresh cow milk kharghar, A2 milk kharghar, buffalo milk kharghar, fresh dairy products kharghar"
      heroSubtitle="Farm-fresh cow milk, A2 Gir cow milk, and buffalo milk delivered in returnable glass bottles every morning between 4:00 AM and 7:00 AM across Kharghar sectors."
      customFAQs={[
        {
          question: 'Which Kharghar sectors does MilQuuFresh deliver to?',
          answer: 'Our morning delivery team covers residential societies across Kharghar sectors (including Sectors 2, 4, 6, 7, 10, 11, 12, 15, 19, 20, 21, 34, and 35) between 4:00 AM and 7:00 AM IST.'
        },
        {
          question: 'Do you deliver fresh paneer, dahi, and ghee in Kharghar?',
          answer: `Yes! Along with daily milk (${perLitre(COW)} Cow Milk, ${perLitre(A2)} A2 Gir Cow Milk, ${perLitre(BUFFALO)} Buffalo Milk), you can add Fresh Dahi (${packPrice('fresh-dahi')}), Cow Milk Paneer (${packPrice(PANEER)}), and Bilona A2 Cow Ghee (${packPrice(GHEE)}) to your morning delivery in Kharghar.`
        },
        {
          question: 'How soon does delivery start in Kharghar after subscribing?',
          answer: 'Orders and subscriptions placed before 9:00 PM IST start delivering the very next morning between 4:00 AM and 7:00 AM IST.'
        },
        {
          question: 'Are there subscription discounts or extra fees for A2 Gir Cow Milk in Kharghar?',
          answer: 'Every subscription in Kharghar includes ₹0 delivery fee, 0% GST, no minimum order, and full flexibility to pause or skip before 9:00 PM IST with zero penalty.'
        }
      ]}
      mainContent={
        <>
          <h2>Fresh Milk Delivery in Kharghar — Transparent Daily Pricing</h2>
          <p>
            Kharghar families rely on MilQuuFresh for <strong>Fresh Cow Milk in Kharghar</strong>, <strong>A2 Gir Cow Milk</strong>, <strong>Premium Buffalo Milk</strong>, and <strong>Bilona A2 Cow Ghee</strong> delivered every morning between <strong>4:00 AM and 7:00 AM IST</strong> in sanitized glass bottles with <strong>₹0 delivery fee</strong> and <strong>0% GST</strong>.
          </p>
          <ul>
            <li><strong>Premium Cow Milk:</strong> {milkPrice(COW)} — light, unadulterated whole cow milk (~4.0% fat)</li>
            <li><strong>A2 Gir Cow Milk:</strong> {milkPrice(A2)} — pure A2 beta-casein milk from indigenous Gir cows (~4.1% fat)</li>
            <li><strong>Premium Buffalo Milk:</strong> {milkPrice(BUFFALO)} — full-cream ~6.5% fat milk for thick chai, malai, and homemade curd</li>
            <li><strong>Fresh Dahi (Curd):</strong> {packPrice('fresh-dahi')} — naturally set probiotic dahi</li>
            <li><strong>Fresh Cow Milk Paneer:</strong> {packPrice(PANEER)} — soft, lemon-curdled cow milk paneer</li>
            <li><strong>Bilona A2 Cow Ghee:</strong> {packPrice(GHEE)} — hand-churned granular A2 cow ghee</li>
          </ul>

          <h3>How to Order Daily Milk in Kharghar</h3>
          <ol>
            <li>Pick your milk and pack size (500 ml or 1 Litre) on <Link to="/subscribe">milquufresh.in/subscribe</Link> or order one-time from <Link to="/products">milquufresh.in/products</Link>.</li>
            <li>Select <strong>Kharghar</strong> as your locality and enter your sector, tower/wing, and flat number.</li>
            <li>Recharge your MilQuuFresh Wallet via UPI or Card. Subscriptions confirmed before <strong>9:00 PM IST</strong> arrive silently outside your door between <strong>4:00 AM and 7:00 AM IST</strong> the next morning.</li>
          </ol>

          <h3>Fresh Dairy Products Delivered Daily Across Kharghar</h3>
          <p>
            Whether you live near Central Park, Utsav Chowk, Shilp Chowk, or the Sector 35 belt, our cold-chain morning dispatch brings chilled, preservative-free milk straight to your doorstep before school tiffins and morning tea. Pause, skip, or change quantities anytime before 9:00 PM IST with automatic wallet tracking.
          </p>
          <p>
            Explore <Link to="/glass-bottle-milk-delivery">how our returnable glass bottle delivery works</Link> or compare <Link to="/a2-cow-milk-vs-regular-cow-milk-navi-mumbai">A2 Gir cow milk vs regular cow milk</Link>.
          </p>
        </>
      }
    />
  );
};

export default OrganicMilkKharghar;
