import { useState } from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';

import { Icon } from '@/components/icon';
import { Txt } from '@/components/ui';
import { haptics } from '@/lib/haptics';
import { t, useLanguage } from '@/lib/i18n';
import { makeStyles, useColors } from '@/lib/theme';
import { fonts } from '@/theme';

/** 0 to 4: length, upper and lower case, a number, a symbol. */
export function passwordScore(pw: string) {
  if (pw.length < 8) return 0;
  let score = 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 14) score++;
  return score;
}

const levels = ['Too short', 'Weak', 'Okay', 'Strong', 'Very strong'];

/** A password box with a show/hide eye, and (for new passwords) a strength bar. */
export function PasswordField({ label, value, strength = false, ...input }: TextInputProps & { label: string; value: string; strength?: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  const lang = useLanguage();
  const [shown, setShown] = useState(false);
  const score = passwordScore(value);
  const barColors = [colors.alert, colors.alert, '#FF8A3D', colors.success, colors.success];
  return (
    <View style={{ gap: 6 }}>
      <Txt size={12} weight="semibold" color={colors.muted}>
        {label}
      </Txt>
      <View>
        <TextInput
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          autoCorrect={false}
          {...input}
          value={value}
          placeholder={input.placeholder ? t(input.placeholder, lang) : undefined}
          secureTextEntry={!shown}
          style={styles.input}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={shown ? 'Hide password' : 'Show password'}
          onPress={() => {
            haptics.select();
            setShown((s) => !s);
          }}
          hitSlop={8}
          style={styles.eye}>
          <Icon name={shown ? 'eyeOff' : 'eye'} size={20} color={colors.muted} />
        </Pressable>
      </View>
      {strength && value.length > 0 && (
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {[1, 2, 3, 4].map((i) => (
              <View key={i} style={[styles.bar, { backgroundColor: i <= score ? barColors[score] : colors.surface2 }]} />
            ))}
          </View>
          <Txt size={12} color={score >= 3 ? colors.success : colors.muted}>
            {score === 0 ? 'At least 8 characters' : levels[score]}
          </Txt>
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  input: { outlineWidth: 0, minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, color: colors.text, paddingLeft: 14, paddingRight: 48, fontSize: 15, fontFamily: fonts.regular },
  eye: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 46, alignItems: 'center', justifyContent: 'center' },
  bar: { flex: 1, height: 4, borderRadius: 2 },
}));
