import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Txt } from '@/components/ui';
import { jobs, popularJobs } from '@/data/jobs';
import { haptics } from '@/lib/haptics';
import { makeStyles, useColors } from '@/lib/theme';
import { fonts, radius } from '@/theme';

/** Lower case without accents, so "cafe" finds "Café". */
const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Type to search, tap to pick: only jobs from the list, so profiles stay clean. */
export function JobPicker({ value, onChange }: { value: string; onChange: (job: string) => void }) {
  const colors = useColors();
  const styles = useStyles();
  const [query, setQuery] = useState('');
  const q = plain(query.trim());
  // Names that start with what was typed come first, then names with a word that does, then the rest.
  const rank = (j: string) => (plain(j).startsWith(q) ? 0 : plain(j).split(/[\s/-]+/).some((w) => w.startsWith(q)) ? 1 : 2);
  const found = q
    ? jobs
        .filter((j) => plain(j).includes(q))
        .sort((a, b) => rank(a) - rank(b))
        .slice(0, 8)
    : [];
  const pick = (j: string) => {
    haptics.select();
    onChange(j === value ? '' : j);
    setQuery('');
  };

  return (
    <View style={{ gap: 12 }}>
      {!!value && (
        <View style={styles.picked}>
          <Icon name="briefcase" size={18} color={colors.bg} />
          <Txt weight="bold" color={colors.bg} style={{ flex: 1 }}>
            {value}
          </Txt>
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${value}`} hitSlop={10} onPress={() => pick(value)}>
            <Icon name="x" size={18} color={colors.bg} />
          </Pressable>
        </View>
      )}
      <View style={styles.search}>
        <Icon name="search" size={18} color={colors.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={value ? 'Search for another job' : 'Search jobs, e.g. nurse'}
          placeholderTextColor={colors.muted}
          autoCorrect={false}
          autoCapitalize="none"
          accessibilityLabel="Search jobs"
          style={styles.input}
        />
        {!!query && (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={10} onPress={() => setQuery('')}>
            <Icon name="x" size={16} color={colors.muted} />
          </Pressable>
        )}
      </View>
      {q ? (
        found.length ? (
          <View style={styles.list}>
            {found.map((j, i) => (
              <Pressable key={j} accessibilityRole="button" onPress={() => pick(j)} style={[styles.row, i === found.length - 1 && { borderBottomWidth: 0 }]}>
                <Txt style={{ flex: 1 }}>{j}</Txt>
                {j === value && <Icon name="check" size={16} color={colors.text} />}
              </Pressable>
            ))}
          </View>
        ) : (
          <Txt size={13} color={colors.muted} style={{ paddingHorizontal: 4 }}>
            Not on our list yet. Try a similar job.
          </Txt>
        )
      ) : (
        <View style={styles.tags}>
          {popularJobs.map((j) => {
            const on = j === value;
            return (
              <Pressable key={j} accessibilityRole="button" onPress={() => pick(j)} style={[styles.tag, on && { backgroundColor: colors.text }]}>
                <Txt weight="semibold" color={on ? colors.bg : colors.text}>
                  {j}
                </Txt>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  picked: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 50, paddingHorizontal: 16, borderRadius: radius.md, backgroundColor: colors.text },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 50, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: colors.surface },
  input: { flex: 1, height: 50, fontSize: 15, fontFamily: fonts.regular, color: colors.text },
  list: { borderRadius: radius.md, backgroundColor: colors.surface, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', height: 48, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { height: 40, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.surface, justifyContent: 'center' },
}));
