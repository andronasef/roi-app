import type { LucideIcon } from 'lucide-react-native';

import { TeachingEmptyState } from '@/components/TeachingEmptyState';
import { useProfile } from '@/features/profile/context';
import {
  resolveGenderedText,
  TOOL_HELP_CONTENT,
  type ToolId,
} from './help-content';

interface ToolEmptyStateProps {
  tool: ToolId;
  icon: LucideIcon;
  onPress: () => void;
}

/** Gender-aware teaching empty state using the per-tool copy in TOOL_HELP_CONTENT (HELP-02, D-06). */
export function ToolEmptyState({ tool, icon, onPress }: ToolEmptyStateProps) {
  const { profile } = useProfile();
  const { emptyState } = TOOL_HELP_CONTENT[tool];

  return (
    <TeachingEmptyState
      icon={icon}
      heading={resolveGenderedText(emptyState.heading, profile.gender)}
      body={resolveGenderedText(emptyState.body, profile.gender)}
      ctaLabel={emptyState.cta}
      onPress={onPress}
    />
  );
}
