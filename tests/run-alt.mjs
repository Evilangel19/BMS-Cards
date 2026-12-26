// The altitudes for the pilot (core/alt.js): thousands of feet, a BLOCK of two, the flight level of the refueling, the overhead pattern
import { kft, kBlock, flOf, transAlt, overheadMsl } from '../app/js/core/alt.js';
let ok = true;
const ck = (n, c, x) => {
  ok &&= !!c;
  console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : JSON.stringify(x));
};
const nb = s => s.replace(/\s/g, ' ');
ck('thousands: 25K, 17.5K', kft(25000) == '25K' && kft(17500) == '17.5K');
ck(
  'a block: 25-35K, 17.5-27.5K, 3.7-6.2K',
  kBlock([25000, 35000]) == '25-35K' && kBlock([17500, 27500]) == '17.5-27.5K' && kBlock([3700, 6200]) == '3.7-6.2K'
);
ck(
  'the transition altitude: Korea 14 000, Balkans 7 000, the others 14 000',
  transAlt('Korea KTO') == 14000 && transAlt('Balkans') == 7000 && transAlt('') == 14000 && transAlt('Israel') == 14000
);
ck(
  'FL from the transition altitude',
  flOf(24000, 14000) == 'FL240' &&
    flOf(14000, 14000) == 'FL140' &&
    nb(flOf(13500, 14000)) == '13 500 ft' &&
    flOf(8000, 7000) == 'FL080',
  flOf(13500, 14000)
);
ck('the overhead pattern: 1 500 ft over Wonju (559) = 2 060 MSL', overheadMsl(1500, 559) == 2060);
ck(
  '... a field at sea level 1 500; elevation not known 1 500',
  overheadMsl(1500, 0) == 1500 && overheadMsl(1500, null) == 1500
);
process.exit(ok ? 0 : 1);
