import fs from 'node:fs';
import path from 'node:path';

const CACHE_DIR = path.resolve('.data-cache');
const OUT_DIR = path.resolve('public/data');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Helper: parse "HH:MM:SS" or "HH:MM" to minutes since midnight
function parseTimeToMin(value) {
  if (!value || value === 'None' || value === 'null') return null;
  const parts = String(value).trim().split(':').map(Number);
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return null;
  return parts[0] * 60 + parts[1];
}

function roundCoord(n, decimals = 3) {
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

function isInIndia(lon, lat) {
  return lon >= 66.5 && lon <= 98.5 && lat >= 6.0 && lat <= 37.8;
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Simplify polyline while preserving endpoints & rough geometry
function simplifyCoords(coords, maxPoints = 44) {
  const clean = [];
  for (const pt of coords) {
    if (!Array.isArray(pt) || pt.length < 2) continue;
    const lon = pt[0];
    const lat = pt[1];
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
    if (!isInIndia(lon, lat)) continue;
    const r = [roundCoord(lon, 3), roundCoord(lat, 3)];
    const prev = clean[clean.length - 1];
    if (!prev || prev[0] !== r[0] || prev[1] !== r[1]) {
      clean.push(r);
    }
  }
  if (clean.length <= maxPoints) return clean;
  const out = [clean[0]];
  const step = (clean.length - 1) / (maxPoints - 1);
  for (let i = 1; i < maxPoints - 1; i++) {
    out.push(clean[Math.round(i * step)]);
  }
  out.push(clean[clean.length - 1]);
  return out;
}

function classifyTrain(name, rawType, number) {
  const n = (name || '').toUpperCase();
  const t = (rawType || '').toUpperCase();
  if (n.includes('VANDE BHARAT')) return 'vande_bharat';
  if (n.includes('RAJDHANI') || t === 'RAJ') return 'rajdhani';
  if (n.includes('SHATABDI') || n.includes('GATIMAAN') || n.includes('TEJAS') || t === 'SHAT') return 'shatabdi';
  if (
    n.includes('LOCAL') ||
    n.includes('EMU') ||
    n.includes('MMTS') ||
    n.includes('MEMU') ||
    n.includes('DEMU') ||
    n.includes('SUBURBAN') ||
    t === 'SUB'
  ) {
    return 'suburban';
  }
  if (n.includes('PARCEL') || n.includes('GOODS') || n.includes('FREIGHT')) return 'parcel';
  if (n.includes('SPECIAL') || n.includes('SPL') || String(number || '').startsWith('0')) return 'special';
  if (n.includes('PASSENGER') || n.includes('PASS') || t === 'PASS') return 'passenger';
  return 'express';
}

function computeDistanceKm(coords) {
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    total += haversineKm(coords[i - 1][1], coords[i - 1][0], coords[i][1], coords[i][0]);
  }
  return Math.round(total);
}

// Hindi names & railway stories for flagship stations
const STATION_ENRICHMENT = {
  NDLS: { hi: 'नई दिल्ली', story: 'Opened in 1956, New Delhi handles over 300 daily trains and serves as the northern rail nerve center with 16 platforms and the iconic Ajmeri Gate & Paharganj façades.' },
  CSMT: { hi: 'छत्रपति शिवाजी महाराज टर्मिनस', story: 'A UNESCO World Heritage Victorian Gothic landmark completed in 1888, blending Italianate domes with Indian stone carvings at the heart of Mumbai’s rail network.' },
  BCT: { hi: 'मुंबई सेंट्रल', story: 'Built in 1930 in just 21 months, Mumbai Central is the southern terminus for iconic overnight Rajdhani and Duronto expresses heading north to Delhi.' },
  MMCT: { hi: 'मुंबई सेंट्रल', story: 'Built in 1930 in just 21 months, Mumbai Central is the terminus for iconic Rajdhani, Shatabdi, and Vande Bharat services on the Western Railway trunk line.' },
  HWH: { hi: 'हावड़ा जंक्शन', story: 'India’s oldest and largest railway complex (opened 1854), boasting 23 platforms beside the Hooghly River and connecting Eastern and South Eastern trunk corridors.' },
  SBC: { hi: 'क्रांतिवीर संगोल्ली रायण्ण बेंगलुरु', story: 'Gateway to India’s tech capital, KSR Bengaluru links the Deccan plateau to Mumbai, Delhi, Chennai, and Mysuru with dense high-speed Shatabdi and Vande Bharat departures.' },
  MAS: { hi: 'पुरैच्चि थलैवर डॉ. एम.जी. रामचंद्रन सेंट्रल', story: 'Founded in 1873 in vivid Indo-Saracenic red brick, Chennai Central anchors the southern broad-gauge grid running north to Kolkata and Delhi and west to Bengaluru.' },
  SC: { hi: 'सिकंदराबाद जंक्शन', story: 'Headquarters of South Central Railway, Secunderabad serves the twin cities of Hyderabad with direct Vande Bharat and Rajdhani links across four directions.' },
  PUNE: { hi: 'पुणे जंक्शन', story: 'Perched at the foot of the dramatic Bhor Ghat climb through the Sahyadris, Pune links Mumbai via the legendary Deccan Queen and Intercity expresses.' },
  BVI: { hi: 'बोरीवली', story: 'One of Mumbai’s busiest suburban and outstation gateways, Borivali bridges dense Western Line EMU traffic with long-distance trains bound for Gujarat and Delhi.' },
  TBM: { hi: 'तांबरम', story: 'A pivotal southern rail hub of Chennai, Tambaram handles heavy suburban EMU frequency alongside major express trains heading deep into Tamil Nadu and Kerala.' },
  MAO: { hi: 'मडगांव जंक्शन', story: 'The operational heart of the scenic Konkan Railway, where trains thread through 91 tunnels and 2,000+ bridges between Maharashtra and Karnataka.' },
  JP: { hi: 'जयपुर जंक्शन', story: 'The Pink City’s premier railway station connecting Rajasthan’s desert heritage circuits with superfast Delhi, Mumbai, and Udaipur corridors.' },
  ADI: { hi: 'अहमदाबाद जंक्शन', story: 'Known for its historic Kalupur shaking minarets nearby, Ahmedabad anchors Western India’s busiest freight and Vande Bharat express spine.' },
  LKO: { hi: 'लखनऊ चारबाग', story: 'Celebrated for its palace-like Indo-Saracenic turrets and red-white domes, Lucknow Charbagh is one of the grandest railway architectures in India.' },
  PNBE: { hi: 'पटना जंक्शन', story: 'Tracing origins to 1862, Patna Junction sits on the fertile Gangetic trunk line linking Howrah with New Delhi across heavy passenger flows.' },
  CNB: { hi: 'कानपुर सेंट्रल', story: 'A critical interlocking junction on the Delhi–Howrah trunk route, famous for hosting massive throughput of Rajdhani, Shatabdi, and Mail expresses.' },
  BPL: { hi: 'भोपाल जंक्शन', story: 'Centered near India’s geographic midpoint, Bhopal connects every major north–south and east–west express corridor in Madhya Pradesh.' },
  NGP: { hi: 'नागपुर जंक्शन', story: 'Located at the Diamond Crossing — India’s true north–south & east–west railway crossroads right at the Zero Mile city.' },
  NZM: { hi: 'हज़रत निज़ामुद्दीन', story: 'Delhi’s sleek southern terminal originating the Gatimaan Express, Bengaluru Rajdhani, and major trains bound for Mumbai and Goa.' },
  MYS: { hi: 'मैसूरु जंक्शन', story: 'Serving the royal city of palaces, Mysuru is the lush terminus of South India’s Vande Bharat and Shatabdi services from Chennai and Bengaluru.' },
  ERS: { hi: 'एर्नाकुलम जंक्शन', story: 'Kochi’s busy rail gateway framed by coconut groves and backwaters, routing expresses south to Thiruvananthapuram and north via the Konkan coast.' },
  RMM: { hi: 'रामेश्वरम', story: 'Reached across the iconic Pamban sea bridge spanning the Palk Strait — one of the world’s most dramatic ocean railway crossings.' },
  SVD: { hi: 'श्री माता वैष्णो देवी कटरा', story: 'Foothill Himalayan terminal connecting pilgrims toward the spectacular Chenab arch bridge and the Kashmir rail valley.' },
  SVDK: { hi: 'श्री माता वैष्णो देवी कटरा', story: 'Foothill Himalayan terminal connecting pilgrims toward the spectacular Chenab arch bridge and the Kashmir rail valley.' },
  GHY: { hi: 'गुवाहाटी', story: 'The principal rail gateway to Northeast India, linking the Brahmaputra valley to Kolkata, New Delhi, and the far eastern frontiers.' },
  BBS: { hi: 'भुवनेश्वर', story: 'Gateway to Odisha’s coastal temple circuit on the bustling Howrah–Chennai East Coast Main Line.' },
  VSKP: { hi: 'विशाखापत्तनम', story: 'Flanked by the Eastern Ghats and Bay of Bengal, Visakhapatnam handles India’s premier Vande Bharat corridor toward Secunderabad.' },
  KOAA: { hi: 'कोलकाता टर्मिनल', story: 'Chitpur’s modern terminal complementing Howrah and Sealdah with major northern and northeastern expresses.' },
  SDAH: { hi: 'सियालदह', story: 'One of the world’s busiest commuter rail terminals, serving millions of daily suburban passengers alongside premier Rajdhani departures.' },
};

// Curated flagship Vande Bharat routes (synthesized cleanly from real station coordinates)
const FLAGSHIP_VANDE_BHARAT = [
  { number: '22436', name: 'New Delhi – Varanasi Vande Bharat Express', from: 'NDLS', to: 'BSB', dep: '06:00', durMin: 480, maxSpeed: 130, zone: 'NR', via: ['CNB', 'PRYJ'] },
  { number: '22435', name: 'Varanasi – New Delhi Vande Bharat Express', from: 'BSB', to: 'NDLS', dep: '15:00', durMin: 480, maxSpeed: 130, zone: 'NR', via: ['PRYJ', 'CNB'] },
  { number: '20901', name: 'Mumbai Central – Gandhinagar Vande Bharat', from: 'BCT', to: 'ADI', dep: '06:00', durMin: 325, maxSpeed: 130, zone: 'WR', via: ['BVI', 'ST', 'BRC'] },
  { number: '20902', name: 'Gandhinagar – Mumbai Central Vande Bharat', from: 'ADI', to: 'BCT', dep: '14:40', durMin: 330, maxSpeed: 130, zone: 'WR', via: ['BRC', 'ST', 'BVI'] },
  { number: '20607', name: 'MGR Chennai Central – Mysuru Vande Bharat', from: 'MAS', to: 'MYS', dep: '05:50', durMin: 390, maxSpeed: 130, zone: 'SR', via: ['KPD', 'SBC'] },
  { number: '20608', name: 'Mysuru – MGR Chennai Central Vande Bharat', from: 'MYS', to: 'MAS', dep: '13:05', durMin: 390, maxSpeed: 130, zone: 'SR', via: ['SBC', 'KPD'] },
  { number: '20833', name: 'Visakhapatnam – Secunderabad Vande Bharat', from: 'VSKP', to: 'SC', dep: '05:45', durMin: 510, maxSpeed: 130, zone: 'ECoR', via: ['RJY', 'BZA', 'WL'] },
  { number: '20834', name: 'Secunderabad – Visakhapatnam Vande Bharat', from: 'SC', to: 'VSKP', dep: '15:00', durMin: 510, maxSpeed: 130, zone: 'SCR', via: ['WL', 'BZA', 'RJY'] },
  { number: '22229', name: 'Mumbai CSMT – Madgaon Vande Bharat Express', from: 'CSMT', to: 'MAO', dep: '05:25', durMin: 465, maxSpeed: 120, zone: 'CR', via: ['TNA', 'PNVL', 'RN', 'KRMI'] },
  { number: '22230', name: 'Madgaon – Mumbai CSMT Vande Bharat Express', from: 'MAO', to: 'CSMT', dep: '14:40', durMin: 465, maxSpeed: 120, zone: 'KR', via: ['KRMI', 'RN', 'PNVL', 'TNA'] },
  { number: '22225', name: 'Mumbai CSMT – Solapur Vande Bharat Express', from: 'CSMT', to: 'SUR', dep: '16:05', durMin: 395, maxSpeed: 130, zone: 'CR', via: ['DR', 'PUNE', 'KWV'] },
  { number: '22226', name: 'Solapur – Mumbai CSMT Vande Bharat Express', from: 'SUR', to: 'CSMT', dep: '06:05', durMin: 395, maxSpeed: 130, zone: 'CR', via: ['KWV', 'PUNE', 'DR'] },
  { number: '20171', name: 'Rani Kamalapati – Hazrat Nizamuddin Vande Bharat', from: 'BPL', to: 'NZM', dep: '05:40', durMin: 450, maxSpeed: 160, zone: 'WCR', via: ['VGLJ', 'GWL', 'AGC'] },
  { number: '20172', name: 'Hazrat Nizamuddin – Rani Kamalapati Vande Bharat', from: 'NZM', to: 'BPL', dep: '14:40', durMin: 450, maxSpeed: 160, zone: 'NR', via: ['AGC', 'GWL', 'VGLJ'] },
  { number: '22301', name: 'Howrah – New Jalpaiguri Vande Bharat Express', from: 'HWH', to: 'NJP', dep: '05:55', durMin: 450, maxSpeed: 130, zone: 'ER', via: ['BHP', 'MLDT', 'BOE'] },
  { number: '22302', name: 'New Jalpaiguri – Howrah Vande Bharat Express', from: 'NJP', to: 'HWH', dep: '15:05', durMin: 450, maxSpeed: 130, zone: 'ER', via: ['BOE', 'MLDT', 'BHP'] },
  { number: '20977', name: 'Ajmer – Delhi Cantt Vande Bharat Express', from: 'AII', to: 'NDLS', dep: '06:20', durMin: 325, maxSpeed: 130, zone: 'NWR', via: ['JP', 'AWR', 'GGN'] },
  { number: '20634', name: 'Thiruvananthapuram – Kasaragod Vande Bharat', from: 'TVC', to: 'KGQ', dep: '05:20', durMin: 485, maxSpeed: 110, zone: 'SR', via: ['QLN', 'KTYM', 'ERS', 'TCR', 'CLT', 'CAN'] },
  { number: '20633', name: 'Kasaragod – Thiruvananthapuram Vande Bharat', from: 'KGQ', to: 'TVC', dep: '14:30', durMin: 485, maxSpeed: 110, zone: 'SR', via: ['CAN', 'CLT', 'TCR', 'ERS', 'KTYM', 'QLN'] },
  { number: '22440', name: 'Katra – New Delhi Vande Bharat Express', from: 'SVDK', to: 'NDLS', dep: '15:00', durMin: 480, maxSpeed: 130, zone: 'NR', via: ['JAT', 'LDH', 'UMB'] },
  { number: '22439', name: 'New Delhi – Katra Vande Bharat Express', from: 'NDLS', to: 'SVDK', dep: '06:00', durMin: 480, maxSpeed: 130, zone: 'NR', via: ['UMB', 'LDH', 'JAT'] },
  { number: '20825', name: 'Bilaspur – Nagpur Vande Bharat Express', from: 'BSP', to: 'NGP', dep: '06:45', durMin: 330, maxSpeed: 130, zone: 'SECR', via: ['R', 'DURG', 'G'] },
  { number: '22227', name: 'New Jalpaiguri – Guwahati Vande Bharat Express', from: 'NJP', to: 'GHY', dep: '06:10', durMin: 330, maxSpeed: 110, zone: 'NFR', via: ['NBQ', 'KYQ'] },
  { number: '20646', name: 'Mangaluru Central – Madgaon Vande Bharat', from: 'MAQ', to: 'MAO', dep: '08:30', durMin: 275, maxSpeed: 110, zone: 'SR', via: ['UD', 'KAWR'] },
  { number: '20645', name: 'Madgaon – Mangaluru Central Vande Bharat', from: 'MAO', to: 'MAQ', dep: '18:10', durMin: 275, maxSpeed: 110, zone: 'KR', via: ['KAWR', 'UD'] },
  { number: '22545', name: 'Lucknow – Dehradun Vande Bharat Express', from: 'LKO', to: 'DDN', dep: '05:15', durMin: 500, maxSpeed: 130, zone: 'NR', via: ['BE', 'MB', 'HW'] },
  { number: '22416', name: 'New Delhi – Varanasi Night-Pair VB Express', from: 'NDLS', to: 'BSB', dep: '15:00', durMin: 485, maxSpeed: 130, zone: 'NR', via: ['CNB', 'PRYJ'] },
  { number: '20872', name: 'Rourkela – Howrah Vande Bharat Express', from: 'ROU', to: 'HWH', dep: '13:40', durMin: 345, maxSpeed: 130, zone: 'SER', via: ['TATA', 'KGP'] },
  { number: '20661', name: 'KSR Bengaluru – Dharwad Vande Bharat Express', from: 'SBC', to: 'UBL', dep: '05:45', durMin: 375, maxSpeed: 130, zone: 'SWR', via: ['DVG'] },
  { number: '20662', name: 'Dharwad – KSR Bengaluru Vande Bharat Express', from: 'UBL', to: 'SBC', dep: '13:15', durMin: 375, maxSpeed: 130, zone: 'SWR', via: ['DVG'] },
  { number: '20979', name: 'Udaipur City – Jaipur Vande Bharat Express', from: 'UDZ', to: 'JP', dep: '07:55', durMin: 375, maxSpeed: 130, zone: 'NWR', via: ['COR', 'AII'] },
  { number: '20671', name: 'Madurai – Bengaluru Cantt Vande Bharat Express', from: 'MDU', to: 'SBC', dep: '05:15', durMin: 455, maxSpeed: 130, zone: 'SR', via: ['TPJ', 'SA'] },
  { number: '22347', name: 'Howrah – Patna Vande Bharat Express', from: 'HWH', to: 'PNBE', dep: '15:50', durMin: 395, maxSpeed: 130, zone: 'ER', via: ['ASN', 'JSME'] },
  { number: '20887', name: 'Ranchi – Varanasi Vande Bharat Express', from: 'RNC', to: 'BSB', dep: '05:10', durMin: 470, maxSpeed: 110, zone: 'SER', via: ['GAYA', 'DDU'] },
  { number: '20701', name: 'Secunderabad – Tirupati Vande Bharat Express', from: 'SC', to: 'TPTY', dep: '06:10', durMin: 500, maxSpeed: 130, zone: 'SCR', via: ['NLG', 'GNT', 'OGL', 'NLR'] },
  { number: '20702', name: 'Tirupati – Secunderabad Vande Bharat Express', from: 'TPTY', to: 'SC', dep: '15:15', durMin: 500, maxSpeed: 130, zone: 'SCR', via: ['NLR', 'OGL', 'GNT', 'NLG'] },
  { number: '20896', name: 'Bhubaneswar – Visakhapatnam Vande Bharat', from: 'BBS', to: 'VSKP', dep: '15:30', durMin: 345, maxSpeed: 130, zone: 'ECoR', via: ['BAM', 'VZM'] },
  { number: '20911', name: 'Indore – Nagpur Vande Bharat Express', from: 'INDB', to: 'NGP', dep: '06:10', durMin: 500, maxSpeed: 130, zone: 'WR', via: ['UJN', 'BPL', 'ET'] },
  { number: '22477', name: 'New Delhi – Shri Mata Vaishno Devi VB (II)', from: 'NDLS', to: 'SVDK', dep: '08:00', durMin: 495, maxSpeed: 130, zone: 'NR', via: ['UMB', 'LDH', 'JAT'] },
  { number: '22234', name: 'Patna – New Jalpaiguri Vande Bharat Express', from: 'PNBE', to: 'NJP', dep: '06:00', durMin: 420, maxSpeed: 130, zone: 'ECR', via: ['KIR', 'KNE'] },
];

// Build curved interpolated track polyline between ordered station coordinates
function buildRouteCoords(points) {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    out.push([roundCoord(points[i][0], 3), roundCoord(points[i][1], 3)]);
    if (i < points.length - 1) {
      const [lon1, lat1] = points[i];
      const [lon2, lat2] = points[i + 1];
      const segs = 3;
      const dx = lon2 - lon1;
      const dy = lat2 - lat1;
      const curve = Math.min(0.08, Math.hypot(dx, dy) * 0.03);
      for (let s = 1; s < segs; s++) {
        const t = s / segs;
        const arch = Math.sin(t * Math.PI) * curve;
        out.push([
          roundCoord(lon1 + dx * t - (dy / (Math.hypot(dx, dy) || 1)) * arch, 3),
          roundCoord(lat1 + dy * t + (dx / (Math.hypot(dx, dy) || 1)) * arch, 3),
        ]);
      }
    }
  }
  return out;
}

