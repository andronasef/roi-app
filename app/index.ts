// Must stay first: sets the app language + layout direction before any other module reads strings.
import './lib/i18n/boot';
import './features/widgets/android/register';
import 'expo-router/entry';
