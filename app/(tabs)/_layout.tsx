/**
 * Barra de pestañas exacta del diseño.
 * - Sin barra de título nativa en ninguna pestaña (cada pantalla pinta su ScreenHeader).
 * - Pestaña activa: píldora de 56 × 30 detrás del ícono.
 */
import React from 'react';
import { Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CreditCard, Layers, PieChart, SlidersVertical, Wallet, type LucideIcon } from 'lucide-react-native';
import { R, SIZE, T, useUI } from '../../src/ui/theme';
import { Snackbar } from '../../src/ui/features';
import { useUndo } from '../../src/context/UndoContext';

function TabIcon({ Icon, focused, color }: { Icon: LucideIcon; focused: boolean; color: string }) {
  const { c } = useUI();
  return (
    <View
      style={{
        width: 56,
        height: 30,
        borderRadius: R.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? c.primarySoft : 'transparent',
      }}
    >
      <Icon size={20} color={color} strokeWidth={1.8} />
    </View>
  );
}

function TabLabel({ label, focused, color }: { label: string; focused: boolean; color: string }) {
  return (
    <Text style={[focused ? T.tabActive : T.tab, { color, marginTop: 4 }]} numberOfLines={1}>
      {label}
    </Text>
  );
}

const TABS: { name: string; title: string; Icon: LucideIcon }[] = [
  { name: 'index', title: 'Resumen', Icon: Wallet },
  { name: 'accounts', title: 'Bancos', Icon: CreditCard },
  { name: 'recurring', title: 'Control', Icon: Layers },
  { name: 'analytics', title: 'Presupuesto', Icon: PieChart },
  { name: 'categories', title: 'Ajustes', Icon: SlidersVertical },
];

export default function TabsLayout() {
  const { c } = useUI();
  const insets = useSafeAreaInsets();
  const { visible, message, triggerUndo } = useUndo();

  return (
    <View style={{ flex: 1 }}>
      <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.textSecondary,
        tabBarStyle: {
          backgroundColor: c.tabBar,
          borderTopColor: c.tabBorder,
          borderTopWidth: 1,
          height: SIZE.tabBar + insets.bottom,
          paddingTop: 10,
          paddingBottom: Math.max(insets.bottom, 8),
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarItemStyle: { paddingHorizontal: 0 },
      }}
    >
      {TABS.map(({ name, title, Icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ focused, color }) => (
              <TabIcon Icon={Icon} focused={focused} color={String(color)} />
            ),
            tabBarLabel: ({ focused, color }) => (
              <TabLabel label={title} focused={focused} color={String(color)} />
            ),
          }}
        />
      ))}
      </Tabs>
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: SIZE.tabBar + insets.bottom,
        }}
      >
        <Snackbar visible={visible} message={message} onAction={triggerUndo} />
      </View>
    </View>
  );
}
