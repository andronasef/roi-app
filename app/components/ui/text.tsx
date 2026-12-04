import { cn } from '@/lib/utils';
import { Slot } from '@rn-primitives/slot';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { useAppFont, useTextScale } from '@/features/scripture/scripture';
import { Platform, Text as RNText, type Role } from 'react-native';

const textVariants = cva(
  cn(
    'text-foreground text-base',
    Platform.select({
      web: 'select-text',
    })
  ),
  {
    variants: {
      variant: {
        default: '',
        h1: cn(
          'text-center text-4xl font-extrabold',
          Platform.select({ web: 'scroll-m-20 text-balance' })
        ),
        h2: cn(
          'border-border border-b pb-2 text-3xl font-semibold',
          Platform.select({ web: 'scroll-m-20 first:mt-0' })
        ),
        h3: cn('text-2xl font-semibold', Platform.select({ web: 'scroll-m-20' })),
        h4: cn('text-xl font-semibold', Platform.select({ web: 'scroll-m-20' })),
        p: 'mt-3 leading-7 sm:mt-6',
        blockquote: 'mt-4 border-s-2 ps-3 italic sm:mt-6 sm:ps-6',
        code: cn(
          'bg-muted relative rounded px-[0.3rem] py-[0.2rem] font-mono text-sm font-semibold'
        ),
        lead: 'text-muted-foreground text-xl',
        large: 'text-lg font-semibold',
        small: 'text-sm font-medium leading-none',
        muted: 'text-muted-foreground text-sm',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

type TextVariantProps = VariantProps<typeof textVariants>;

type TextVariant = NonNullable<TextVariantProps['variant']>;

const ROLE: Partial<Record<TextVariant, Role>> = {
  h1: 'heading',
  h2: 'heading',
  h3: 'heading',
  h4: 'heading',
  blockquote: Platform.select({ web: 'blockquote' as Role }),
  code: Platform.select({ web: 'code' as Role }),
};

const ARIA_LEVEL: Partial<Record<TextVariant, string>> = {
  h1: '1',
  h2: '2',
  h3: '3',
  h4: '4',
};

// Tailwind default sizes at NativeWind's 14px rem: [fontSize, lineHeight].
const SIZES: Record<string, [number, number]> = {
  xs: [10.5, 14], sm: [12.25, 17.5], base: [14, 21], lg: [15.75, 24.5],
  xl: [17.5, 24.5], '2xl': [21, 28], '3xl': [26.25, 31.5], '4xl': [31.5, 35],
};
// leading-* used in the app: number = × fontSize, string = fixed px.
const LEADING: Record<string, number | string> = {
  none: 1, snug: 1.375, '5': '17.5', '7': '24.5',
};

/** Scaled fontSize/lineHeight for the final (twMerged) class list; null at scale 1. */
function scaledSize(classes: string, scale: number) {
  if (scale === 1) return null;
  const size = SIZES[/\btext-(xs|sm|base|lg|[234]?xl)\b/.exec(classes)?.[1] ?? 'base'];
  if (!size) return null;
  const fontSize = size[0] * scale;
  const leading = LEADING[/\bleading-(\w+)\b/.exec(classes)?.[1] ?? ''];
  const lineHeight =
    typeof leading === 'number' ? fontSize * leading
    : typeof leading === 'string' ? Number(leading) * scale
    : size[1] * scale;
  return { fontSize, lineHeight };
}

const TextClassContext = React.createContext<string | undefined>(undefined);

function Text({
  className,
  asChild = false,
  variant = 'default',
  ...props
}: React.ComponentProps<typeof RNText> &
  React.RefAttributes<typeof RNText> &
  TextVariantProps & {
    asChild?: boolean;
  }) {
  const textClass = React.useContext(TextClassContext);
  const Component = asChild ? Slot : RNText;
  const font = useAppFont();
  const scale = useTextScale();
  const classes = cn(textVariants({ variant }), textClass, className);
  // Amiri/Scheherazade ship only Regular+Bold; Android won't map weights onto family names.
  const isBold =
    variant === 'h1' || variant === 'h2' || variant === 'h3' || variant === 'h4' ||
    variant === 'large' ||
    /\bfont-(medium|semibold|bold|extrabold|black)\b/.test(`${className ?? ''} ${textClass ?? ''}`);
  // Strip Tailwind font-weight classes so NativeWind does not pass fontWeight alongside
  // fontFamily, which causes Android Fabric TextLayoutManager to mismeasure custom Arabic
  // fonts in flex-row buttons and clip the last word.
  const resolvedClasses = classes.replace(
    /\bfont-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black)\b/g,
    '',
  );
  // Android root cause: a shrink-wrapped label (button, chip) is re-measured with
  // AT_MOST = its own measured width after a dp<->px round trip, and RN's
  // TextLayoutManager does floor(width) there, so 236.99998px -> 236 < 237 needed
  // and StaticLayout wraps the last word onto a clipped second line. A trailing
  // THIN SPACE adds >=1px to the measured (desired) width but hangs at line end,
  // so the real glyphs always fit. Applies to every plain-text Text, no opt-in.
  // numberOfLines={1} labels also get NBSPs so they can never break at spaces.
  const plain =
    typeof props.children === 'string' || typeof props.children === 'number'
      ? String(props.children)
      : Array.isArray(props.children) &&
          props.children.every((c) => typeof c === 'string' || typeof c === 'number')
        ? props.children.join('')
        : null;
  const resolvedChildren =
    Platform.OS === 'android' && plain
      ? (props.numberOfLines === 1 ? plain.replace(/ /g, '\u00A0') : plain) + '\u2009'
      : props.children;
  return (
    <Component
      className={resolvedClasses}
      role={variant ? ROLE[variant] : undefined}
      aria-level={variant ? ARIA_LEVEL[variant] : undefined}
      textBreakStrategy={Platform.OS === 'android' ? 'simple' : undefined}
      {...props}
      style={[
        { fontFamily: isBold ? font.bold : font.regular, fontWeight: 'normal' },
        scaledSize(classes ?? '', scale),
        props.style,
      ]}
    >
      {resolvedChildren}
    </Component>
  );
}

export { Text, TextClassContext };
