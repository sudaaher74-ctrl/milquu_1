import { perLitre, milkPrice, packPrice, A2, POUCH, BUFFALO, GHEE, PANEER } from '../../data/prices';
import 'react';
import LocationLandingTemplate from '../../components/seo/LocationLandingTemplate';

const OrganicMilkKharghar = () => {
  return (
    <LocationLandingTemplate
      locationName="Kharghar"
      slug="organic-milk-kharghar"
      title="Milk Delivery Kharghar | Fresh Dairy Products | MilQuu"
      description="Looking for fresh dairy products in Kharghar? MilQuu Fresh delivers A2 cow milk, buffalo milk, and desi ghee, sourced from trusted partners, directly to your home."
      keywords="milk delivery kharghar, fresh dairy products kharghar, A2 milk kharghar"
      heroSubtitle="Convenient milk and dairy delivery for households across Kharghar, sourced from trusted partners."
      customFAQs={[
        {
          question: 'Do you deliver fresh paneer and ghee in Kharghar?',
          answer: `Yes! Along with daily milk (${perLitre(POUCH)} Cow Milk (Pouch), ${perLitre(A2)} A2 Gir Cow Milk, ${perLitre(BUFFALO)} Buffalo Milk), you can add Soft Paneer (${packPrice(PANEER)}) and Bilona A2 Cow Ghee (${packPrice(GHEE)}) to your morning delivery in Kharghar.`
        },
        {
          question: 'Are there subscription discounts or extra fees for A2 Gir Cow Milk in Kharghar?',
          answer: 'Every subscription in Kharghar includes ₹0 delivery fee, 0% GST, and full flexibility to pause or skip before 9:00 PM IST with zero penalty.'
        }
      ]}
      mainContent={
        <>
          <h2>Fresh Cow Milk (Pouch) Delivery in Kharghar — Transparent Daily Pricing</h2>
          <p>
            Kharghar families rely on MilQuuFresh for <strong>Fresh Cow Milk (Pouch) in Kharghar</strong>, <strong>A2 Gir Cow Milk</strong>, and <strong>Bilona A2 Cow Ghee</strong> delivered every morning between <strong>4:00 AM and 7:00 AM IST</strong> across Kharghar sectors.
          </p>
          <ul>
            <li><strong>Fresh Cow Milk (Pouch):</strong> {milkPrice(POUCH)}</li>
            <li><strong>A2 Gir Cow Milk:</strong> {milkPrice(A2)}</li>
            <li><strong>Premium Buffalo Milk:</strong> {milkPrice(BUFFALO)}</li>
            <li><strong>Bilona A2 Cow Ghee:</strong> {packPrice(GHEE)} &middot; <strong>Soft Paneer:</strong> {packPrice(PANEER)}</li>
          </ul>

          <h3>Fresh Dairy Products Delivered Daily</h3>
          <p>
            We offer more than just milk. Our range of <strong>fresh dairy products in Kharghar</strong> includes Buffalo Milk, Curd (Dahi), Paneer, and Bilona Cow Ghee — ordered easily with Cash on Delivery, UPI, or wallet billing.
          </p>
        </>
      }
    />
  );
};

export default OrganicMilkKharghar;
