import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../config/theme';
import { useAuth } from '../context/AuthContext';
import ContactDetailScreen from '../screens/ContactDetailScreen';
import LeadDetailScreen from '../screens/LeadDetailScreen';
import LoginScreen from '../screens/LoginScreen';
import QuotationDetailScreen from '../screens/QuotationDetailScreen';
import MainTabs from './MainTabs';

const Stack = createNativeStackNavigator();

function SplashBootView() {
  return (
    <View style={styles.splash}>
      <Image
        source={require('../../assets/vishwakarma-logo.png')}
        style={styles.logo}
        resizeMode="contain"
      />
      <ActivityIndicator size="small" color={COLORS.brandAccent} style={styles.spinner} />
      <Text style={styles.caption}>Restoring CRM session...</Text>
    </View>
  );
}

export default function RootNavigator() {
  const { isAuthenticated, isBootstrapping } = useAuth();

  if (isBootstrapping) {
    return <SplashBootView />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {isAuthenticated ? (
          <>
            <Stack.Screen name="MainApp" component={MainTabs} />
            <Stack.Screen name="LeadDetail" component={LeadDetailScreen} />
            <Stack.Screen name="QuotationDetail" component={QuotationDetailScreen} />
            <Stack.Screen name="ContactDetail" component={ContactDetailScreen} />
          </>
        ) : (
          <Stack.Screen name="Login" component={LoginScreen} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bgPage
  },
  logo: {
    width: 180,
    height: 60
  },
  spinner: {
    marginTop: 18
  },
  caption: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted
  }
});

