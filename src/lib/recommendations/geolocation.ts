export function geolocationErrorMessage(code: number): string {
  if (code === 1) {
    return 'Location access is blocked. Re-enable location permission in your browser settings, or enter a city or ZIP code.';
  }
  if (code === 2) {
    return "We couldn't determine your location. Enter a city or ZIP code instead.";
  }
  if (code === 3) {
    return 'Location took too long to respond. Try again or enter a city or ZIP code.';
  }
  return 'Location is unavailable. Enter a city or ZIP code instead.';
}
