import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEYS = {
  accessToken: 'vp_crm_access_token',
  refreshToken: 'vp_crm_refresh_token',
  activeCompanyId: 'vp_crm_active_company_id'
};

// In-memory cache keeps synchronous reads instant for Axios request interceptors
const memoryState = {
  accessToken: '',
  refreshToken: '',
  activeCompanyId: '',
  hydrated: false
};

const canUseSecureStore = async () => {
  if (Platform.OS === 'web') return false;
  try {
    return await SecureStore.isAvailableAsync();
  } catch {
    return false;
  }
};

const setSecureItem = async (key, value) => {
  const str = String(value || '');
  if (await canUseSecureStore()) {
    if (str) {
      await SecureStore.setItemAsync(key, str);
    } else {
      await SecureStore.deleteItemAsync(key).catch(() => {});
    }
    return;
  }
  if (str) {
    await AsyncStorage.setItem(key, str);
  } else {
    await AsyncStorage.removeItem(key);
  }
};

const getSecureItem = async (key) => {
  if (await canUseSecureStore()) {
    return (await SecureStore.getItemAsync(key)) || '';
  }
  return (await AsyncStorage.getItem(key)) || '';
};

export const sessionStorage = {
  async hydrate() {
    if (memoryState.hydrated) return { ...memoryState };
    const [accessToken, refreshToken, activeCompanyId] = await Promise.all([
      getSecureItem(KEYS.accessToken).catch(() => ''),
      getSecureItem(KEYS.refreshToken).catch(() => ''),
      AsyncStorage.getItem(KEYS.activeCompanyId).catch(() => '')
    ]);
    memoryState.accessToken = accessToken || '';
    memoryState.refreshToken = refreshToken || '';
    memoryState.activeCompanyId = activeCompanyId || '';
    memoryState.hydrated = true;
    return { ...memoryState };
  },

  getAccessToken() {
    return memoryState.accessToken;
  },

  getRefreshToken() {
    return memoryState.refreshToken;
  },

  getActiveCompanyId() {
    return memoryState.activeCompanyId;
  },

  async setTokens({ accessToken, refreshToken }) {
    if (accessToken !== undefined) {
      memoryState.accessToken = String(accessToken || '');
      await setSecureItem(KEYS.accessToken, memoryState.accessToken).catch(() => {});
    }
    if (refreshToken !== undefined) {
      memoryState.refreshToken = String(refreshToken || '');
      await setSecureItem(KEYS.refreshToken, memoryState.refreshToken).catch(() => {});
    }
  },

  async setActiveCompanyId(companyId) {
    memoryState.activeCompanyId = String(companyId || '');
    if (memoryState.activeCompanyId) {
      await AsyncStorage.setItem(KEYS.activeCompanyId, memoryState.activeCompanyId).catch(() => {});
    } else {
      await AsyncStorage.removeItem(KEYS.activeCompanyId).catch(() => {});
    }
  },

  async clearAll() {
    memoryState.accessToken = '';
    memoryState.refreshToken = '';
    memoryState.activeCompanyId = '';
    await Promise.all([
      setSecureItem(KEYS.accessToken, '').catch(() => {}),
      setSecureItem(KEYS.refreshToken, '').catch(() => {}),
      AsyncStorage.removeItem(KEYS.activeCompanyId).catch(() => {})
    ]);
  }
};

