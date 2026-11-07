/**
 * "Know my info" game: memorize a parent's phone number and home address.
 * The parent enters them in the Grown-ups area; they are kept in device-only
 * secure storage and this component never sends them anywhere. It must not
 * import the AI client or Supabase (enforced by a unit test).
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getFamilyInfo, type FamilyInfo } from '../lib/secure';
import { colors, font, radius, fonts } from '../theme';
import { Btn, Card, GuideSays, P } from './ui';

type Game = 'phone' | 'street';

export function InfoGame({ onWin }: { onWin: () => void }) {
  const [info, setInfo] = useState<FamilyInfo | null | undefined>(undefined);
  const [game, setGame] = useState<Game>('phone');
  useEffect(() => {
    getFamilyInfo().then(setInfo).catch(() => setInfo(null));
  }, []);

  if (info === undefined) return null;
  if (!info || (!info.phone && !info.street)) {
    return <GuideSays text="Ask your grown-up to add their phone number and your address in the Grown-ups area. Then we can play!" mood="caring" />;
  }
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {info.phone ? <Btn label="📞 Phone number" kind={game === 'phone' ? 'primary' : 'ghost'} onPress={() => setGame('phone')} style={{ flex: 1 }} /> : null}
        {info.street ? <Btn label="🏠 Address" kind={game === 'street' ? 'primary' : 'ghost'} onPress={() => setGame('street')} style={{ flex: 1 }} /> : null}
      </View>
      {game === 'phone' && info.phone ? <PhoneGame phone={info.phone} onWin={onWin} /> : null}
      {game === 'street' && info.street ? <StreetGame street={info.street} city={info.city} onWin={onWin} /> : null}
    </View>
  );
}

/** Fill in the missing digits; more digits go missing as the child gets better. */
function PhoneGame({ phone, onWin }: { phone: string; onWin: () => void }) {
  const digits = phone.replace(/\D/g, '').split('');
  const [round, setRound] = useState(1);
  const hidden = useMemo(() => {
    const n = Math.min(digits.length, round + 1);
    const idx = new Set<number>();
    while (idx.size < n) idx.add(Math.floor(Math.random() * digits.length));
    return [...idx].sort((a, b) => a - b);
  }, [round, digits.length]);
  const [filled, setFilled] = useState<string[]>([]);
  const [msg, setMsg] = useState('');
  const complete = filled.length === hidden.length;
  const correct = complete && hidden.every((h, i) => digits[h] === filled[i]);

  useEffect(() => {
    setFilled([]);
    setMsg('');
  }, [round]);

  useEffect(() => {
    if (!complete) return;
    if (correct) {
      setMsg(round >= digits.length - 1 ? 'You know the whole number by heart! 🌟' : 'Yes! You remembered!');
      onWin();
    } else setMsg('Almost! Let’s try those again.');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [complete]);

  let k = 0;
  return (
    <Card>
      <P>Fill in the missing numbers:</P>
      <View style={s.digits}>
        {digits.map((d, i) => {
          const isHidden = hidden.includes(i);
          const shown = isHidden ? filled[k++] ?? '?' : d;
          return (
            <View key={i} style={[s.digit, isHidden && s.blank]}>
              <Text style={s.digitText}>{shown}</Text>
            </View>
          );
        })}
      </View>
      {!complete && (
        <View style={s.pad}>
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((n) => (
            <Pressable key={n} accessibilityRole="button" onPress={() => setFilled((f) => [...f, n])} style={s.key}>
              <Text style={s.keyText}>{n}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {msg ? <GuideSays text={msg} mood={correct ? 'proud' : 'caring'} /> : null}
      {complete && (
        <Btn
          label={correct ? 'Harder! ➜' : 'Try again'}
          onPress={() => (correct ? setRound((r) => Math.min(r + 1, digits.length - 1)) : (setFilled([]), setMsg('')))}
        />
      )}
    </Card>
  );
}

/** Pick your real street from three choices, then say the whole address out loud. */
function StreetGame({ street, city, onWin }: { street: string; city: string; onWin: () => void }) {
  const options = useMemo(() => {
    const num = street.match(/\d+/)?.[0] ?? '1';
    const name = street.replace(/^\s*\d+\s*/, '');
    const fakeNum = String(Number(num) + 3 + Math.floor(Math.random() * 20));
    const fakes = [`${fakeNum} ${name}`, `${num} ${['Maple', 'Sunny', 'River'][Math.floor(Math.random() * 3)]} Lane`];
    return [street, ...fakes].sort(() => Math.random() - 0.5);
  }, [street]);
  const [picked, setPicked] = useState<string | null>(null);
  const right = picked === street;
  return (
    <Card>
      <P>Which one is your home?</P>
      {options.map((o) => (
        <Btn
          key={o}
          label={o}
          kind={picked === o ? (right ? 'primary' : 'danger') : 'soft'}
          onPress={() => {
            setPicked(o);
            if (o === street) onWin();
          }}
        />
      ))}
      {picked && (
        <GuideSays
          text={right ? `Yes! Now say it all out loud: ${street}${city ? `, ${city}` : ''}. Say it three times!` : 'Good try! Look again.'}
          mood={right ? 'proud' : 'caring'}
        />
      )}
      <P soft>Only share your address with police, firefighters, a 911 helper, or a grown-up you trust.</P>
    </Card>
  );
}

const s = StyleSheet.create({
  digits: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  digit: { width: 34, height: 46, borderRadius: 8, backgroundColor: '#F4F4F8', alignItems: 'center', justifyContent: 'center' },
  blank: { backgroundColor: '#FFF3C4', borderWidth: 2, borderColor: colors.accent },
  digitText: { fontSize: font.title, fontFamily: fonts.heavy, color: colors.ink },
  pad: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  key: { width: 56, height: 56, borderRadius: radius, backgroundColor: '#fff', borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  keyText: { fontSize: 24, fontFamily: fonts.heavy, color: colors.ink },
});
