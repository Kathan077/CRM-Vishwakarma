import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  CalendarClock,
  FileText,
  LayoutDashboard,
  Menu,
  Target
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../config/theme';
import DashboardScreen from '../screens/DashboardScreen';
import FollowUpsScreen from '../screens/FollowUpsScreen';
import LeadsScreen from '../screens/LeadsScreen';
import MoreDirectoryScreen from '../screens/MoreDirectoryScreen';
import QuotationsScreen from '../screens/QuotationsScreen';

const Tab = createBottomTabNavigator();

export default function MainTabs() {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 6);

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.brandAccent,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          marginBottom: 2
        },
        tabBarStyle: {
          height: 58 + bottomPad,
          paddingTop: 6,
          paddingBottom: bottomPad,
          backgroundColor: COLORS.bgCard,
          borderTopWidth: 1,
          borderTopColor: COLORS.border
        }
      }}
    >
      <Tab.Screen
        name="DashboardTab"
        component={DashboardScreen}
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size }) => <LayoutDashboard size={size - 2} color={color} />
        }}
      />
      <Tab.Screen
        name="LeadsTab"
        component={LeadsScreen}
        options={{
          title: 'Leads',
          tabBarIcon: ({ color, size }) => <Target size={size - 2} color={color} />
        }}
      />
      <Tab.Screen
        name="FollowUpsTab"
        component={FollowUpsScreen}
        options={{
          title: 'Follow-ups',
          tabBarIcon: ({ color, size }) => <CalendarClock size={size - 2} color={color} />
        }}
      />
      <Tab.Screen
        name="QuotesTab"
        component={QuotationsScreen}
        options={{
          title: 'Quotes',
          tabBarIcon: ({ color, size }) => <FileText size={size - 2} color={color} />
        }}
      />
      <Tab.Screen
        name="MoreTab"
        component={MoreDirectoryScreen}
        options={{
          title: 'More',
          tabBarIcon: ({ color, size }) => <Menu size={size - 2} color={color} />
        }}
      />
    </Tab.Navigator>
  );
}

