import { Link } from 'react-router-dom';

/** Shown beside every sign-in and sign-up button. */
export default function PolicyConsent() {
  return (
    <p style={{ fontSize: 13, lineHeight: 1.5, textAlign: 'center', color: '#4b5563', margin: '12px 0 0' }}>
      By continuing, you agree to our{' '}
      <Link to="/terms" style={{ textDecoration: 'underline', fontWeight: 600 }}>Terms</Link>. Our{' '}
      <Link to="/privacy-policy" style={{ textDecoration: 'underline', fontWeight: 600 }}>Privacy Policy</Link>{' '}
      explains how we use your details.
    </p>
  );
}
