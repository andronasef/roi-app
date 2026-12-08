import { View } from 'react-native';

import { Text } from '../../components/ui/text';
import { pick } from '../../lib/i18n/language';
import { useProfile } from '../profile/context';
import type { Gender } from '../profile/repository';
import { SettingsPage } from './SettingsLayout';

/**
 * «قصة روعي» (Settings › الدعم): the owner's own words on why Ro'i exists.
 * Kept close to how he wrote it; only spelling was tidied. The Arabic speaks to
 * the reader, so it follows their gender; English needs one version.
 */
const STORY = pick({
  ar: {
    title: 'قصة روعي',
    paragraphs: (g: Gender) => {
      const f = g === 'female';
      return [
        f
          ? 'يمكن هرغي كتير، بس إنتي اللي عايزة تسمعي القصة 😄'
          : 'يمكن هرغي كتير، بس إنت اللي عايز تسمع القصة 😄',
        'الموضوع ابتدى بواعظة اسمها ساندي جيكوب، حكت إنها فوق كل آية في الكتاب المقدس نفسها تتحقق في حياتها بتكتب اسمها.',
        f
          ? 'الفكرة دي أسرتني: وعود الله عمرك ما هتعيشيها غير لما تاخديها على حياتك، باسمك. فابتديت أعمل أبلكيشن «ليا أنا»، اللي كان فيه آية كل يوم باسمك، وبعدها ضفتله أسماء الله (العبري) والبركات الروحية لكل مؤمن.'
          : 'الفكرة دي أسرتني: وعود الله عمرك ما هتعيشها غير لما تاخدها على حياتك، باسمك. فابتديت أعمل أبلكيشن «ليا أنا»، اللي كان فيه آية كل يوم باسمك، وبعدها ضفتله أسماء الله (العبري) والبركات الروحية لكل مؤمن.',
        'بعد ما عملته وقف، ومعملتش حاجة فيه، لحد ما من قريب فكّرت أعمل روعي: إنه مايبقاش أداة واحدة، لكن مجموعة أدوات يقدر يستخدمها كل مؤمن، ويكبر أكتر وأكتر كل يوم!',
        'يمكن الأبلكيشن صغير ومفيش ناس كتير تعرفه، بس أنا نفسي، ومؤمن، إن التأثير مش بالعدد، وإنه لو واحد بس هو المستفيد منه، برضو هفضل أكمّله وأكبّره.',
        f
          ? 'أتمنى تتبسطي وإنتي بتستخدميه، وبصلّي إنه يفيد ويبارك ناس أكتر وأكتر.'
          : 'أتمنى تتبسط وإنت بتستخدمه، وبصلّي إنه يفيد ويبارك ناس أكتر وأكتر.',
        'شكرًا لاستماعك 🤍',
      ];
    },
  },
  en: {
    title: "Ro'i's Story",
    paragraphs: () => [
      "I might ramble a bit, but you're the one who wanted to hear the story 😄",
      'It started with a preacher named Sandy Jacob. She shared that above every verse in the Bible she longs to see come true in her life, she writes her name.',
      "That idea captured me: you'll never live God's promises until you take them over your own life, in your own name. So I started building an app called \"For Me\", with a verse every day in your name. Later I added the (Hebrew) names of God and the spiritual blessings of every believer.",
      "After I built it, it stalled and I didn't touch it, until recently I thought of making Ro'i: not just one tool, but a set of tools any believer can use, growing more and more every day!",
      "The app may be small, and not many people know it, but I hope, and believe, that impact isn't measured in numbers. Even if just one person benefits from it, I'll keep building it and growing it.",
      'I hope you enjoy using it, and I pray it helps and blesses more and more people.',
      'Thank you for listening 🤍',
    ],
  },
});

export function StoryScreen() {
  const { profile } = useProfile();
  const paragraphs = STORY.paragraphs(profile.gender);
  return (
    <SettingsPage title={STORY.title}>
      <View className="gap-4 rounded-2xl border border-border bg-card p-5">
        {paragraphs.map((p, i) => (
          <Text
            key={i}
            className={`text-start leading-7 text-foreground ${
              i === paragraphs.length - 1 ? 'text-base font-bold' : 'text-base'
            }`}
          >
            {p}
          </Text>
        ))}
      </View>
    </SettingsPage>
  );
}
