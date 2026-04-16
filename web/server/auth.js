import { Router } from 'express';
import { google } from 'googleapis';

const router = Router();
const SCOPES = ['https://www.googleapis.com/auth/drive.readonly'];

function getOAuth2Client() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/auth/google/callback'
  );
}

// GET /auth/google → redirect to Google consent screen
router.get('/google', (req, res) => {
  const oauth2Client = getOAuth2Client();
  const url = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent',
  });
  res.redirect(url);
});

// GET /auth/google/callback → exchange code, store tokens, redirect to app
router.get('/google/callback', async (req, res) => {
  try {
    const { code } = req.query;
    const oauth2Client = getOAuth2Client();
    const { tokens } = await oauth2Client.getToken(code);
    req.session.googleAccessToken = tokens.access_token;
    req.session.googleRefreshToken = tokens.refresh_token;
    req.session.googleTokenExpiry = tokens.expiry_date;
    res.redirect('/');
  } catch (err) {
    console.error('OAuth callback error:', err);
    res.redirect('/?auth_error=1');
  }
});

// GET /auth/status → { googleConnected: bool }
// Checks token expiry and attempts refresh if a refresh token is stored.
router.get('/status', async (req, res) => {
  const token = req.session?.googleAccessToken;
  const expiry = req.session?.googleTokenExpiry;
  const refreshToken = req.session?.googleRefreshToken;

  if (!token) return res.json({ googleConnected: false });

  // If token is expired (or within 60s of expiry), try to refresh
  const isExpired = expiry && Date.now() > expiry - 60000;
  if (isExpired) {
    if (refreshToken) {
      try {
        const oauth2Client = getOAuth2Client();
        oauth2Client.setCredentials({ refresh_token: refreshToken });
        const { credentials } = await oauth2Client.refreshAccessToken();
        req.session.googleAccessToken = credentials.access_token;
        req.session.googleTokenExpiry = credentials.expiry_date;
        return res.json({ googleConnected: true });
      } catch {
        // Refresh failed — clear tokens, prompt re-auth
        delete req.session.googleAccessToken;
        delete req.session.googleRefreshToken;
        delete req.session.googleTokenExpiry;
        return res.json({ googleConnected: false });
      }
    }
    // Expired and no refresh token — clear and prompt re-auth
    delete req.session.googleAccessToken;
    delete req.session.googleTokenExpiry;
    return res.json({ googleConnected: false });
  }

  res.json({ googleConnected: true });
});

// POST /auth/logout-google → clear Google tokens from session
router.post('/logout-google', (req, res) => {
  delete req.session.googleAccessToken;
  delete req.session.googleRefreshToken;
  delete req.session.googleTokenExpiry;
  res.json({ ok: true });
});

// GET /auth/drive-folders → list top-level Drive folders (for ID discovery)
router.get('/drive-folders', async (req, res) => {
  if (!req.session?.googleAccessToken) {
    return res.status(401).json({ error: 'Not authenticated with Google' });
  }
  try {
    const oauth2Client = getOAuth2Client();
    oauth2Client.setCredentials({ access_token: req.session.googleAccessToken });
    const drive = google.drive({ version: 'v3', auth: oauth2Client });
    // List shared drives first
    const drivesRes = await drive.drives.list({ pageSize: 20, fields: 'drives(id, name)' });
    const sharedDrives = drivesRes.data.drives ?? [];

    // List top-level folders across all drives
    const foldersRes = await drive.files.list({
      q: "mimeType='application/vnd.google-apps.folder' and trashed=false",
      fields: 'files(id, name, driveId, parents)',
      orderBy: 'name',
      pageSize: 100,
      includeItemsFromAllDrives: true,
      supportsAllDrives: true,
      corpora: 'allDrives',
    });

    res.json({
      sharedDrives,
      folders: foldersRes.data.files ?? [],
    });
  } catch (err) {
    console.error('Drive folders error:', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
