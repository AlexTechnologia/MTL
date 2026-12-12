export interface SpeedScenario {
  id: 'reference' | 'recommended' | 'fast';
  label: string;
  speedKmh: number;
  speedRangeLabel: string;
  rpmLabel: string;
  efficiencyMin: number;
  efficiencyMax: number;
  efficiencyMid: number;
  totalFuelLabel: string;
  totalCostLabel: string;
  splitFourLabel: string;
  lowFuelWarning: string;
  ticketRisk: string;
  notes: string;
}

export interface DepartureWindow {
  id: 'outbound' | 'return-morning' | 'return-evening';
  direction: 'Outbound' | 'Return';
  title: string;
  dayAndTime: string;
  arrivalWindow: string;
  highlights: string[];
  tagText: string;
}

export interface ChecklistItem {
  id: string;
  category: 'parking' | 'pretrip';
  label: string;
  detail: string;
}

export interface AccordPartItem {
  part: string;
  spec: string;
  partNumber?: string;
}

export const TRIP_ADDRESSES = {
  origin: '31 Tristan Crescent, Breslau, ON N0B 1M0, Canada',
  originShort: '31 Tristan Crescent, Breslau, ON (N0B 1M0)',
  destination: '3600 Avenue du Parc, Montréal, QC H2X 3R2, Canada',
  destinationShort: '3600 Avenue du Parc, Montréal, QC (H2X 3R2)',
  destinationNeighborhood: 'Milton-Parc / McGill Ghetto (base of Mount Royal)',
  cornwallStop: 'Brookdale Ave & Highway 401, Cornwall, ON, Canada',
  cornwallLabel: 'Cornwall, ON — Exit 789 (Brookdale Ave)',
};

export const TRIP_COORDS = {
  origin: { lat: 43.4924, lng: -80.3983 },
  cornwall: { lat: 45.0476, lng: -74.7698 },
  morrisburg: { lat: 44.8977, lng: -75.183 },
  destination: { lat: 45.5104, lng: -73.5763 },
};

// Highway ON-401 E -> Autoroute 20 E fallback geometry if public OSRM server is temporarily busy
export const FALLBACK_CORRIDOR_POINTS: Array<[number, number]> = [
  [43.4924, -80.3983], // Breslau
  [43.4516, -80.1292], // Campbellville / 401
  [43.5245, -79.8736], // Milton / 401
  [43.7289, -79.4521], // North York / 401
  [43.8561, -79.0204], // Ajax / 401
  [43.9682, -78.1677], // Cobourg / 401
  [44.1879, -77.3832], // Belleville / 401
  [44.2654, -76.5061], // Kingston / 401
  [44.6021, -75.6894], // Brockville / 401
  [44.8977, -75.183],  // Morrisburg / 401
  [45.0476, -74.7698], // Cornwall Exit 789
  [45.2134, -74.3532], // Rivière-Beaudette / QC border (A-20)
  [45.3941, -74.0273], // Vaudreuil-Dorion / A-20
  [45.4519, -73.7498], // Dorval / A-20
  [45.5104, -73.5763], // 3600 Avenue du Parc, Montréal
];

export const TRIP_OVERVIEW = {
  datesLabel: 'Mon, Jan 4 – Fri, Jan 8, 2027',
  nightsDays: '4 nights · 5 days',
  fullDaysInMontreal: '3 full days in Montréal (Tue / Wed / Thu)',
  schoolSchedule: 'McGill classes start Tue, Jan 5 · Ontario classes start Mon, Jan 11 (Sat/Sun at home)',
  corridor: 'ON-401 E → Autoroute 20 E (Toll-Free)',
  distanceOneWayKm: 637,
  distanceRoundTripKm: 1274,
  driveTimeGroup: '~6 to 6.5 hours door-to-door (4 people)',
  driveTimeBaseline: '~5.5 hours (2-person run with two 3-min stops)',
  hwy407Penalty: 'Adds 11–26 km and ~$40–$60+ CAD in tolls each way while saving only 15–25 min unless there is a major 401 closure.',
};

