import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '493263183371-900jeus48uso6k3fs997one5diooao35.apps.googleusercontent.com';

/** "Sign in with Google". Google's script loads only on pages that show the button. */
export default function GoogleSignIn(props) {
  return (
    <GoogleOAuthProvider clientId={CLIENT_ID}>
      <GoogleLogin {...props} />
    </GoogleOAuthProvider>
  );
}
