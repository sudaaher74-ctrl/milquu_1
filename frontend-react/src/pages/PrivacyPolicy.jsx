import LegalPage, { GrievanceOfficer, List, Section } from '../components/legal/LegalPage';
import { LEGAL } from '../data/legal';

export default function PrivacyPolicy() {
  return (
    <LegalPage path="/privacy-policy" title="Privacy Policy"
      intro={`This policy explains what ${LEGAL.brand} collects when you use milquufresh.in or our app, why we need it, who we share it with, and the choices you have. We do not sell your personal information.`}>
      <Section title="What we collect">
        <List items={[
          ['Account details', 'your name, phone number, email address and password. Passwords are stored only in scrambled (hashed) form.'],
          ['Delivery details', 'your address, area and delivery notes.'],
          ['Orders', 'products, plans, deliveries, bills, wallet entries, refunds and complaints.'],
          ['Payment details', 'payment IDs, amounts and status. Card numbers, UPI PINs and bank passwords are entered with Razorpay; we never see or store them. If you ask for a withdrawal, we keep the UPI ID or bank account you give us.'],
          ['Enquiries', 'what you send us by form, phone, email or WhatsApp, and details you give when joining a waitlist or asking for a sample.'],
          ['Usage information', 'pages viewed, device and browser type, approximate location, and technical records such as IP address and errors.'],
        ]} />
      </Section>
      <Section title="Sign in with Google">
        <p>If you choose Google sign-in, Google sends us your basic profile: your name, email address, whether the email is verified, your profile picture and a Google account identifier.</p>
        <List items={[
          ['How we use it', 'only to check who you are, create your account and sign you in.'],
          ['What we store', 'your name and email address. We do not store your profile picture or Google account identifier.'],
          ['What we never access', 'your Google password, Gmail, contacts, calendar, photos or Drive files.'],
          ['Sharing', 'we do not sell Google user data, use it for advertising, or use it to train AI models. It is stored with our hosting and database providers only to run your account.'],
        ]} />
        <p>You can remove our access at any time in your Google Account, under third-party apps and services. To delete the account you made with us, see “Your choices” below.</p>
      </Section>
      <Section title="Why we use your information">
        <p>We use it to take and deliver orders, run milk plans and wallets, process payments and refunds, answer you, send order and account messages, prevent fraud, keep legally required records, and improve our service. We send offers only where you have agreed, and you can stop them at any time.</p>
      </Section>
      <Section title="Who we share it with">
        <List items={[
          ['Delivery staff', 'your name, phone number, address and order, so they can deliver.'],
          ['Razorpay', 'to take payments and make refunds.'],
          ['Hosting and database providers', 'Vercel, Render and MongoDB Atlas, which run our website and store our records.'],
          ['Google', 'for sign-in and, through Google Analytics, to count visits. We do not send Analytics your name, phone number, email or address.'],
          ['Messaging and support tools', 'our email provider, WhatsApp when you contact us there, and technical tools that report errors.'],
          ['Authorities', 'when the law requires it.'],
        ]} />
        <p>Some of these providers may store or process information outside India.</p>
      </Section>
      <Section title="Cookies and browser storage">
        <p>We use browser storage to keep you signed in and remember your cart and choices. Google Analytics uses cookies to count visits, and Google and Razorpay may set their own cookies when you sign in or pay. You can clear or block cookies in your browser, but sign-in or payment may then stop working.</p>
      </Section>
      <Section title="How long we keep it">
        <p>We keep account information while your account is open. After you ask us to delete it, we delete or anonymise it within 30 days, except order, payment and tax records that the law requires us to keep, or records needed to settle a dispute.</p>
      </Section>
      <Section title="Keeping it safe">
        <p>Connections to our site are encrypted, passwords are hashed, and only staff who need customer information can open it. No system is completely secure. If a breach affects you, we will tell you and the authorities as the law requires.</p>
      </Section>
      <Section title="Your choices">
        <p>You can ask to see, correct or delete your information, withdraw your consent, or nominate someone to act for you. Email <a className="text-milquu-blue underline" href={`mailto:${LEGAL.email}?subject=Privacy%20request`}>{LEGAL.email}</a> from your registered email, or call us from your registered number. We may check your identity first. Withdraw any wallet balance before asking us to delete your account; we will not cancel money we owe you. If we do not settle your request, you may complain to the Data Protection Board of India once that right applies.</p>
      </Section>
      <Section title="Children">
        <p>Our accounts are for people aged 18 or over. If you believe a child has given us information, tell us and we will delete it.</p>
      </Section>
      <Section title="Changes to this policy">
        <p>We will post changes here with a new date, and tell you about important changes before they apply.</p>
      </Section>
      <GrievanceOfficer />
    </LegalPage>
  );
}
