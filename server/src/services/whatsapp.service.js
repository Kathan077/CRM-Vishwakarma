import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState
} from '@whiskeysockets/baileys';
import { logger } from '../config/logger.js';
import { ApiError } from '../utils/ApiError.js';
import { formatDateIndia } from '../utils/dateHelper.js';
import { generateQuotationPdf } from './quotationPdf.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Store Baileys auth/pre-key JSON outside the repo so dev file watchers (nodemon) never restart mid-sync
const sessionsRootDir = path.join(os.homedir(), '.vishwakarma-crm', 'whatsapp-sessions');
const legacySessionsDir = path.resolve(__dirname, '../../storage/whatsapp-sessions');

fs.mkdirSync(sessionsRootDir, { recursive: true });

try {
  if (fs.existsSync(legacySessionsDir)) {
    for (const entry of fs.readdirSync(legacySessionsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const srcDir = path.join(legacySessionsDir, entry.name);
      const destDir = path.join(sessionsRootDir, entry.name);
      if (!fs.existsSync(destDir)) {
        fs.cpSync(srcDir, destDir, { recursive: true });
      }
    }
    fs.rmSync(legacySessionsDir, { recursive: true, force: true });
  }
} catch (err) {
  logger.warn(`WhatsApp session migration skipped: ${err.message}`);
}

// Minimal no-op pino-compatible logger so Baileys stays quiet and lightweight
const createSilentBaileysLogger = () => {
  const noop = () => {};
  const obj = {
    level: 'silent',
    trace: noop,
    debug: noop,
    info: noop,
    warn: noop,
    error: noop,
    fatal: noop,
    child: () => obj
  };
  return obj;
};
const baileysLogger = createSilentBaileysLogger();

const sessions = new Map();
const CENTRAL_SESSION_KEY = 'office_central';

const normalizeIndianPhone = (rawPhone = '') => {
  const digits = String(rawPhone).replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
};

const getUserSessionDir = () => path.join(sessionsRootDir, CENTRAL_SESSION_KEY);

const hasSavedCreds = (sessionKey = CENTRAL_SESSION_KEY) => {
  try {
    const credsFile = path.join(sessionsRootDir, sessionKey, 'creds.json');
    return fs.existsSync(credsFile);
  } catch {
    return false;
  }
};

const getOrCreateSessionState = () => {
  const key = CENTRAL_SESSION_KEY;
  if (!sessions.has(key)) {
    sessions.set(key, {
      userId: key,
      status: 'DISCONNECTED',
      qr: null,
      qrUpdatedAt: null,
      phoneNumber: '',
      displayName: '',
      lastError: '',
      socket: null,
      isStarting: false,
      reconnectAttempts: 0,
      reconnectTimer: null
    });
  }
  return sessions.get(key);
};

const clearReconnectTimer = (session) => {
  if (session?.reconnectTimer) {
    clearTimeout(session.reconnectTimer);
    session.reconnectTimer = null;
  }
};

const clearSessionStorage = () => {
  try {
    const dir = getUserSessionDir();
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  } catch (err) {
    logger.warn(`Failed clearing central WhatsApp session dir: ${err.message}`);
  }
};

const formatPublicStatus = (session) => ({
  central: true,
  status: session.status,
  connected: session.status === 'CONNECTED',
  qr: session.qr,
  qrUpdatedAt: session.qrUpdatedAt,
  phoneNumber: session.phoneNumber,
  displayName: session.displayName,
  lastError: session.lastError
});

const startBaileysSocket = async () => {
  const key = CENTRAL_SESSION_KEY;
  const session = getOrCreateSessionState();

  if (session.status === 'CONNECTED' && session.socket) {
    return formatPublicStatus(session);
  }
  if (session.isStarting) {
    return formatPublicStatus(session);
  }

  clearReconnectTimer(session);
  session.isStarting = true;
  session.status = 'CONNECTING';
  session.lastError = '';

  const userDir = getUserSessionDir();
  fs.mkdirSync(userDir, { recursive: true });

  try {
    const { state, saveCreds } = await useMultiFileAuthState(userDir);
    let waVersion = [2, 3000, 1023223821];
    try {
      const latest = await fetchLatestBaileysVersion();
      if (Array.isArray(latest?.version)) {
        waVersion = latest.version;
      }
    } catch {
      // Offline / DNS fallback uses built-in recent protocol version
    }

    const sock = makeWASocket({
      version: waVersion,
      auth: state,
      logger: baileysLogger,
      browser: Browsers.windows('Vishwakarma CRM'),
      printQRInTerminal: false,
      syncFullHistory: false,
      shouldSyncHistoryMessage: () => false,
      markOnlineOnConnect: false,
      connectTimeoutMs: 30000,
      defaultQueryTimeoutMs: 30000,
      generateHighQualityLinkPreview: false
    });

    session.socket = sock;

    sock.ev.on('creds.update', async () => {
      try {
        await saveCreds();
      } catch (err) {
        logger.warn(`WhatsApp creds save warning for ${key}: ${err.message}`);
      }
    });

    sock.ev.on('connection.update', (update) => {
      // Ignore stale socket events if user restarted/disconnected
      if (session.socket !== sock) return;

      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        session.status = 'QR_READY';
        session.qr = qr;
        session.qrUpdatedAt = new Date().toISOString();
        session.lastError = '';
        session.isStarting = false;
      }

      if (connection === 'open') {
        const rawId = sock.user?.id || '';
        const cleanDigits = rawId.split(':')[0].split('@')[0];
        session.status = 'CONNECTED';
        session.qr = null;
        session.qrUpdatedAt = null;
        session.phoneNumber = cleanDigits || '';
        session.displayName = sock.user?.name || sock.user?.verifiedName || '';
        session.lastError = '';
        session.reconnectAttempts = 0;
        session.isStarting = false;
        logger.info(`WhatsApp linked for CRM user ${key} (${session.phoneNumber || 'unknown'})`);
      }

      if (connection === 'close') {
        session.isStarting = false;
        session.socket = null;
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const isLoggedOut =
          statusCode === DisconnectReason.loggedOut || statusCode === 401;

        if (isLoggedOut) {
          clearSessionStorage(key);
          session.status = 'DISCONNECTED';
          session.qr = null;
          session.qrUpdatedAt = null;
          session.phoneNumber = '';
          session.displayName = '';
          session.reconnectAttempts = 0;
          session.lastError = 'WhatsApp device unlinked. Scan QR again to connect.';
          return;
        }

        // Reconnect cleanly up to 4 attempts if previously paired or QR expired
        if (session.reconnectAttempts < 4) {
          session.reconnectAttempts += 1;
          session.status = 'CONNECTING';
          const delayMs = 1500 * session.reconnectAttempts;
          session.reconnectTimer = setTimeout(() => {
            startBaileysSocket(key).catch(() => {});
          }, delayMs);
        } else {
          session.status = 'DISCONNECTED';
          session.qr = null;
          session.lastError =
            lastDisconnect?.error?.message || 'WhatsApp connection closed. Click Connect to retry.';
        }
      }
    });
  } catch (err) {
    session.isStarting = false;
    session.socket = null;
    session.status = 'DISCONNECTED';
    session.lastError = err.message || 'Unable to start WhatsApp session';
    logger.error(`WhatsApp session startup error for ${key}:`, err);
  }

  return formatPublicStatus(session);
};

