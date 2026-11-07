import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, font, radius, fonts } from '../theme';
import { Btn, P } from './ui';

/**
 * A grown-up check (a two-digit sum typed as a number) used before consent.
 * It keeps young children out of the setup; it is NOT verifiable parental
 * consent by itself. TODO(legal-review): confirm the consent method.
 */
export function AdultCheck({ onPass }: { onPass: () => void }) {
  const [a, b] = useMemo(() => [12 + Math.floor(Math.random() * 60), 11 + Math.floor(Math.random() * 30)], []);
  const [value, setValue] = useState('');
  const [wrong, setWrong] = useState(false);
  return (
    <View style={{ gap: 12 }}>
      <P>Grown-ups only: please type the answer as a number.</P>
      <Text style={s.q}>
        What is {words(a)} plus {words(b)}?
      </Text>
      <TextInput
        value={value}
        onChangeText={(t) => {
          setValue(t.replace(/\D/g, ''));
          setWrong(false);
        }}
        keyboardType="number-pad"
        style={s.input}
        accessibilityLabel="Answer"
        maxLength={3}
      />
      {wrong ? <P soft>That’s not quite right. Try again.</P> : null}
      <Btn label="Continue" onPress={() => (Number(value) === a + b ? onPass() : setWrong(true))} disabled={!value} />
    </View>
  );
}

/** PIN entry (4 digits). */
export function PinPad({ title, onSubmit, error }: { title: string; onSubmit: (pin: string) => void; error?: string }) {
  const [pin, setPin] = useState('');
  return (
    <View style={{ gap: 12 }}>
      <P>{title}</P>
      <TextInput
        value={pin}
        onChangeText={(t) => setPin(t.replace(/\D/g, '').slice(0, 4))}
        keyboardType="number-pad"
        secureTextEntry
        style={[s.input, { letterSpacing: 12, textAlign: 'center' }]}
        accessibilityLabel="Four digit PIN"
        maxLength={4}
        onSubmitEditing={() => {
          if (pin.length !== 4) return;
          onSubmit(pin);
          setPin('');
        }}
      />
      {error ? <Text style={{ color: colors.danger, fontSize: font.small }}>{error}</Text> : null}
      <Btn
        label="OK"
        disabled={pin.length !== 4}
        onPress={() => {
          onSubmit(pin);
          setPin('');
        }}
      />
    </View>
  );
}

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

/** Numbers as words so a young child cannot just read the digits. */
function words(n: number): string {
  if (n < 20) return ONES[n];
  const t = TENS[Math.floor(n / 10)];
  return n % 10 ? `${t}-${ONES[n % 10]}` : t;
}

const s = StyleSheet.create({
  q: { fontSize: font.title, fontFamily: fonts.heavy, color: colors.ink },
  input: {
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: colors.line,
    borderRadius: radius,
    padding: 14,
    fontSize: font.title,
    color: colors.ink,
  },
});
