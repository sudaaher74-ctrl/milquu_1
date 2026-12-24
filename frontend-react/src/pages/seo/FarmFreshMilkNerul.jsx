import { perLitre, milkPrice, A2, POUCH, BUFFALO } from '../../data/prices';
import 'react';
import LocationLandingTemplate from '../../components/seo/LocationLandingTemplate';

const FarmFreshMilkNerul = () => {
  return (<>{<LocationLandingTemplate
      locationName="Nerul"
      slug="farm-fresh-milk-nerul"
      title="Fresh Milk Delivery Nerul | Daily Subscription | MilQuu"
      description="Get A2 milk and buffalo milk, sourced from trusted partners, delivered to your home in Nerul daily."
      keywords="fresh milk nerul, milk delivery nerul, dairy delivery nerul"
      heroSubtitle="Experience the convenience of fresh milk delivered to your door before you even wake up. Serving families across Nerul."
      customFAQs={[
        {
          question: 'Do you deliver to both East and West Nerul?',
          answer: 'Yes, our delivery fleet covers both Nerul East and Nerul West between 4:00 AM and 7:00 AM IST, ensuring all residents receive fresh morning milk with ₹0 delivery fee.'
        },
        {
          question: 'Can I pause my Buffalo Milk subscription when I am away from Nerul?',
          answer: `Yes! Log in to your MilQuuFresh account and pause or skip your Buffalo Milk (${perLitre(BUFFALO)}) or Cow Milk (${perLitre(POUCH)}) subscription anytime before 9:00 PM IST for next-morning deliveries, with zero cancellation charges.`
        }
      ]}
      mainContent={
        <>
          <h2>Fresh Cow Milk (Pouch) Delivery in Nerul — Morning Schedule &amp; Pricing</h2>
          <p>
            MilQuuFresh provides <strong>Fresh Cow Milk (Pouch) in Nerul</strong> (Nerul East &amp; Nerul West) and <strong>Bilona A2 Cow Ghee</strong> between <strong>4:00 AM and 7:00 AM IST</strong>, delivered fresh with ₹0 delivery fee and 0% GST.
          </p>
          <ul>
            <li><strong>Fresh Cow Milk (Pouch):</strong> {milkPrice(POUCH)}</li>
            <li><strong>A2 Gir Cow Milk:</strong> {milkPrice(A2)}</li>
            <li><strong>Premium Buffalo Milk:</strong> {milkPrice(BUFFALO)}</li>
          </ul>

          <h3>Hassle-Free Daily Milk Subscription</h3>
          <p>
            Managing your daily milk requirements has never been easier. Set up a <strong>fresh milk delivery in Nerul</strong> in just a few clicks, and pause or modify your subscription anytime before 9:00 PM IST when you travel out of town.
          </p>
        </>
      }
    />}</>);
};

export default FarmFreshMilkNerul;