export const DEPARTURE_WINDOWS: DepartureWindow[] = [
  {
    id: 'outbound',
    direction: 'Outbound',
    title: 'Monday Morning Departure',
    dayAndTime: 'Mon, Jan 4 · 6:00 AM – 6:30 AM',
    arrivalWindow: 'Arrives Montréal ~12:30 PM – 1:00 PM',
    tagText: 'Recommended Outbound',
    highlights: [
      'Clears the GTA before peak Monday morning commuter traffic builds on the 401.',
      'Reaches Montréal right during the weekday midday lull (11:00 AM – 2:00 PM).',
      'Full daylight driving across Eastern Ontario and into downtown Montréal.',
    ],
  },
  {
    id: 'return-morning',
    direction: 'Return',
    title: 'Return Option A — Friday Morning',
    dayAndTime: 'Fri, Jan 8 · 10:00 AM – 10:30 AM',
    arrivalWindow: 'Home in Breslau ~4:30 PM – 5:00 PM',
    tagText: 'Daylight Arrival · HOV Eligible',
    highlights: [
      'Misses Montréal morning rush hour (6:30 AM – 9:30 AM).',
      'Hits Toronto around 3:00 PM – 3:30 PM — eligible for 401/403 HOV lanes with 4 people in the car.',
      'Gets you home around 4:30 PM – 5:00 PM, right around winter sunset (~4:45 PM – 5:00 PM).',
    ],
  },
  {
    id: 'return-evening',
    direction: 'Return',
    title: 'Return Option B — Friday Evening',
    dayAndTime: 'Fri, Jan 8 · 6:30 PM – 7:30 PM',
    arrivalWindow: 'Home in Breslau ~1:00 AM – 2:00 AM',
    tagText: 'Empty Night Highways · Full Saturday Rest',
    highlights: [
      'Avoids Montréal Friday afternoon rush (which starts around 2:30 PM).',
      'Cruises through wide-open Toronto highways around midnight.',
      'Gets you home 1:00 AM – 2:00 AM (100% legal under G2 6+ month passenger rule) with all of Saturday to recover.',
    ],
  },
];

export const MONTREAL_TRAFFIC_WINDOWS = [
  { label: 'Weekday Morning Rush', time: '6:30 AM – 9:30 AM', severity: 'Avoid' },
  { label: 'Weekday Midday Lull', time: '11:00 AM – 2:00 PM', severity: 'Ideal' },
  { label: 'Weekday Afternoon Rush', time: '3:30 PM – 6:30 PM (starts ~2:30 PM Fri)', severity: 'Avoid' },
  { label: 'Weekend Mornings', time: 'Before 9:30 AM', severity: 'Very Light' },
];

export const WEATHER_OUTLOOK = {
  trendTitle: '2026–2027 Strong El Niño Winter Pattern',
  trendSummary:
    'Mild December 2026 with virtually no lasting snow so far, matching Environment and Climate Change Canada’s 2026–2027 strong El Niño outlook: milder temperatures, less snowpack, and a higher likelihood of bare or wet pavement and winter rain.',
  hazards: [
    {
      title: 'Wet Pavement Drag & Visibility',
      detail:
        'Wet highways raise fuel burn by 5%–10% (~0.4–0.9 L/100 km) from water displacement drag and throw heavy road-salt spray onto the windshield. Keep a spare jug of washer fluid in the trunk.',
    },
    {
      title: 'Hydroplaning & Black Ice Risk',
      detail:
        'If mild daytime rain dips near 0°C after dark—especially on bridges, overpasses, and the St. Lawrence approaches—watch for sudden black ice.',
    },
    {
      title: 'Québec Winter Tire Law (Compliant)',
      detail:
        'Winter tires bearing the mountain-snowflake symbol are legally mandatory in Québec through March 15. Your Pirelli / Continental winter setup is 100% compliant.',
    },
  ],
};

export const SPEED_SCENARIOS: SpeedScenario[] = [
  {
    id: 'reference',
    label: '100–105 km/h',
    speedKmh: 102,
    speedRangeLabel: '100–105 km/h (Reference)',
    rpmLabel: '~2,100–2,200 RPM',
    efficiencyMin: 8.0,
    efficiencyMax: 8.0,
    efficiencyMid: 8.0,
    totalFuelLabel: '~102 L',
    totalCostLabel: '~$153',
    splitFourLabel: '~$38.25',
    lowFuelWarning: 'Past Cornwall (~18–22 L remaining at Exit 789)',
    ticketRisk: 'Zero ticket risk; slowest highway pace.',
    notes: 'Lowest consumption, slowest pace',
  },
  {
    id: 'recommended',
    label: '120 km/h',
    speedKmh: 120,
    speedRangeLabel: '120 km/h (Recommended)',
    rpmLabel: '~2,500 RPM',
    efficiencyMin: 8.8,
    efficiencyMax: 9.3,
    efficiencyMid: 9.05,
    totalFuelLabel: '~112 – 118.5 L',
    totalCostLabel: '~$168 – $178',
    splitFourLabel: '~$42.00 – $44.50',
    lowFuelWarning: 'Triggers right around Cornwall (~14–17 L left in 65 L tank)',
    ticketRisk: 'Best balance of highway flow, RPM, and G2 demerit safety.',
    notes: 'Best balance of speed, RPM, and ticket safety',
  },
  {
    id: 'fast',
    label: '130 km/h',
    speedKmh: 130,
    speedRangeLabel: '130 km/h',
    rpmLabel: '~2,700 RPM',
    efficiencyMin: 9.5,
    efficiencyMax: 10.2,
    efficiencyMid: 9.85,
    totalFuelLabel: '~121 – 130 L',
    totalCostLabel: '~$182 – $195',
    splitFourLabel: '~$45.50 – $48.75',
    lowFuelWarning: 'Triggers early near Morrisburg / Ingleside (~30–40 km before Cornwall, ~10 L left)',
    ticketRisk: '30 over on 100 km/h 401/A-20 zones = 4-point ticket → automatic 30-day G2 suspension.',
    notes: '+17% aero drag over 120; saves ~20–25 min one way; 30 over on 100 km/h 401/A-20 zones (ticket + demerit risk)',
  },
];

