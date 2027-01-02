/** Codes that `Intl` has a name for, but that aren't countries. */
const NOT_COUNTRIES = new Set(['EU', 'EZ', 'QO', 'UN', 'XA', 'XB', 'ZZ']);

const names = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' });

/** IN gives India. A code without a name stays as it is. */
export const countryName = (code: string) => names.of(code) ?? code;

function listCountries(): Record<string, string> {
  const letters = Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  const countries: [string, string][] = [];
  for (const first of letters) {
    for (const second of letters) {
      const code = first + second;
      const name = names.of(code);
      if (!name || NOT_COUNTRIES.has(code)) continue;
      // Leaves out old codes that now mean another one, such as UK for GB.
      if (new Intl.Locale('und', { region: code }).region !== code) continue;
      countries.push([code, name]);
    }
  }
  return Object.fromEntries(
    countries.sort(([, a], [, b]) => a.localeCompare(b, 'en')),
  );
}

/** Every country's name by its code, in order of name. */
export const COUNTRY_LABELS = listCountries();
