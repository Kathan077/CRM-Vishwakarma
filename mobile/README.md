# Vishwakarma CRM Mobile (Read-Only Companion App)

Pure JavaScript + JSX Expo React Native application for live, mobile-friendly visibility of Vishwakarma CRM data.

## 1. Environment Setup (`mobile/.env`)
Update `EXPO_PUBLIC_API_BASE_URL`:
- **Live Render Server (Production APK):**
  `EXPO_PUBLIC_API_BASE_URL=https://<your-render-backend>.onrender.com/api/v1`
- **Local Phone Testing via Expo Go (same Wi-Fi):**
  `EXPO_PUBLIC_API_BASE_URL=http://<YOUR_PC_LOCAL_IP>:5000/api/v1`

Keep `EXPO_PUBLIC_APP_MODE=READ_ONLY` for read-only enforcement.

## 2. Local Development (Expo Go)
```bash
cd mobile
npx expo start
```
Scan the QR code in the **Expo Go** Android app.

## 3. Production Android Builds (EAS)
Install & sign in once:
```bash
npm install -g eas-cli
eas login
```
- **Direct Phone Install `.apk` (Preview):**
  ```bash
  cd mobile
  eas build --platform android --profile preview
  ```
- **Google Play Store `.aab` (Production):**
  ```bash
  cd mobile
  eas build --platform android --profile production
  ```

## 4. Enabling Minimal Future Mutations (Optional)
- Mobile client rules: `mobile/src/config/appPolicy.js`
- Backend whitelist: `server/src/middleware/mobileReadOnly.middleware.js` (`ALLOWED_MOBILE_SELECTIVE_WRITES`)

