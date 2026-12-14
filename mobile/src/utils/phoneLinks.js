import { Alert, Linking } from 'react-native';

export const normalizeDialNumber = (raw = '') => String(raw || '').replace(/[^\d+]/g, '');

export const normalizeWhatsAppDigits = (raw = '') => {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
};

export const openDialer = async (phoneNumber) => {
  const clean = normalizeDialNumber(phoneNumber);
  if (!clean) {
    Alert.alert('No Phone Number', 'Phone number is not available for this record.');
    return;
  }
  const url = `tel:${clean}`;
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('Unable to Call', 'Could not open phone dialer on this device.');
  }
};

export const openWhatsAppChat = async (phoneNumber, message = '') => {
  const digits = normalizeWhatsAppDigits(phoneNumber);
  if (!digits || digits.length < 10) {
    Alert.alert('No WhatsApp Number', 'Valid mobile number is not available.');
    return;
  }
  const encodedText = message ? encodeURIComponent(message) : '';
  const nativeUrl = `whatsapp://send?phone=${digits}${encodedText ? `&text=${encodedText}` : ''}`;
  const webUrl = `https://wa.me/${digits}${encodedText ? `?text=${encodedText}` : ''}`;
  try {
    await Linking.openURL(nativeUrl);
  } catch {
    try {
      await Linking.openURL(webUrl);
    } catch {
      Alert.alert('Unable to Open WhatsApp', 'WhatsApp could not be opened on this device.');
    }
  }
};

