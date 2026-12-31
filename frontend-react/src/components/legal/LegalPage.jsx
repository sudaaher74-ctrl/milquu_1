import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import SEOHead from '../seo/SEOHead';
import { LEGAL } from '../../data/legal';

export const Section = ({ title, children }) => (
  <section className="space-y-3">
    <h2 className="text-2xl font-bold text-gray-900 font-serif">{title}</h2>
    {children}
  </section>
);

export const List = ({ items }) => (
  <ul className="list-disc pl-5 space-y-2">
    {items.map(([label, text]) => <li key={label}><strong className="text-gray-900">{label}:</strong> {text}</li>)}
  </ul>
);

export const GrievanceOfficer = () => (
  <Section title="Complaints and Grievance Officer">
    <p>
      {LEGAL.grievanceOfficer}, {LEGAL.grievanceDesignation}<br />
      Email: <a className="text-milquu-blue underline" href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a><br />
      Phone: <a className="text-milquu-blue underline" href={`tel:${LEGAL.phone}`}>{LEGAL.phoneDisplay}</a><br />
      Address: {LEGAL.address}
    </p>
    <p>
      We acknowledge every complaint within 48 hours, give you a reference to follow it, and resolve it within one month.
      You can also contact the National Consumer Helpline on 1915.
    </p>
  </Section>
);

export default function LegalPage({ path, title, intro, children }) {
  useEffect(() => { window.scrollTo(0, 0); }, []);
  return (
    <div className="bg-gray-50 min-h-screen pt-28 pb-12">
      <SEOHead path={path} />
      <article className="max-w-3xl mx-auto px-5 sm:px-8 py-10 bg-white rounded-3xl border border-gray-100 text-gray-700 leading-relaxed space-y-8 break-words">
        <header className="space-y-3">
          <h1 className="text-3xl md:text-4xl font-bold font-serif text-milquu-dark">{title}</h1>
          <p className="text-sm text-gray-500">Last updated: {LEGAL.updated}</p>
          <p>{intro}</p>
        </header>
        {children}
        <nav aria-label="Other policies" className="border-t pt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-milquu-blue">
          <Link to="/privacy-policy">Privacy Policy</Link>
          <Link to="/terms">Terms &amp; Conditions</Link>
          <Link to="/refund-policy">Refund &amp; Cancellation</Link>
          <Link to="/contact">Contact</Link>
        </nav>
      </article>
    </div>
  );
}
