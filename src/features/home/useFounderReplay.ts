// Preview builds only: opening Home with ?founder=replay plays the founder's reveal without touching anyone's real progress.
import { useSyncExternalStore } from 'react';

const read = () => process.env.NEXT_PUBLIC_FOUNDER_REPLAY === '1' && new URLSearchParams(window.location.search).get('founder') === 'replay';

export const useFounderReplay = () => useSyncExternalStore(() => () => {}, read, () => false);
