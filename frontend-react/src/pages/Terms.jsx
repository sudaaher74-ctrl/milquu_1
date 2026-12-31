import { Link } from 'react-router-dom';
import LegalPage, { GrievanceOfficer, Section } from '../components/legal/LegalPage';
import { LEGAL } from '../data/legal';

export default function Terms() {
  return (
    <LegalPage path="/terms" title="Terms & Conditions"
      intro="These terms apply when you use milquufresh.in or our app, or order from us. Nothing here reduces the rights the law gives you as a consumer.">
      <Section title="Who we are">
        <p>{LEGAL.legalName}<br />{LEGAL.address}<br />Email: {LEGAL.email}<br />Phone: {LEGAL.phoneDisplay}<br />FSSAI Registration No.: {LEGAL.fssai}<br />Website: https://milquufresh.in</p>
      </Section>
      <Section title="Your account">
        <p>You must be 18 or over and give correct contact and delivery details. Keep your password private and tell us quickly if someone else uses your account.</p>
      </Section>
      <Section title="Products and prices">
        <p>Prices are in Indian rupees. You see the total, including any delivery charge and tax, before you confirm. Products depend on daily supply. Fresh milk varies naturally in colour, cream and taste, and photos may differ slightly from the pack. Check the label for ingredients, allergens, storage and use-by date. If we cannot supply an order you have paid for, we refund it in full.</p>
      </Section>
      <Section title="Orders and delivery">
        <p>An order is confirmed when we show or send you a confirmation. We deliver only in the areas we list, in the delivery window shown when you order. The cut-off for next-morning delivery is 9:00 PM. Please make sure we can reach the address and keep milk refrigerated as soon as it arrives.</p>
      </Section>
      <Section title="Milk plans">
        <p>A plan repeats on the days you choose until you pause or cancel it. The price of each delivery is taken from your wallet the evening before. You can pause, skip or cancel from your account before 9:00 PM for the next morning. If your wallet is too low, the plan pauses and no delivery is made. We tell you before a plan price changes.</p>
      </Section>
      <Section title="Payments and wallet">
        <p>Online payments are handled by Razorpay. You can pay by the methods shown at checkout. Wallet money can be used only for our products, earns no interest and cannot be transferred to another customer. You can ask for unused money back as explained in our <Link className="text-milquu-blue underline" to="/refund-policy">Refund &amp; Cancellation Policy</Link>.</p>
      </Section>
      <Section title="Cancellations and refunds">
        <p>We charge no cancellation fee before the cut-off. We refund or replace products that are spoiled, damaged, wrong, missing or not as described, and orders we deliver late, unless the delay was caused by events beyond our control. See the <Link className="text-milquu-blue underline" to="/refund-policy">full policy</Link>.</p>
      </Section>
      <Section title="Fair use">
        <p>Do not misuse the site, place false orders, or try to access another person&apos;s account. We may close an account used for fraud, after returning any money we owe you.</p>
      </Section>
      <Section title="Our responsibility">
        <p>We are responsible for supplying safe products and a service that matches what we describe. We are not responsible for delays caused by events beyond our reasonable control, such as floods or road closures. We do not limit responsibility where the law does not allow it.</p>
      </Section>
      <Section title="Law and changes">
        <p>Indian law applies, and the courts in Navi Mumbai, Maharashtra can hear disputes. You may also use any consumer commission the law allows. Changes are posted here with a new date and do not affect orders already placed.</p>
      </Section>
      <GrievanceOfficer />
    </LegalPage>
  );
}
