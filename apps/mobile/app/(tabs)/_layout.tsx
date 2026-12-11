import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, Icon, type IconName } from '../../src/ui';

const sections: { name: string; title: string; icon: IconName; selected: IconName }[] = [
  { name: 'index', title: 'Inicio', icon: 'home-outline', selected: 'home' },
  { name: 'alerts', title: 'Alertas', icon: 'notifications-outline', selected: 'notifications' },
  { name: 'prevention', title: 'Prevención', icon: 'shield-checkmark-outline', selected: 'shield-checkmark' },
  { name: 'assistant', title: 'Asistente', icon: 'chatbubble-ellipses-outline', selected: 'chatbubble-ellipses' },
];

export default function Navigation() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs screenOptions={{
      headerShown: false, tabBarActiveTintColor: colors.aqua, tabBarInactiveTintColor: colors.white,
      tabBarStyle: { backgroundColor: colors.dark, borderTopColor: colors.line, height: 68 + insets.bottom,
        paddingBottom: insets.bottom + 6, paddingTop: 5 },
      tabBarLabelStyle: { fontWeight: '600', fontSize: 12 }, tabBarLabelPosition: 'below-icon',
      tabBarActiveBackgroundColor: '#084657', tabBarItemStyle: { borderRadius: 17, marginHorizontal: 3 },
      tabBarHideOnKeyboard: true,
    }}>
      {sections.map(item => <Tabs.Screen key={item.name} name={item.name} options={{
        title: item.title,
        tabBarIcon: ({ focused, color }) => <Icon name={focused ? item.selected : item.icon} color={color} size={23} />,
      }} />)}
    </Tabs>
  );
}