export const getWhatsAppStatus = async () => {
  const session = getOrCreateSessionState();

  // Lazy auto-resume central office WhatsApp if paired earlier and server restarted (skip in test runner)
  if (
    process.env.NODE_ENV !== 'test' &&
    session.status === 'DISCONNECTED' &&
    !session.isStarting &&
    hasSavedCreds(CENTRAL_SESSION_KEY)
  ) {
    startBaileysSocket().catch(() => {});
  }

  return formatPublicStatus(session);
};

export const connectUserWhatsApp = async () => {
  const session = getOrCreateSessionState();
  session.reconnectAttempts = 0;
  return startBaileysSocket();
};

export const disconnectUserWhatsApp = async () => {
  const session = getOrCreateSessionState();
  clearReconnectTimer(session);
  const activeSocket = session.socket;
  session.socket = null;
  session.isStarting = false;

  if (activeSocket) {
    try {
      await activeSocket.logout();
    } catch {
      try {
        activeSocket.end(undefined);
      } catch {
        // Ignore close errors
      }
    }
  }

  clearSessionStorage();
  session.status = 'DISCONNECTED';
  session.qr = null;
  session.qrUpdatedAt = null;
  session.phoneNumber = '';
  session.displayName = '';
  session.lastError = '';
  session.reconnectAttempts = 0;

  return formatPublicStatus(session);
};