export const PARKING_CHECKLIST: ChecklistItem[] = [
  {
    id: 'parking-visitor-plate',
    category: 'parking',
    label: 'Confirm visitor plate registration or dash pass',
    detail: 'Check with your friend if 3600 Avenue du Parc building management requires license plate logging or a visitor dash pass.',
  },
  {
    id: 'parking-fob-code',
    category: 'parking',
    label: 'Get garage fob or entry code ahead of arrival',
    detail: 'Confirm indoor/underground gate access before pulling onto busy Avenue du Parc (tight turns & one-way side streets).',
  },
  {
    id: 'parking-shovel-scraper',
    category: 'parking',
    label: 'Pack compact shovel & ice scraper (if outdoor spot)',
    detail: 'Private apartment spot saves $25–$35/day and avoids overnight winter street-parking & snow-removal tow bans.',
  },
];

export const PRETRIP_CHECKLIST: ChecklistItem[] = [
  {
    id: 'pretrip-oil-atf',
    category: 'pretrip',
    label: 'Check engine oil & ATF dipsticks',
    detail: 'Verify Accord ATF with engine OFF within 60–90 seconds of reaching normal operating temperature.',
  },
  {
    id: 'pretrip-washer-fluid',
    category: 'pretrip',
    label: 'Top up windshield washer fluid + pack spare jug',
    detail: 'Wet El Niño winter highways kick up heavy 401 road-salt spray across 637 km.',
  },
  {
    id: 'pretrip-tires-headlights',
    category: 'pretrip',
    label: 'Set cold tire pressures (33 F / 34–35 R) & check headlight aim',
    detail: 'If inflating indoors (15–20°C), set 35–36 PSI Front / 37–38 PSI Rear. Confirm loaded rear doesn’t aim low beams too high.',
  },
  {
    id: 'pretrip-lug-torque',
    category: 'pretrip',
    label: 'Verify lug nut torque (~80 ft-lbs on 17" TSX rims)',
    detail: 'Re-check torque after 100 km if the winter wheels were recently mounted.',
  },
  {
    id: 'pretrip-emergency-docs',
    category: 'pretrip',
    label: 'Pack emergency kit & physical documents',
    detail: 'Jumper cables, snow brush/ice scraper, compact shovel, physical G2 license, vehicle ownership, and pink insurance slip.',
  },
];

