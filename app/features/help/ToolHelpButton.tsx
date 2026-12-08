import { type Href, useRouter } from 'expo-router';
import { HelpCircle } from 'lucide-react-native';
import { Pressable } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { ROUTES } from '@/constants/app';
import type { ToolId } from './help-content';
import { HELP_STRINGS as S } from './strings';

interface ToolHelpButtonProps {
  tool: ToolId;
  className?: string;
}

/** Permanent (?) app-bar button navigating to /help/[tool] via shared push transition. */
export function ToolHelpButton({
  tool,
  className = 'border border-border bg-card',
}: ToolHelpButtonProps) {
  const router = useRouter();

  return (
    <Pressable
      onPress={() => router.push(`${ROUTES.help}/${tool}` as Href)}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={S.helpButtonLabel}
      className={`min-h-[44px] min-w-[44px] items-center justify-center rounded-xl ${className}`}
    >
      <Icon as={HelpCircle} size={20} className="text-foreground" />
    </Pressable>
  );
}