export const restoreSavedWhatsAppSessions = async () => {
  try {
    if (!fs.existsSync(sessionsRootDir)) return;

    // Migrate any earlier per-user folder into the single central office session if needed
    if (!hasSavedCreds(CENTRAL_SESSION_KEY)) {
      const entries = fs.readdirSync(sessionsRootDir, { withFileTypes: true });
      const legacy = entries.find((e) => e.isDirectory() && e.name !== CENTRAL_SESSION_KEY && hasSavedCreds(e.name));
      if (legacy) {
        fs.cpSync(
          path.join(sessionsRootDir, legacy.name),
          path.join(sessionsRootDir, CENTRAL_SESSION_KEY),
          { recursive: true }
        );
      }
    }

    if (hasSavedCreds(CENTRAL_SESSION_KEY)) {
      startBaileysSocket().catch(() => {});
    }
  } catch (err) {
    logger.warn(`WhatsApp restore check skipped: ${err.message}`);
  }
};

export const shutdownWhatsAppSessions = () => {
  for (const session of sessions.values()) {
    clearReconnectTimer(session);
    if (session.socket) {
      try {
        session.socket.end(undefined);
      } catch {
        // Ignore graceful shutdown close errors
      }
      session.socket = null;
    }
  }
};

const buildQuotationMessageText = (quotation) => {
  const companyName = quotation.companySnapshot?.name || 'Our Company';
  const customerName =
    quotation.customerSnapshot?.contactPerson ||
    quotation.customerSnapshot?.customerName ||
    'Sir/Madam';
  const docNo = quotation.customRefNo || quotation.quotationNumber;

  return [
    `Hello ${customerName},`,
    `Greetings from *${companyName}*${quotation.companySnapshot?.gstNumber ? ` (GSTIN: ${quotation.companySnapshot.gstNumber})` : ''}.`,
    `Please find attached your official Quotation PDF:`,
    `- *Quotation No:* ${docNo}`,
    `- *Date:* ${formatDateIndia(quotation.quotationDate || quotation.createdAt)}`,
    `- *Total Amount (incl. GST):* INR ${Number(quotation.grandTotal).toFixed(2)}`,
    quotation.validUntil ? `- *Valid Until:* ${formatDateIndia(quotation.validUntil)}` : null,
    ``,
    `Kindly review the attached PDF and let us know for any queries.`
  ]
    .filter((line) => line !== null)
    .join('\n');
};

/**
 * Prepares a manual WhatsApp Web/App share link and pre-filled quotation summary text.
 */
export const buildQuotationWhatsAppShare = async (
  tenantModels,
  quotationId,
  { message = '', mobileNumber = '' } = {}
) => {
  const { Quotation } = tenantModels;
  const quotation = await Quotation.findById(quotationId);
  if (!quotation) {
    throw new ApiError(404, 'Quotation not found');
  }
  if (quotation.status === 'REJECTED') {
    throw new ApiError(400, 'Cannot share a rejected quotation on WhatsApp');
  }

  const targetMobile = String(mobileNumber || '').trim() || quotation.customerSnapshot?.mobileNumber || '';
  const phone = normalizeIndianPhone(targetMobile);
  const messageText = String(message || '').trim() || buildQuotationMessageText(quotation);
  const encodedText = encodeURIComponent(messageText);
  const whatsappUrl = phone
    ? `https://wa.me/${phone}?text=${encodedText}`
    : `https://wa.me/?text=${encodedText}`;

  quotation.lastSharedWhatsAppAt = new Date();
  if (quotation.status === 'APPROVED' || quotation.status === 'DRAFT') {
    quotation.status = 'SENT';
  }
  await quotation.save();

  return {
    quotationNumber: quotation.quotationNumber,
    mobileNumber: targetMobile,
    messageText,
    whatsappUrl
  };
};

