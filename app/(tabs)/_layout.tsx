import React from 'react';
import { View } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, FONTS } from '../../src/context/ThemeContext';

export default function TabsLayout() {
  const { colors, isDark } = useTheme();

  const renderTabIcon = (
    name: React.ComponentProps<typeof Ionicons>['name'],
    color: string,
    size: number,
    focused: boolean
  ) => (
    <View
      style={{
        backgroundColor: focused
          ? isDark
            ? 'rgba(74, 222, 155, 0.16)'
            : 'rgba(12, 122, 78, 0.12)'
          : 'transparent',
        borderRadius: 12,
        paddingHorizontal: 14,
        paddingVertical: 5,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={name} size={size} color={color} />
    </View>
  );

  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: true,
        headerStyle: {
          backgroundColor: colors.surface,
          borderBottomColor: colors.border,
          borderBottomWidth: 1,
          elevation: 0,
          shadowOpacity: 0,
        },
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: FONTS.bodyBold, fontSize: 17 },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 68,
          paddingBottom: 10,
          paddingTop: 8,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontFamily: FONTS.bodySemi, fontSize: 11, marginTop: 2 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          headerShown: false,
          title: 'Resumen',
          tabBarIcon: ({ color, size, focused }) =>
            renderTabIcon('wallet-outline', String(color), size, focused),
        }}
      />
      <Tabs.Screen
        name="accounts"
        options={{
          title: 'Bancos',
          tabBarIcon: ({ color, size, focused }) =>
            renderTabIcon('card-outline', String(color), size, focused),
        }}
      />
      <Tabs.Screen
        name="recurring"
        options={{
          title: 'Control',
          headerTitle: 'Recurrentes, Préstamos y Metas',
          tabBarIcon: ({ color, size, focused }) =>
            renderTabIcon('layers-outline', String(color), size, focused),
        }}
      />
      <Tabs.Screen
        name="analytics"
        options={{
          title: 'Presupuesto',
          headerTitle: 'Gráficas y Presupuesto Mensual',
          tabBarIcon: ({ color, size, focused }) =>
            renderTabIcon('pie-chart-outline', String(color), size, focused),
        }}
      />
      <Tabs.Screen
        name="categories"
        options={{
          title: 'Ajustes',
          headerTitle: 'Ajustes y Categorías',
          tabBarIcon: ({ color, size, focused }) =>
            renderTabIcon('options-outline', String(color), size, focused),
        }}
      />
    </Tabs>
  );
}
