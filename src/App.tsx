import { useState } from 'react';
import Onboarding from './onboarding/Onboarding';
import CameraSetup from './onboarding/screens/CameraSetup';

// shortcut: shows onboarding then the camera check; T-20 adds screens 8–12, T-21 saves the profile and adds Home.
export default function App() {
  const [onboarded, setOnboarded] = useState(false);
  return onboarded ? <CameraSetup /> : <Onboarding onFinish={() => setOnboarded(true)} />;
}
