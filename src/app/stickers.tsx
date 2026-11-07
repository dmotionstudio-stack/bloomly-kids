/** The sticker book: every sticker shows how to earn it; earned ones pop in color. */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GuideSays, Screen } from '../components/ui';
import { STICKERS } from '../content/stickers';
import { useStore } from '../state/store';
import { colors, font, fonts, radius } from '../theme';

export default function StickerBook() {
  const { state } = useStore();
  const got = state.progress.stickers ?? {};
  const count = STICKERS.filter((s) => got[s.id]).length;
  return (
    <Screen title="My Sticker Book" emoji="🌟" bg="#FFF7E6">
      <GuideSays
        text={count ? `You have ${count} sticker${count === 1 ? '' : 's'}! Every one is for trying, finishing or being brave.` : 'Stickers are for trying new things! Explore the rooms and see what you find.'}
        mood="proud"
      />
      <View style={s.grid}>
        {STICKERS.map((st) => {
          const earned = Boolean(got[st.id]);
          return (
            <View key={st.id} style={[s.cell, earned ? s.earned : s.locked]} accessibilityLabel={`${st.name}. ${earned ? 'Earned' : `Not yet: ${st.how}`}`}>
              <Text style={[s.emoji, !earned && { opacity: 0.25 }]}>{earned ? st.emoji : '❔'}</Text>
              <Text style={s.name}>{st.name}</Text>
              <Text style={s.how}>{st.how}</Text>
            </View>
          );
        })}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  cell: { width: 150, minHeight: 150, borderRadius: radius, padding: 10, alignItems: 'center', justifyContent: 'center', gap: 2, borderWidth: 3 },
  earned: { backgroundColor: '#FFFFFF', borderColor: colors.accent, transform: [{ rotate: '-2deg' }] },
  locked: { backgroundColor: '#F6EFE2', borderColor: '#EADFCB', borderStyle: 'dashed' },
  emoji: { fontSize: 48 },
  name: { fontFamily: fonts.heavy, fontSize: font.body, color: colors.ink, textAlign: 'center' },
  how: { fontFamily: fonts.body, fontSize: 13, color: colors.inkSoft, textAlign: 'center', lineHeight: 17 },
});
