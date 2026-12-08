import { type Href, useRouter } from 'expo-router';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';
import { Pressable } from 'react-native';

import { ROUTES } from '../constants/app';
import { isRtlUi, pick } from '../lib/i18n/language';
import { Icon } from './ui/icon';

const DEFAULT_LABEL = pick({ ar: 'ارجع للشاشة الرئيسية', en: 'Go back' });
// Points to where the previous screen slides back from: right in RTL, left in LTR.
const BackArrow = isRtlUi() ? ArrowRight : ArrowLeft;

type Props = {
  /** Where to go when there is no history (deep link / widget / after replace). */
  fallback?: Href;
  label?: string;
  className?: string;
};

/** Shared header back button: pop if possible, otherwise replace with `fallback`. */
export function BackButton({
  fallback = ROUTES.home,
  label = DEFAULT_LABEL,
  className = 'border border-border bg-card',
}: Props) {
  const router = useRouter();
  return (
    <Pressable
      onPress={() =>
        router.canGoBack() ? router.back() : router.replace(fallback)
      }
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={`min-h-[44px] min-w-[44px] items-center justify-center rounded-xl ${className}`}
    >
      <Icon as={BackArrow} size={20} className="text-foreground" />
    </Pressable>
  );
}
