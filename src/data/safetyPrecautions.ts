import type { IncidentCategory } from '../types/incident';
import type { DisasterSafetyGuide } from '../types/safety';

export const DISASTER_SAFETY_GUIDES: readonly DisasterSafetyGuide[] = [
  {
    id: 'flood',
    matchedCategories: ['flood'],
    title: 'Flood & Flash Flood Survival',
    subtitle: 'Rising water, submerged roads, and flash-flood evacuation',
    riskLevel: 'EXTREME',
    immediate60Seconds: [
      'Move immediately to higher ground or upper floors — never wait for water to enter.',
      'Turn off main electricity breaker and gas supply ONLY if you can do so without standing in water.',
      'Grab your emergency go-bag, whistle, flashlight, medicines, and waterproof ID pouch.',
    ],
    dos: [
      'Move to the roof only if you have safe access and can signal rescuers from an open edge (never trap yourself in a closed attic).',
      'Boil or chlorinate water before drinking; floodwater carries sewage and pathogens.',
      'Use a sturdy stick to check ground stability before stepping if forced to wade.',
      'Keep phone in a sealed plastic bag and switch to low-power mode; send one SOS with GPS.',
    ],
    donts: [
      'NEVER walk, swim, or drive through moving floodwater — 15 cm of fast water can sweep a person off their feet; 30 cm can float a car.',
      'NEVER touch electrical switches, downed power lines, or submerged appliances.',
      'NEVER enter basements or underground parking garages once water begins rising.',
    ],
    ifTrappedSteps: [
      'Move to the highest level with exterior visibility (balcony, window, or rooftop).',
      'Signal rescuers with bright cloth, flashlight/phone strobe, or 3 sharp whistle blasts.',
      'Stay insulated from cold water using dry mattresses, foam, or empty sealed jerrycans as flotation.',
    ],
    survivalKitChecklist: [
      '3L potable water per person + ORS packets',
      'Waterproof flashlight & whistle',
      'Power bank + sealed dry pouch for phone/IDs',
      'Essential prescription medicines (72h)',
    ],
    helplines: ['112 Emergency', '1070 Disaster Control', '108 Medical'],
  },
  {
    id: 'collapse',
    matchedCategories: ['collapse'],
    title: 'Earthquake & Building Collapse Survival',
    subtitle: 'Structural shaking, falling debris, and aftershock safety',
    riskLevel: 'CRITICAL',
    immediate60Seconds: [
      'DROP to hands and knees immediately before shaking knocks you down.',
      'COVER head and neck under a sturdy table/desk or against an interior load-bearing wall.',
      'HOLD ON until shaking stops completely; expect strong aftershocks.',
    ],
    dos: [
      'If outdoors, move away from buildings, glass facades, streetlights, and overhead power lines into an open area.',
      'If in bed, stay there and protect your head with a pillow unless under heavy hanging fixtures.',
      'Once shaking stops, evacuate via stairs (never elevators) wearing sturdy shoes to avoid broken glass.',
      'Check for gas leaks (smell/hissing); if detected, open windows and evacuate immediately.',
    ],
    donts: [
      'NEVER use elevators during or after an earthquake or structural tremor.',
      'NEVER run outside while glass and masonry are actively falling.',
      'NEVER light matches, lighters, or candles inside damaged buildings due to possible gas leaks.',
    ],
    ifTrappedSteps: [
      'Cover your mouth and nose with cloth/shirt to avoid inhaling toxic concrete dust.',
      'DO NOT shout continuously (wastes oxygen and inhales dust) — tap rhythmically on pipes or walls in sets of 3.',
      'Use a whistle or phone screen light to attract search & rescue canine/acoustic teams.',
    ],
    survivalKitChecklist: [
      'N95/dust mask or wet cotton cloth',
      'Sturdy closed-toe shoes beside bed',
      'Metal whistle & headlamp',
      'First aid pressure bandages',
    ],
    helplines: ['112 Emergency', '101 Fire/USAR', '011-24363260 NDRF'],
  },
  {
    id: 'fire',
    matchedCategories: ['fire'],
    title: 'Fire, Smoke & Explosion Survival',
    subtitle: 'Structural fire, toxic smoke inhalation, and thermal burns',
    riskLevel: 'CRITICAL',
    immediate60Seconds: [
      'Stay low — crawl on hands and knees under smoke where breathable air and visibility remain.',
      'Test closed doors with the BACK of your hand before opening; if hot, do NOT open.',
      'Evacuate immediately via nearest marked stairwell; pull fire alarm / alert neighbors as you exit.',
    ],
    dos: [
      'If clothing catches fire: STOP, DROP to the ground, COVER face with hands, and ROLL repeatedly.',
      'If exit is blocked, seal door gaps with wet towels/clothes and signal from an open window.',
      'Cool minor thermal burns with cool running water for 20 minutes; cover loosely with clean cling film or sterile cloth.',
    ],
    donts: [
      'NEVER use elevators during a fire emergency.',
      'NEVER go back inside a burning structure for valuables or pets.',
      'NEVER apply ice, butter, toothpaste, or oil onto burn wounds.',
    ],
    ifTrappedSteps: [
      'Close all doors between you and the fire; wedge wet cloth along bottom cracks to block smoke.',
      'Stay near a window, open it slightly if smoke is outside, and wave bright cloth or shine a light.',
      'Trigger RescueSync SOS with your floor & room number immediately.',
    ],
    survivalKitChecklist: [
      'Wet cotton cloth / smoke hood',
      'Flashlight to navigate dark smoke',
      'Emergency whistle',
      'Sterile burn dressings',
    ],
    helplines: ['101 Fire Brigade', '112 Emergency', '108 Burn Ambulance'],
  },
  {
    id: 'trapped',
    matchedCategories: ['trapped'],
    title: 'Trapped Persons & Confined Space Survival',
    subtitle: 'Air conservation, rescue signalling, and crush-syndrome precautions',
    riskLevel: 'CRITICAL',
    immediate60Seconds: [
      'Stop struggling blindly — assess breathing space and stabilize any loose debris near your head.',
      'Cover mouth and nose with cloth to filter dust and conserve breathable air.',
      'Send one SOS with exact floor/landmark details, then switch phone to airplane/low-power mode between checks.',
    ],
    dos: [
      'Tap on metal pipes, concrete slabs, or walls 3 times every few minutes so acoustic detectors locate you.',
      'Keep calm and breathe slowly to reduce oxygen consumption.',
      'If a limb is pinned for >15 minutes, alert rescuers BEFORE heavy weight is lifted so paramedics manage crush toxins.',
    ],
    donts: [
      'NEVER pull out structural beams or debris supporting weight above you.',
      'NEVER use open flames (matches/lighters) which consume oxygen and risk gas ignition.',
      'NEVER drain phone battery with continuous flash or video calls.',
    ],
    ifTrappedSteps: [
      'Ration any water in tiny sips to moisten mouth and stay conscious.',
      'Protect core body heat by insulating yourself from cold concrete using bags or extra clothing.',
      'Listen for rescue voices or K9 barks before shouting; tap loudly when teams pause.',
    ],
    survivalKitChecklist: [
      'Whistle on lanyard',
      'Dust cloth / mask',
      'Charged power bank',
      'Small water bottle',
    ],
    helplines: ['112 Emergency', '101 Rescue', '011-24363260 NDRF'],
  },
  {
    id: 'medical',
    matchedCategories: ['medical'],
    title: 'Severe Trauma & Medical Emergency',
    subtitle: 'Bleeding control, shock prevention, and casualty stabilization',
    riskLevel: 'HIGH',
    immediate60Seconds: [
      'Ensure scene safety first (traffic, live wires, falling debris) before approaching the casualty.',
      'Check responsiveness & breathing; call 108/112 and trigger Medical SOS with GPS.',
      'Apply firm, continuous direct pressure on heavy bleeding using clean cloth or gauze.',
    ],
    dos: [
      'For life-threatening limb hemorrhage not controlled by pressure, apply a tourniquet 5–7 cm above wound (note exact time).',
      'Place unconscious breathing casualties in the recovery (side-lying) position to keep airway clear.',
      'Keep injured person warm with a blanket/jacket to prevent hypovolemic shock.',
      'Keep head and neck completely still if spinal injury or fall from height is suspected.',
    ],
    donts: [
      'NEVER remove an impaled object — stabilize it in place with bulky dressings.',
      'NEVER give food or water to someone unconscious, vomiting, or with suspected internal/abdominal trauma.',
      'NEVER move a suspected neck/spine injury casualty unless immediate danger (fire/collapse) requires dragging along body axis.',
    ],
    ifTrappedSteps: [
      'Self-apply direct pressure to bleeding wounds using belt, scarf, or torn shirt.',
      'Elevate injured limbs if no fracture is suspected and keep warm.',
    ],
    survivalKitChecklist: [
      'Compression bandages & sterile gauze',
      'Tourniquet / triangular bandage',
      'Antiseptic wipes & medical gloves',
      'ORS packets & personal inhaler/EpiPen',
    ],
    helplines: ['108 Ambulance', '112 Emergency', '102 Medical'],
  },
  {
    id: 'cyclone',
    matchedCategories: ['other'],
    title: 'Cyclone & Severe Windstorm Survival',
    subtitle: 'Storm surge, flying debris, and eye-of-the-storm precautions',
    riskLevel: 'HIGH',
    immediate60Seconds: [
      'Move into an interior windowless room, hallway, or reinforced storm shelter before peak winds arrive.',
      'Stay away from all glass windows, skylights, and coastal low-lying storm surge zones.',
      'Keep battery/HAM radio tuned to official weather bulletins (145.500 MHz / 7.050 MHz).',
    ],
    dos: [
      'Secure loose outdoor objects (tin sheets, gas cylinders, planters) well before wind speeds climb.',
      'Fill clean containers with drinking water in advance in case municipal supply fails.',
      'Stay indoors during the calm "eye" of the storm — violent winds will reverse and strike suddenly.',
    ],
    donts: [
      'NEVER shelter under trees, corrugated metal sheds, or temporary hoardings.',
      'NEVER drive or walk outside during peak gusts or near coastal seawalls.',
      'NEVER touch fallen poles or sagging cables after the storm passes.',
    ],
    ifTrappedSteps: [
      'Shelter under heavy furniture or stairs away from exterior walls and windows.',
      'Protect head with mattress or cushions against roof failure.',
    ],
    survivalKitChecklist: [
      'Battery/hand-crank or HAM radio',
      '72h drinking water & dry rations',
      'Emergency lantern & power bank',
      'Waterproof tarpaulin & rope',
    ],
    helplines: ['1070 / 1077 Control Room', '112 Emergency', '1078 NDRF'],
  },
  {
    id: 'landslide',
    matchedCategories: ['other'],
    title: 'Landslide & Mudslide Survival',
    subtitle: 'Slope failure, debris flows, and hill-road evacuation',
    riskLevel: 'EXTREME',
    immediate60Seconds: [
      'Evacuate IMMEDIATELY if you hear rumbling trees/boulders, cracking floors, or sudden muddy spring water.',
      'Move perpendicular (sideways) out of the slide path — NEVER try to outrun debris downhill.',
      'Alert neighbors quickly while moving to solid, stable high ground.',
    ],
    dos: [
      'Watch for tilting trees, widening cracks in roads/walls, and doors suddenly sticking after heavy rain.',
      'Stay alert for secondary slides and dammed-river flash floods hours after initial movement.',
      'Report blocked highways via RescueSync with GPS so rescue convoys reroute.',
    ],
    donts: [
      'NEVER stay inside buildings at the base of steep saturated slopes during prolonged rain.',
      'NEVER cross flowing mud or boulder-laden streams.',
      'NEVER return to a slide zone until geotechnical/control room clearance is issued.',
    ],
    ifTrappedSteps: [
      'Curl into a tight ball and protect your head if escape from debris flow is impossible.',
      'Clear mouth/airway immediately once debris settles and signal with whistle or phone.',
    ],
    survivalKitChecklist: [
      'Whistle & headlamp',
      'Rain gear & sturdy boots',
      'First aid kit & drinking water',
      'Offline emergency map & HAM presets',
    ],
    helplines: ['112 Emergency', '1070 Disaster Control', '1073 Highway Helpline'],
  },
  {
    id: 'utility',
    matchedCategories: ['utility'],
    title: 'Power Line, Gas Leak & Hazmat Safety',
    subtitle: 'Electrocution zones, LPG/natural gas leaks, and chemical hazards',
    riskLevel: 'HIGH',
    immediate60Seconds: [
      'Stay at least 10 meters (35 feet) away from any downed power line — assume EVERY line is energized.',
      'If you smell gas (rotten egg odor) or hear hissing, evacuate immediately leaving doors/windows open.',
      'DO NOT flip light switches, unplug appliances, or press doorbells near a gas leak — a tiny spark causes ignition.',
    ],
    dos: [
      'If a power line falls on your vehicle, STAY INSIDE and call emergency services; if forced to exit due to fire, jump clear with both feet together and shuffle/bunny-hop away.',
      'Move upwind and uphill away from chemical/smoke plumes.',
      'Flush skin or eyes with clean running water for 15+ minutes if exposed to chemical splashes.',
    ],
    donts: [
      'NEVER touch a person or wet object in contact with a live electrical wire.',
      'NEVER use phones, lighters, or vehicles inside a strong gas leak cloud.',
      'NEVER drive over downed cables or through flooded streets near fallen transformers.',
    ],
    ifTrappedSteps: [
      'Stay inside an undamaged vehicle/room away from energized metal surfaces until utility shuts off power.',
      'Seal vents with wet cloth if toxic chemical smoke drifts outside.',
    ],
    survivalKitChecklist: [
      'Insulated rubber-soled footwear',
      'Respirator / N95 mask',
      'LED flashlight (spark-free)',
      'Emergency contact list',
    ],
    helplines: ['112 Emergency', '1906 Gas Emergency', '1912 Electricity Fault'],
  },
  {
    id: 'supply',
    matchedCategories: ['supply'],
    title: 'Water Contamination, Shelter & Heatwave Safety',
    subtitle: 'Safe hydration, food hygiene, and prolonged shelter survival',
    riskLevel: 'HIGH',
    immediate60Seconds: [
      'Stop using tap/well water suspected of flood or sewage contamination until boiled or disinfected.',
      'Move vulnerable elders, infants, and pregnant persons to shade/cool shelters and begin ORS hydration.',
      'Report shelter shortages (water, infant formula, insulin, power) via RescueSync Supply Need.',
    ],
    dos: [
      'Boil rolling water for at least 1 full minute (3 minutes at high altitude) or use chlorine tablets per dosage.',
      'Store dry food sealed off the floor; discard perishable food left unrefrigerated >4 hours.',
      'Monitor for heatstroke (confusion, hot dry skin, >40°C) — cool rapidly with wet cloths & shade.',
    ],
    donts: [
      'NEVER drink untreated floodwater, stagnant pond water, or water with fuel/chemical sheen.',
      'NEVER run portable fuel generators indoors, in garages, or near open windows (fatal carbon monoxide).',
      'NEVER ration water to the point of dehydration — drink when thirsty and conserve exertion instead.',
    ],
    ifTrappedSteps: [
      'Collect rainwater in clean containers or use water from untouched clean household hot-water tank/pipes if safe.',
      'Keep children and elders rested in shaded ventilation.',
    ],
    survivalKitChecklist: [
      'Water purification tablets / filter',
      'ORS oral rehydration salts',
      'Battery-free thermometer & basic meds',
      'High-calorie non-perishable bars/biscuits',
    ],
    helplines: ['1070 Relief Control', '108 Medical', '112 Emergency'],
  },
] as const;

export function getGuidesForActiveCategories(
  categories: ReadonlyArray<IncidentCategory>,
): DisasterSafetyGuide[] {
  const activeSet = new Set(categories);
  return DISASTER_SAFETY_GUIDES.filter((g) =>
    g.matchedCategories.some((c) => activeSet.has(c)),
  );
}

export function searchSafetyGuides(query: string): DisasterSafetyGuide[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...DISASTER_SAFETY_GUIDES];
  return DISASTER_SAFETY_GUIDES.filter(
    (g) =>
      g.title.toLowerCase().includes(q) ||
      g.subtitle.toLowerCase().includes(q) ||
      g.dos.some((d) => d.toLowerCase().includes(q)) ||
      g.donts.some((d) => d.toLowerCase().includes(q)) ||
      g.immediate60Seconds.some((d) => d.toLowerCase().includes(q)),
  );
}
