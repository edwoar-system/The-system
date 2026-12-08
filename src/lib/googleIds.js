// Google sign-in client ids (public, not secret). From Firebase: Project settings → the iOS app
// (GoogleService-Info.plist: CLIENT_ID) and Authentication → Sign-in method → Google → Web client ID.
// null = Google sign-in hidden in the iPhone app (the website only needs Google switched on in Firebase).
export const GOOGLE_IOS_CLIENT_ID = null;
export const GOOGLE_WEB_CLIENT_ID = null;
// The website's Google button: on once Google is switched on in Firebase Auth (until then it would only fail).
export const GOOGLE_ON_WEB = false;
// The website's Google button: on once Google is switched on in Firebase Auth (and the site's domain authorised).
export const GOOGLE_WEB_ON = false;
