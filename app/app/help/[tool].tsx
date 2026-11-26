import { useLocalSearchParams } from 'expo-router';

import { resolveToolId } from '@/features/help/help-content';
import { ToolHelpScreen } from '@/features/help/ToolHelpScreen';

export default function HelpToolRoute() {
  const { tool } = useLocalSearchParams<{ tool?: string }>();
  const resolvedTool = resolveToolId(tool);
  return <ToolHelpScreen tool={resolvedTool} />;
}
