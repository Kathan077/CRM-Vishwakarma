import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { authApi } from '../api/authApi';
import { APP_POLICY } from '../config/appPolicy';
import { env } from '../config/env';
import { sessionStorage } from './storage';

const buildSafePdfName = (label = 'Quotation') => {
  const clean = String(label || 'Quotation').replace(/[^a-zA-Z0-9-_]/g, '_');
  return `${clean || 'Quotation'}.pdf`;
};

const downloadWithToken = async (url, targetFile, headers) =>
  File.downloadFileAsync(url, targetFile, {
    idempotent: true,
    headers
  });

export const openOrShareQuotationPdf = async ({
  quotationId,
  quotationNumber,
  companyId,
  mode = 'preview'
}) => {
  if (!quotationId) {
    throw new Error('Quotation ID is required to download PDF.');
  }

  const filename = buildSafePdfName(quotationNumber);
  const targetFile = new File(Paths.cache, filename);
  const pdfUrl = `${env.apiBaseUrl}/quotations/${quotationId}/pdf`;

  const makeHeaders = (token) => ({
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(companyId ? { 'x-company-id': companyId } : {}),
    ...(APP_POLICY.readOnlyMode ? { 'x-client-mode': 'mobile-readonly' } : {})
  });

  let downloaded;
  try {
    downloaded = await downloadWithToken(pdfUrl, targetFile, makeHeaders(sessionStorage.getAccessToken()));
  } catch (err) {
    // Retry once after silent session refresh if access token had expired
    if (/401/.test(String(err?.message || ''))) {
      await authApi.getMe();
      downloaded = await downloadWithToken(
        pdfUrl,
        targetFile,
        makeHeaders(sessionStorage.getAccessToken())
      );
    } else {
      throw err;
    }
  }

  if (mode === 'preview') {
    try {
      const canPreview = await downloaded.canPreview();
      if (canPreview) {
        await downloaded.preview({ mimeType: 'application/pdf', title: filename });
        return downloaded.uri;
      }
    } catch {
      // Fallback to native share sheet if device lacks direct PDF preview handler
    }
  }

  const sharingAvailable = await Sharing.isAvailableAsync();
  if (!sharingAvailable) {
    throw new Error('File sharing/viewing is unavailable on this device.');
  }
  await Sharing.shareAsync(downloaded.uri, {
    mimeType: 'application/pdf',
    dialogTitle: filename,
    UTI: 'com.adobe.pdf'
  });
  return downloaded.uri;
};