async function main() {
  console.log('Loading DataMeet CC0 datasets...');
  const rawStations = JSON.parse(fs.readFileSync(path.join(CACHE_DIR, 'stations.json'), 'utf8'));
  const rawTrains = JSON.parse(fs.readFileSync(path.join(CACHE_DIR, 'trains.json'), 'utf8'));

  let rawSchedules = null;
  const schedPath = path.join(CACHE_DIR, 'schedules.json');
  if (fs.existsSync(schedPath) && fs.statSync(schedPath).size > 1_000_000) {
    try {
      rawSchedules = JSON.parse(fs.readFileSync(schedPath, 'utf8'));
      console.log(`Loaded schedules.json: ${rawSchedules.length} stop records`);
    } catch (e) {
      console.warn('schedules.json parse failed, continuing with synthetic stops:', e.message);
    }
  }

  // Build station lookup map
  const stationMap = new Map();
  for (const f of rawStations.features || []) {
    const p = f.properties || {};
    const c = f.geometry?.coordinates;
    if (!p.code || !Array.isArray(c) || c.length < 2) continue;
    const [lon, lat] = c;
    if (!Number.isFinite(lon) || !Number.isFinite(lat) || !isInIndia(lon, lat)) continue;
    stationMap.set(p.code.trim().toUpperCase(), {
      code: p.code.trim().toUpperCase(),
      name: (p.name || p.code).trim(),
      state: (p.state || '').trim(),
      zone: (p.zone || '').trim(),
      lon: roundCoord(lon, 4),
      lat: roundCoord(lat, 4),
      services: 0,
    });
  }
  console.log(`Indexed ${stationMap.size} valid Indian stations`);

  // Index schedules by train number (if available)
  const schedulesByTrain = new Map();
  if (Array.isArray(rawSchedules)) {
    for (const row of rawSchedules) {
      const num = String(row.train_number || '').trim();
      const code = String(row.station_code || '').trim().toUpperCase();
      if (!num || !code) continue;
      const st = stationMap.get(code);
      if (st) st.services++;
      let arr = schedulesByTrain.get(num);
      if (!arr) {
        arr = [];
        schedulesByTrain.set(num, arr);
      }
      arr.push(row);
    }
  }

  // Score and bucket real trains so we get a diverse, realistic fleet across India
  const buckets = {
    vande_bharat: [],
    rajdhani: [],
    shatabdi: [],
    express: [],
    passenger: [],
    suburban: [],
    special: [],
    parcel: [],
  };

  const seenNumbers = new Set();
  for (const f of rawTrains.features || []) {
    const p = f.properties || {};
    const num = String(p.number || '').trim();
    if (!num || seenNumbers.has(num)) continue;
    const rawCoords = f.geometry?.coordinates;
    if (!Array.isArray(rawCoords) || rawCoords.length < 2) continue;
    const coords = simplifyCoords(rawCoords, 42);
    if (coords.length < 2) continue;

    const depMin = parseTimeToMin(p.departure);
    if (depMin === null) continue;

    let durMin = (Number(p.duration_h) || 0) * 60 + (Number(p.duration_m) || 0);
    const distKm = Number(p.distance) || computeDistanceKm(coords);
    if (durMin < 20) {
      durMin = Math.max(25, Math.round((distKm / 48) * 60));
    }
    if (distKm < 8) continue;

    const cat = classifyTrain(p.name, p.type, num);
    const fromCode = String(p.from_station_code || '').trim().toUpperCase();
    const toCode = String(p.to_station_code || '').trim().toUpperCase();

    const fromSt = stationMap.get(fromCode);
    const toSt = stationMap.get(toCode);
    if (fromSt && !rawSchedules) fromSt.services += 2;
    if (toSt && !rawSchedules) toSt.services += 2;

    const avgSpeed = Math.round(Math.min(130, Math.max(22, (distKm / durMin) * 60)));
    const score =
      (cat === 'rajdhani' || cat === 'shatabdi' ? 500 : 0) +
      Math.min(300, distKm * 0.25) +
      (STATION_ENRICHMENT[fromCode] ? 60 : 0) +
      (STATION_ENRICHMENT[toCode] ? 60 : 0) +
      (coords.length * 2) +
      (rawSchedules && schedulesByTrain.has(num) ? 80 : 0);

    buckets[cat].push({
      score,
      train: {
        number: num,
        name: String(p.name || `Train ${num}`).trim(),
        category: cat,
        zone: String(p.zone || fromSt?.zone || 'IR').trim(),
        fromCode,
        fromName: String(p.from_station_name || fromSt?.name || fromCode).trim(),
        toCode,
        toName: String(p.to_station_name || toSt?.name || toCode).trim(),
        depMin,
        durMin,
        distanceKm: Math.round(distKm),
        avgSpeed,
        maxSpeed:
          cat === 'rajdhani' ? 130 :
          cat === 'shatabdi' ? 140 :
          cat === 'express' ? Math.min(130, Math.max(95, avgSpeed + 35)) :
          cat === 'suburban' ? 95 :
          cat === 'passenger' ? 75 : 100,
        classes: [
          p.first_ac && '1A',
          p.second_ac && '2A',
          p.third_ac && '3A',
          p.chair_car && 'CC',
          p.sleeper && 'SL',
          p.first_class && 'FC',
        ].filter(Boolean),
        returnTrain: p.return_train ? String(p.return_train).trim() : '',
        coords,
        stops: [],
      },
    });
    seenNumbers.add(num);
  }

  // Pick balanced, nationwide high-value fleet
  const limits = {
    rajdhani: 90,
    shatabdi: 90,
    express: 540,
    passenger: 220,
    suburban: 180,
    special: 90,
    parcel: 30,
  };

  const selectedTrains = [];
  for (const [cat, limit] of Object.entries(limits)) {
    const arr = buckets[cat] || [];
    arr.sort((a, b) => b.score - a.score);
    for (const item of arr.slice(0, limit)) {
      selectedTrains.push(item.train);
    }
  }

  // Populate real stop-by-stop schedules for selected trains
  const referencedStations = new Set();
  for (const t of selectedTrains) {
    referencedStations.add(t.fromCode);
    referencedStations.add(t.toCode);

    const rows = schedulesByTrain.get(t.number);
    if (rows && rows.length >= 2) {
      // Sample up to 22 clean stops including origin & destination
      const step = rows.length > 22 ? (rows.length - 1) / 21 : 1;
      const picked = [];
      for (let i = 0; i < (rows.length > 22 ? 22 : rows.length); i++) {
        picked.push(rows[Math.min(rows.length - 1, Math.round(i * step))]);
      }
      t.stops = picked.map((r, idx) => {
        const code = String(r.station_code || '').trim().toUpperCase();
        referencedStations.add(code);
        const frac = picked.length > 1 ? idx / (picked.length - 1) : 0;
        const arrM = parseTimeToMin(r.arrival);
        const depM = parseTimeToMin(r.departure);
        const estOffset = Math.round(frac * t.durMin);
        const day = Number(r.day) || Math.floor((t.depMin + estOffset) / 1440) + 1;
        return {
          code,
          name: String(r.station_name || stationMap.get(code)?.name || code).trim(),
          arrMin: arrM ?? (idx === 0 ? null : (t.depMin + estOffset) % 1440),
          depMin: depM ?? (idx === picked.length - 1 ? null : (t.depMin + estOffset + 2) % 1440),
          day,
          frac: roundCoord(frac, 3),
          distKm: Math.round(frac * t.distanceKm),
          pf: ((parseInt(t.number, 10) || 1) + idx) % 10 + 1,
        };
      });
    } else {
      // Clean proportional fallback stops (origin, mid, dest)
      const total = Math.min(6, Math.max(2, Math.round(t.distanceKm / 260) + 1));
      t.stops = Array.from({ length: total }, (_, idx) => {
        const frac = idx / (total - 1);
        const isFirst = idx === 0;
        const isLast = idx === total - 1;
        const absMin = t.depMin + Math.round(frac * t.durMin);
        if (isFirst) {
          return { code: t.fromCode, name: t.fromName, arrMin: null, depMin: t.depMin, day: 1, frac: 0, distKm: 0, pf: ((parseInt(t.number, 10) || 1) % 8) + 1 };
        }
        if (isLast) {
          return { code: t.toCode, name: t.toName, arrMin: absMin % 1440, depMin: null, day: Math.floor(absMin / 1440) + 1, frac: 1, distKm: t.distanceKm, pf: ((parseInt(t.number, 10) || 2) % 8) + 1 };
        }
        const pt = t.coords[Math.round(frac * (t.coords.length - 1))];
        // Find nearest station to this coordinate
        let best = null;
        let bestD = Infinity;
        for (const st of stationMap.values()) {
          const d = Math.abs(st.lon - pt[0]) + Math.abs(st.lat - pt[1]);
          if (d < bestD) {
            bestD = d;
            best = st;
          }
        }
        if (best) referencedStations.add(best.code);
        return {
          code: best?.code || `ST${idx}`,
          name: best?.name || 'Intermediate Junction',
          arrMin: absMin % 1440,
          depMin: (absMin + 3) % 1440,
          day: Math.floor(absMin / 1440) + 1,
          frac: roundCoord(frac, 3),
          distKm: Math.round(frac * t.distanceKm),
          pf: ((parseInt(t.number, 10) || 1) + idx) % 6 + 1,
        };
      });
    }
  }

  // Add flagship Vande Bharat routes!
  let vbAdded = 0;
  for (const vb of FLAGSHIP_VANDE_BHARAT) {
    if (seenNumbers.has(vb.number)) continue;
    const chainCodes = [vb.from, ...vb.via, vb.to];
    const resolved = chainCodes.map((c) => stationMap.get(c)).filter(Boolean);
    if (resolved.length < 2) continue;

    const coords = buildRouteCoords(resolved.map((s) => [s.lon, s.lat]));
    const distKm = Math.round(computeDistanceKm(coords) * 1.16);
    const depMin = parseTimeToMin(vb.dep) ?? 360;
    const avgSpeed = Math.round(Math.min(115, Math.max(68, (distKm / vb.durMin) * 60)));

    // Build stop table
    const cumDists = [0];
    for (let i = 1; i < resolved.length; i++) {
      cumDists.push(
        cumDists[i - 1] + haversineKm(resolved[i - 1].lat, resolved[i - 1].lon, resolved[i].lat, resolved[i].lon)
      );
    }
    const totalCum = cumDists[cumDists.length - 1] || 1;
    const stops = resolved.map((st, idx) => {
      referencedStations.add(st.code);
      st.services += 2;
      const frac = cumDists[idx] / totalCum;
      const absMin = depMin + Math.round(frac * vb.durMin);
      return {
        code: st.code,
        name: st.name,
        arrMin: idx === 0 ? null : absMin % 1440,
        depMin: idx === resolved.length - 1 ? null : (absMin + 2) % 1440,
        day: Math.floor(absMin / 1440) + 1,
        frac: roundCoord(frac, 3),
        distKm: Math.round(frac * distKm),
        pf: ((parseInt(vb.number, 10) || 1) + idx) % 6 + 1,
      };
    });

    selectedTrains.unshift({
      number: vb.number,
      name: vb.name,
      category: 'vande_bharat',
      zone: vb.zone,
      fromCode: resolved[0].code,
      fromName: resolved[0].name,
      toCode: resolved[resolved.length - 1].code,
      toName: resolved[resolved.length - 1].name,
      depMin,
      durMin: vb.durMin,
      distanceKm: distKm,
      avgSpeed,
      maxSpeed: vb.maxSpeed,
      classes: ['CC', 'EC'],
      returnTrain: '',
      coords,
      stops,
    });
    seenNumbers.add(vb.number);
    vbAdded++;
  }

  // Build final stations list (all referenced + top hubs up to ~1,300)
  const allStationsSorted = Array.from(stationMap.values()).sort((a, b) => b.services - a.services);
  const pickedStationMap = new Map();
  for (const st of allStationsSorted.slice(0, 700)) {
    pickedStationMap.set(st.code, st);
  }
  for (const code of referencedStations) {
    const st = stationMap.get(code);
    if (st) pickedStationMap.set(code, st);
  }
  // Ensure enriched stations are included
  for (const code of Object.keys(STATION_ENRICHMENT)) {
    const st = stationMap.get(code);
    if (st) pickedStationMap.set(code, st);
  }

  const finalStations = Array.from(pickedStationMap.values())
    .sort((a, b) => b.services - a.services)
    .map((s) => {
      const enrich = STATION_ENRICHMENT[s.code];
      return {
        code: s.code,
        name: s.name,
        hi: enrich?.hi || undefined,
        state: s.state || 'India',
        zone: s.zone || 'IR',
        lat: s.lat,
        lon: s.lon,
        services: Math.max(1, s.services),
        tier: s.services >= 80 || enrich ? 1 : s.services >= 20 ? 2 : 3,
        story: enrich?.story || undefined,
      };
    });

  // Build deduplicated rail network GeoJSON segments for map background overlay
  const edgeSet = new Set();
  const networkLines = [];
  for (const t of selectedTrains) {
    for (let i = 1; i < t.coords.length; i++) {
      const a = t.coords[i - 1];
      const b = t.coords[i];
      const k1 = `${a[0].toFixed(2)},${a[1].toFixed(2)}|${b[0].toFixed(2)},${b[1].toFixed(2)}`;
      const k2 = `${b[0].toFixed(2)},${b[1].toFixed(2)}|${a[0].toFixed(2)},${a[1].toFixed(2)}`;
      if (!edgeSet.has(k1) && !edgeSet.has(k2)) {
        edgeSet.add(k1);
        networkLines.push([a, b]);
      }
    }
  }
  const networkGeoJson = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { kind: 'rail_network' },
        geometry: {
          type: 'MultiLineString',
          coordinates: networkLines,
        },
      },
    ],
  };

  // Summary counts
  const catCounts = {};
  for (const t of selectedTrains) {
    catCounts[t.category] = (catCounts[t.category] || 0) + 1;
  }

  const meta = {
    generatedAt: new Date().toISOString(),
    source: 'DataMeet Indian Railways (CC0) + curated Vande Bharat corridors',
    totalSourceStations: stationMap.size,
    totalSourceTrains: (rawTrains.features || []).length,
    exportedStations: finalStations.length,
    exportedTrains: selectedTrains.length,
    vandeBharatAdded: vbAdded,
    categoryCounts: catCounts,
    hasRealSchedules: Boolean(rawSchedules),
  };

  fs.writeFileSync(path.join(OUT_DIR, 'stations.json'), JSON.stringify(finalStations));
  fs.writeFileSync(path.join(OUT_DIR, 'trains.json'), JSON.stringify(selectedTrains));
  fs.writeFileSync(path.join(OUT_DIR, 'network.json'), JSON.stringify(networkGeoJson));
  fs.writeFileSync(path.join(OUT_DIR, 'meta.json'), JSON.stringify(meta, null, 2));

  console.log('Exported RailPulse dataset:');
  console.log(JSON.stringify(meta, null, 2));
  for (const f of ['stations.json', 'trains.json', 'network.json', 'meta.json']) {
    const kb = (fs.statSync(path.join(OUT_DIR, f)).size / 1024).toFixed(1);
    console.log(`  public/data/${f}: ${kb} KB`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
