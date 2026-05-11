import { AppFlow } from './src/AppFlow';
import { SafeAreaProvider } from 'react-native-safe-area-context';

export default function App() {
  return (
    <SafeAreaProvider>
      <AppFlow />
    </SafeAreaProvider>
  );
}
