import { StyleSheet, Text, View } from 'react-native';

import { parseDialogue, splitTags } from '@/lib/script';
import { colors, radius } from '@/lib/theme';

// A script as it will be read: delivery tags like [excited] are shown as small markers,
// and a dialogue shows who says each line.
export function ScriptView({ script, speakers }: { script: string; speakers: number }) {
  if (speakers === 2) {
    return (
      <View style={styles.list}>
        {parseDialogue(script).map((turn, index) => (
          <View key={index} style={styles.turn}>
            <View style={[styles.speaker, turn.speaker === 'Guest' && styles.guest]}>
              <Text style={[styles.speakerText, turn.speaker === 'Guest' && styles.guestText]}>{turn.speaker}</Text>
            </View>
            <TaggedText text={turn.text} />
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={styles.list}>
      {script
        .split('\n')
        .filter((line) => line.trim())
        .map((line, index) => (
          <TaggedText key={index} text={line} />
        ))}
    </View>
  );
}

function TaggedText({ text }: { text: string }) {
  return (
    <Text style={styles.text}>
      {splitTags(text).map((part, index) =>
        part.tag ? (
          <Text key={index} style={styles.tag}>
            {` ${part.text.slice(1, -1)} `}
          </Text>
        ) : (
          part.text
        ),
      )}
    </Text>
  );
}

// Plain words for previews: no tags or speaker labels
export function plainScript(script: string) {
  return script
    .replace(/\[[^\]\n]+\]/g, ' ')
    .replace(/^\s*(host|guest)\s*:\s*/gim, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  turn: { gap: 6 },
  speaker: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  guest: { backgroundColor: colors.accentSoft },
  speakerText: { fontSize: 12, fontWeight: '800', color: colors.primary },
  guestText: { color: colors.accentPressed },
  text: { fontSize: 16, lineHeight: 25, color: colors.ink },
  tag: { fontSize: 12, fontWeight: '700', color: colors.primary, backgroundColor: colors.primarySoft },
});