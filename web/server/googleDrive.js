import { google } from 'googleapis';

function getDriveClient(accessToken) {
  const auth = new google.auth.OAuth2();
  auth.setCredentials({ access_token: accessToken });
  return google.drive({ version: 'v3', auth });
}

export async function searchDrive(accessToken, query, driveId) {
  const drive = getDriveClient(accessToken);
  const safeQuery = query.replace(/'/g, "\\'");

  const params = {
    q: `fullText contains '${safeQuery}' and trashed=false`,
    fields: 'files(id, name, mimeType, webViewLink, modifiedTime)',
    pageSize: 5,
    includeItemsFromAllDrives: true,
    supportsAllDrives: true,
  };

  if (driveId) {
    params.corpora = 'drive';
    params.driveId = driveId;
  } else {
    params.corpora = 'allDrives';
  }

  const response = await drive.files.list(params);
  return response.data.files ?? [];
}

export async function readDriveFile(accessToken, fileId, mimeType) {
  const drive = getDriveClient(accessToken);

  // Google Docs → plain text
  if (mimeType === 'application/vnd.google-apps.document') {
    const response = await drive.files.export(
      { fileId, mimeType: 'text/plain' },
      { responseType: 'text' }
    );
    return String(response.data ?? '').slice(0, 12000);
  }

  // Google Sheets → CSV
  if (mimeType === 'application/vnd.google-apps.spreadsheet') {
    const response = await drive.files.export(
      { fileId, mimeType: 'text/csv' },
      { responseType: 'text' }
    );
    return String(response.data ?? '').slice(0, 8000);
  }

  // PDFs — try direct export first, then OCR via Google Docs conversion
  if (mimeType === 'application/pdf') {
    const meta = await drive.files.get({
      fileId,
      fields: 'id, name, webViewLink',
      supportsAllDrives: true,
    });

    // Step 1: try direct text export (works for text-based PDFs)
    try {
      const response = await drive.files.export(
        { fileId, mimeType: 'text/plain' },
        { responseType: 'text' }
      );
      const text = String(response.data ?? '').trim();
      if (text.length > 50) return text.slice(0, 12000);
    } catch {
      // native PDFs don't support export — fall through to OCR
    }

    // Step 2: OCR via Drive API — copy PDF as Google Doc (triggers OCR automatically)
    let tempId = null;
    try {
      const copied = await drive.files.copy({
        fileId,
        requestBody: { mimeType: 'application/vnd.google-apps.document', name: `_ocr_tmp_${Date.now()}` },
        supportsAllDrives: true,
      });
      tempId = copied.data.id;

      // Drive OCR is async — retry export with increasing delays (2s → 3s → 5s → 8s)
      let text = '';
      for (const delay of [2000, 3000, 5000, 8000]) {
        await new Promise((r) => setTimeout(r, delay));
        try {
          const exported = await drive.files.export(
            { fileId: tempId, mimeType: 'text/plain' },
            { responseType: 'text' }
          );
          text = String(exported.data ?? '').trim();
          if (text.length > 50) return text.slice(0, 12000);
        } catch {
          // OCR still processing — continue retrying
        }
      }

      return `[Scanned image PDF — OCR returned no text after retries. File: "${meta.data.name}". Open here: ${meta.data.webViewLink}]`;
    } catch (err) {
      return `[Could not extract PDF text (${err.message}). File: "${meta.data.name}". Open here: ${meta.data.webViewLink}]`;
    } finally {
      // Always clean up the temp Google Doc
      if (tempId) {
        drive.files.delete({ fileId: tempId }).catch(() => {});
      }
    }
  }

  // All other types — return link only
  const meta = await drive.files.get({
    fileId,
    fields: 'id, name, mimeType, webViewLink',
    supportsAllDrives: true,
  });
  return `[Cannot read ${meta.data.mimeType} as text. File: "${meta.data.name}". View at: ${meta.data.webViewLink}]`;
}