export const sendPdfBufferViaWhatsApp = async ({
  mobileNumber,
  pdfBuffer,
  fileName,
  caption = ''
}) => {
  const session = getOrCreateSessionState();
  if (session.status !== 'CONNECTED' || !session.socket) {
    throw new ApiError(
      409,
      'Central Office WhatsApp is not connected. Please ask Admin to scan the QR code once to link the company WhatsApp number.'
    );
  }

  const digits = normalizeIndianPhone(mobileNumber);
  if (!digits || digits.length < 10) {
    throw new ApiError(400, 'A valid WhatsApp mobile number is required');
  }

  const lookupJid = `${digits}@s.whatsapp.net`;
  let targetJid = lookupJid;
  try {
    const checkResult = await session.socket.onWhatsApp(lookupJid);
    const match = Array.isArray(checkResult) ? checkResult[0] : null;
    if (!match || !match.exists) {
      throw new ApiError(
        400,
        `Mobile number +${digits} is not registered on WhatsApp.`
      );
    }
    targetJid = match.jid || lookupJid;
  } catch (err) {
    if (err instanceof ApiError) throw err;
  }

  const safeFileName = `${String(fileName || 'report').replace(/\.pdf$/i, '').replace(/[^a-zA-Z0-9-_]/g, '_')}.pdf`;

  await session.socket.sendMessage(targetJid, {
    document: pdfBuffer,
    mimetype: 'application/pdf',
    fileName: safeFileName,
    caption: String(caption || '').trim()
  });

  return {
    fileName: safeFileName,
    recipientPhone: `+${digits}`,
    senderPhone: session.phoneNumber ? `+${session.phoneNumber}` : ''
  };
};

/**
 * Automatically generates the Quotation PDF and dispatches it via the logged-in user's
 * linked WhatsApp WebSocket session directly to the client's WhatsApp number.
 */
export const sendQuotationPdfViaWhatsApp = async (
  tenantModels,
  quotationId,
  payload = {},
  actor
) => {
  const { Quotation, LeadActivity } = tenantModels;
  const quotation = await Quotation.findById(quotationId);
  if (!quotation) {
    throw new ApiError(404, 'Quotation not found');
  }
  if (quotation.status === 'REJECTED') {
    throw new ApiError(400, 'Cannot send a rejected quotation on WhatsApp');
  }

  const rawTargetPhone =
    payload.mobileNumber || quotation.customerSnapshot?.mobileNumber || '';
  const { fileName, fullPath } = await generateQuotationPdf(quotation);
  const pdfBuffer = await fs.promises.readFile(fullPath);

  const displayRef = quotation.customRefNo || quotation.quotationNumber;
  const caption =
    payload.message && payload.message.trim()
      ? payload.message.trim()
      : buildQuotationMessageText(quotation);

  const dispatchResult = await sendPdfBufferViaWhatsApp({
    userId: actor._id,
    mobileNumber: rawTargetPhone,
    pdfBuffer,
    fileName: displayRef,
    caption
  });

  quotation.pdfPath = `/storage/quotations/${fileName}`;
  quotation.lastSharedWhatsAppAt = new Date();
  if (quotation.status === 'APPROVED' || quotation.status === 'DRAFT') {
    quotation.status = 'SENT';
  }
  await quotation.save();

  if (LeadActivity) {
    await LeadActivity.create({
      leadId: quotation.leadId || null,
      customerId: quotation.customerId || null,
      activityType: 'REMARK_ADDED',
      newValue: dispatchResult.fileName,
      remark: `Quotation PDF (${dispatchResult.fileName}) sent via WhatsApp to ${dispatchResult.recipientPhone}`,
      performedBy: actor._id,
      performedByName: actor.name
    });
  }

  return {
    quotationNumber: quotation.quotationNumber,
    customRefNo: quotation.customRefNo || '',
    fileName: dispatchResult.fileName,
    recipientPhone: dispatchResult.recipientPhone,
    senderPhone: dispatchResult.senderPhone,
    lastSharedWhatsAppAt: quotation.lastSharedWhatsAppAt,
    status: quotation.status
  };
};
