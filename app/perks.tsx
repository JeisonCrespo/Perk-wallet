/** Ruta /perks — nivel, recompensas, insignias y cómo ganar puntos (diseño "MezclaPerks"). */
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { Screen } from '../src/ui/components';
import { BottomSheet } from '../src/ui/blocks';
import { T, useUI } from '../src/ui/theme';
import { AppearanceSettings, BadgeGrid, LevelRoad, PerksHero, XpRulesCard } from '../src/ui/game';
import { useFinance } from '../src/context/FinanceContext';
import { useGame } from '../src/game/GameContext';

export default function PerksScreen() {
  const { c } = useUI();
  const { userProfile } = useFinance();
  const { enabled } = useGame();
  const [allBadges, setAllBadges] = useState(false);
  const [styleSheet, setStyleSheet] = useState(false);
  const name = userProfile?.name?.trim() || 'Tú';

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          accessibilityRole="button"
          accessibilityLabel="Volver"
          hitSlop={8}
          style={{ width: 44, height: 44, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}
        >
          <ChevronLeft size={22} color={c.text} />
        </Pressable>
        <Text style={[T.screenTitle, { color: c.text }]} accessibilityRole="header">
          Perks
        </Text>
      </View>

      {!enabled ? (
        <Text style={[T.body, { color: c.textSecondary }]}>
          Las misiones y perks están apagados. Puedes encenderlos en Ajustes › Misiones y perks. Tus puntos siguen guardados.
        </Text>
      ) : (
        <>
          <PerksHero name={name} avatarUri={userProfile?.avatarUri} />
          <LevelRoad onPickAccent={() => setStyleSheet(true)} onPickCards={() => setStyleSheet(true)} />
          <BadgeGrid limit={4} onSeeAll={() => setAllBadges(true)} />
          <XpRulesCard />
        </>
      )}

      <BottomSheet visible={allBadges} title="Insignias" onClose={() => setAllBadges(false)}>
        <BadgeGrid />
      </BottomSheet>

      <BottomSheet visible={styleSheet} title="Tema y colores" onClose={() => setStyleSheet(false)}>
        <AppearanceSettings />
      </BottomSheet>
    </Screen>
  );
}
