import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { opensPhoneApp } from '../../utils/phoneApp';

/**
 * On a phone, the Milquu app *is* the site. Every phone visitor goes to /app —
 * signed in they land on their crate, signed out they get the app's own
 * welcome, free-sample and shop screens and are asked to sign in only when
 * they commit to something (an address, a plan, the wallet).
 *
 * This used to redirect only signed-in customers, leaving everyone else on the
 * marketing homepage. The app's onboarding now carries that funnel instead.
 *
 * The viewport is read once on mount so resizing a desktop window narrow never
 * bounces someone mid-session. `/?site=web` opts out entirely, which is how you
 * reach the marketing homepage from a phone.
 */
export default function MobileHomeGate({ to = '/app', children }) {
  const [toApp] = useState(opensPhoneApp);

  if (toApp) {
    return <Navigate to={to} replace />;
  }
  return children;
}

export const MobileGate = MobileHomeGate;