export const ACCORD_SPECS = {
  vehicle: '2004 Honda Accord i4 (K24) · 5-Speed Automatic',
  tankLiters: 65,
  lowFuelTriggerLiters: '45–51 L used',
  baselineHighwayRating: '~6.4–7.6 L/100 km',
  rearLegroomInches: 36.8,
  trunkCuFt: 14.0,
  maxPayloadLbs: 850,
  estimatedPassengersLbs: '600–650 lbs (four 18-year-olds)',
  estimatedGearLbs: '100–120 lbs (winter bags & gear)',
  estimatedTotalLoadLbs: 735,
  estimatedTotalLoadRange: '~700–770 lbs',
  packingRule: 'Soft duffel bags or backpacks only (no hard-shell suitcases) so 4 bags + winter boots + emergency kit fit cleanly without blocking rear visibility.',
  roofBoxNote: 'Leaving the Thule roof box off saves ~1.0–1.5 L/100 km (~$20–$30 CAD round trip), cuts crosswind buffeting/cabin noise, and avoids underground Montréal garage height limits.',
  winterWheels: '2014 Acura TSX OEM 17" rims (~80 ft-lbs lug torque)',
  frontTires: '225/50R17 Pirelli Winter Ice Zero Asimmetrico (sharper steering & wet/dry braking)',
  rearTires: '225/50R17 Continental WinterContact SI+ (newer/deeper tread on rear prevents hydroplaning/fishtailing)',
  summerSetup: '235/45/17 Michelin Pilot Sport 4 on 2007 Acura TL rims (stored for winter)',
  installedUpgrades: [
    { part: 'Front Strut Bar', spec: 'DC Racing strut tower bar' },
    { part: 'Front Control Arms', spec: 'Moog lower control arms' },
    { part: 'Front Brakes', spec: '2005 Acura TSX front brake swap' },
    { part: 'Rear Sway Bar', spec: '2008 Acura TL Type-S 20mm solid rear sway bar + new TL-S bushings & brackets' },
    { part: 'Rear End Links', spec: 'Moog Problem Solver greaseable end links', partNumber: '#K90342 & #K90343' },
    { part: 'Exhaust', spec: 'Replaced exhaust flex pipe' },
  ] as AccordPartItem[],
  completedMaintenance: [
    { part: 'Transmission Fluid & Filter', spec: 'Three (3) Honda ATF DW-1 drain-and-fills + new inline ATF filter (3rd drain-and-fill ~1 week ago)' },
    { part: 'Engine Oil', spec: 'Fresh oil change completed ~1 week ago' },
    { part: 'Top End Service', spec: 'Valve adjustment and new valve cover gasket' },
  ] as AccordPartItem[],
  springMountsQueue: [
    { part: 'Front Engine Mount', spec: 'Beck/Arnley (Sigma) vacuum-controlled hydraulic mount', partNumber: '#1041887' },
    { part: 'Rear Engine Mount', spec: 'Beck/Arnley passive hydraulic mount', partNumber: '#1042124' },
    { part: 'Right Engine Mount', spec: 'Beck/Arnley side mount', partNumber: '#1041811' },
    { part: 'Trans Mount (Front Lower)', spec: 'Beck/Arnley front lower transmission mount', partNumber: '#1042204' },
    { part: 'Trans Mount (Rear Lower)', spec: 'Beck/Arnley rear lower transmission mount', partNumber: '#1042108' },
    { part: 'Trans Mount (Left Upper)', spec: 'Anchor left upper transmission mount', partNumber: '#9225' },
  ] as AccordPartItem[],
  driveClunkNote:
    'Single clunk shifting into Drive is normal slack from the aged mounts (confirmed harmless given fresh DW-1 fluid). Mitigate by setting the parking brake before shifting into Park on inclines and pausing 0.5 seconds in Neutral when shifting Reverse → Drive.',
};

export const LICENSING_DATA = {
  driverAge: 18,
  timeline: [
    { date: 'Oct 2024', title: 'G1 Obtained + BDE Course', detail: 'Completed 8-month MTO-approved Beginner Driver Education course.' },
    { date: 'Jun 2025', title: 'G2 Road Test Passed', detail: 'Unlocked G2 driving privileges.' },
    { date: 'Dec 2025', title: '6-Month G2 Milestone Reached', detail: 'Midnight–5:00 AM passenger cap expanded from 1 to 3 passengers aged ≤19.' },
    { date: 'Jun 2026', title: 'Full G Eligibility Unlocked', detail: '12 months after G2 — eligible to book Full G road test.' },
    { date: 'Jan 4–8, 2027', title: 'Montréal Road Trip (~19 mo G2)', detail: 'All 4 passengers (age 18) 100% legal at any hour including late-night return.' },
    { date: 'Mar 2027', title: 'Annual Insurance Renewal', detail: 'Insurers generate renewal quotes ~30–45 days early; Full G typically brings a 5%–15% discount.' },
  ],
  rules: [
    {
      title: 'Midnight–5:00 AM Passenger Rule',
      status: 'Compliant',
      detail: 'With ~19 months on your G2 (well past 6 months), you can legally carry up to 3 passengers aged 19 or under between midnight and 5:00 AM. All 4 of you (age 18) are 100% legal at any hour.',
    },
    {
      title: 'Zero-Tolerance Law (ON & QC)',
      status: 'Strict 0.00%',
      detail: 'Mandatory 0.00% BAC and zero cannabis for all drivers aged 21 and under in both Ontario and Québec — applies to both G2 and Full G.',
    },
    {
      title: 'G2 Demerit Suspension Threshold',
      status: '9 Pts / Single 4-Pt Ticket',
      detail: 'G2 drivers face an automatic 30-day license suspension at 9 points OR from a single 4-point conviction (such as 30+ km/h over the limit, e.g., 130 in a 100 zone), vs. 15 points for Full G.',
    },
  ],
  testWindows: [
    {
      window: 'Window 1 · Dec 21 – Dec 31, 2026',
      title: 'Right After Fall Exams',
      detail: 'Check Kitchener and Guelph DriveTest holiday operating hours on DriveTest.ca to knock it out before the Montréal trip.',
    },
    {
      window: 'Window 2 · Late Jan / Early Feb 2027',
      title: 'Pre-Renewal Insurance Cutoff',
      detail: 'Complete the Full G test 30–45 days ahead of your March yearly insurance renewal so the 5%–15% G-license discount applies to your new policy term.',
    },
  ],
};
