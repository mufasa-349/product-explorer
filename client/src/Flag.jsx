import { AE, BG, CH, DE, ES, FR, GB, GR, IT, NL, RO, TR, US } from 'country-flag-icons/react/3x2';

const FLAGS = { AE, BG, CH, DE, ES, FR, GB, GR, IT, NL, RO, TR, US };

export default function Flag({ code }) {
  const Svg = FLAGS[code];
  return Svg ? <Svg className="flag" aria-hidden="true" /> : <span className="flag" aria-hidden="true" />;
}
