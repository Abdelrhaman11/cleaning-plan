import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import RoomsScreen from '@/features/rooms/screens/RoomsScreen';
import ScanHistoryScreen from '@/features/scan-history/screens/ScanHistoryScreen';
import ProfileScreen from '@/features/profile/screens/ProfileScreen';
import { useTheme } from '@/context/ThemeContext';
import type { AppTabParamList } from './types';

const Tab = createBottomTabNavigator<AppTabParamList>();

const icons = {
  Rooms: ['business', 'business-outline'],
  ScanHistory: ['time', 'time-outline'],
  Profile: ['person', 'person-outline'],
} as const;

/** Protected routes: bottom tab bar (Rooms, Scan History, Profile). */
export default function AppNavigator() {
  const { colors } = useTheme();
  return (
    <Tab.Navigator
      initialRouteName="Rooms"
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        tabBarIcon: ({ focused, color, size }) => <Ionicons name={icons[route.name][focused ? 0 : 1]} size={size} color={color} />,
      })}
    >
      <Tab.Screen name="Rooms" component={RoomsScreen} options={{ title: 'Rooms' }} />
      <Tab.Screen name="ScanHistory" component={ScanHistoryScreen} options={{ title: 'Scan History' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}
