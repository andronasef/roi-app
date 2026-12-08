import { BookOpen, Check } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { localDigits } from '../../lib/i18n/language';
import { groupLabel } from './models';
import { chapterKey, groupChapters, type ChapterRef } from './schedule';
import { S, bookName } from './strings';

export interface ChapterGroupsProps {
  chapters: readonly ChapterRef[];
  readKeys: ReadonlySet<string>;
  onToggle: (chapter: ChapterRef, read: boolean) => void;
  /** Open the reader at this chapter (the book's first unread one). Omit to hide the button. */
  onRead?: (chapter: ChapterRef) => void;
  /** Smaller chips (full schedule, tomorrow preview). */
  dense?: boolean;
}

/**
 * Chapters grouped by book: the book name, then one chip per chapter. Tapping a
 * chip marks it read (or unmarks it); read chips are filled with a check.
 */
export function ChapterGroups({ chapters, readKeys, onToggle, onRead, dense = false }: ChapterGroupsProps) {
  const groups = groupChapters(chapters);
  return (
    <View className={dense ? 'gap-2' : 'gap-3'}>
      {groups.map((g) => {
        const book = bookName(g.b);
        const firstUnread = g.cs.find((c) => !readKeys.has(chapterKey({ b: g.b, c }))) ?? g.cs[0]!;
        return (
          <View key={`${g.b}:${g.cs[0]}`} className="gap-2">
            <View className="flex-row items-center justify-between gap-2">
              <Text
                className={`flex-1 text-start font-bold text-foreground ${dense ? 'text-sm' : 'text-base'}`}
              >
                {groupLabel(g)}
              </Text>
              {onRead ? (
                <Pressable
                  onPress={() => onRead({ b: g.b, c: firstUnread })}
                  accessibilityRole="button"
                  accessibilityLabel={S.readChapterA11y(`${book} ${localDigits(firstUnread)}`)}
                  hitSlop={6}
                  className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
                >
                  <Icon as={BookOpen} size={20} className="text-accent" />
                </Pressable>
              ) : null}
            </View>
            <View className="flex-row flex-wrap gap-2">
              {g.cs.map((c) => {
                const read = readKeys.has(chapterKey({ b: g.b, c }));
                return (
                  <Pressable
                    key={c}
                    onPress={() => onToggle({ b: g.b, c }, !read)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: read }}
                    accessibilityLabel={S.chapterA11y(book, c, read)}
                    className={`flex-row items-center justify-center gap-1 rounded-xl border ${
                      dense ? 'min-h-[40px] min-w-[40px] px-2' : 'min-h-[44px] min-w-[48px] px-3'
                    } ${read ? 'border-primary bg-primary' : 'border-border bg-card'}`}
                  >
                    {read ? (
                      <Icon as={Check} size={14} className="text-primary-foreground" />
                    ) : null}
                    <Text
                      className={`text-sm font-bold ${read ? 'text-primary-foreground' : 'text-foreground'}`}
                    >
                      {localDigits(c)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}
