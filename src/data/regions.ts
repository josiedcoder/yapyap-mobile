/**
 * States, provinces and regions for the countries most YapLive people are in. Other countries
 * type theirs in. Events match on the name, case ignored.
 */
export const regions: Record<string, string[]> = {
  NG: [
    'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT',
    'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo',
    'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara',
  ],
  GH: ['Ahafo', 'Ashanti', 'Bono', 'Bono East', 'Central', 'Eastern', 'Greater Accra', 'North East', 'Northern', 'Oti', 'Savannah', 'Upper East', 'Upper West', 'Volta', 'Western', 'Western North'],
  KE: [
    'Baringo', 'Bomet', 'Bungoma', 'Busia', 'Elgeyo-Marakwet', 'Embu', 'Garissa', 'Homa Bay', 'Isiolo', 'Kajiado', 'Kakamega', 'Kericho', 'Kiambu', 'Kilifi',
    'Kirinyaga', 'Kisii', 'Kisumu', 'Kitui', 'Kwale', 'Laikipia', 'Lamu', 'Machakos', 'Makueni', 'Mandera', 'Marsabit', 'Meru', 'Migori', 'Mombasa',
    "Murang'a", 'Nairobi', 'Nakuru', 'Nandi', 'Narok', 'Nyamira', 'Nyandarua', 'Nyeri', 'Samburu', 'Siaya', 'Taita-Taveta', 'Tana River', 'Tharaka-Nithi',
    'Trans-Nzoia', 'Turkana', 'Uasin Gishu', 'Vihiga', 'Wajir', 'West Pokot',
  ],
  ZA: ['Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal', 'Limpopo', 'Mpumalanga', 'North West', 'Northern Cape', 'Western Cape'],
  UG: ['Central', 'Eastern', 'Northern', 'Western', 'Kampala'],
  TZ: ['Arusha', 'Dar es Salaam', 'Dodoma', 'Mwanza', 'Mbeya', 'Morogoro', 'Tanga', 'Kilimanjaro', 'Zanzibar', 'Other'],
  EG: ['Cairo', 'Giza', 'Alexandria', 'Qalyubia', 'Sharqia', 'Dakahlia', 'Gharbia', 'Port Said', 'Suez', 'Ismailia', 'Luxor', 'Aswan', 'Red Sea', 'South Sinai', 'Other'],
  US: [
    'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut', 'Delaware', 'District of Columbia', 'Florida', 'Georgia', 'Hawaii',
    'Idaho', 'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi',
    'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio',
    'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia',
    'Washington', 'West Virginia', 'Wisconsin', 'Wyoming',
  ],
  CA: ['Alberta', 'British Columbia', 'Manitoba', 'New Brunswick', 'Newfoundland and Labrador', 'Northwest Territories', 'Nova Scotia', 'Nunavut', 'Ontario', 'Prince Edward Island', 'Quebec', 'Saskatchewan', 'Yukon'],
  GB: ['England', 'Scotland', 'Wales', 'Northern Ireland', 'London'],
  IE: ['Connacht', 'Leinster', 'Munster', 'Ulster', 'Dublin'],
  AU: ['Australian Capital Territory', 'New South Wales', 'Northern Territory', 'Queensland', 'South Australia', 'Tasmania', 'Victoria', 'Western Australia'],
  IN: [
    'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
    'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan',
    'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  ],
  PH: ['Metro Manila', 'Calabarzon', 'Central Luzon', 'Central Visayas', 'Western Visayas', 'Davao Region', 'Northern Mindanao', 'Ilocos Region', 'Bicol Region', 'Eastern Visayas', 'Other'],
  BR: [
    'Acre', 'Alagoas', 'Amapá', 'Amazonas', 'Bahia', 'Ceará', 'Distrito Federal', 'Espírito Santo', 'Goiás', 'Maranhão', 'Mato Grosso', 'Mato Grosso do Sul',
    'Minas Gerais', 'Pará', 'Paraíba', 'Paraná', 'Pernambuco', 'Piauí', 'Rio de Janeiro', 'Rio Grande do Norte', 'Rio Grande do Sul', 'Rondônia',
    'Roraima', 'Santa Catarina', 'São Paulo', 'Sergipe', 'Tocantins',
  ],
  DE: ['Baden-Württemberg', 'Bavaria', 'Berlin', 'Brandenburg', 'Bremen', 'Hamburg', 'Hesse', 'Lower Saxony', 'Mecklenburg-Vorpommern', 'North Rhine-Westphalia', 'Rhineland-Palatinate', 'Saarland', 'Saxony', 'Saxony-Anhalt', 'Schleswig-Holstein', 'Thuringia'],
  FR: ['Auvergne-Rhône-Alpes', 'Bourgogne-Franche-Comté', 'Brittany', 'Centre-Val de Loire', 'Corsica', 'Grand Est', 'Hauts-de-France', 'Île-de-France', 'Normandy', 'Nouvelle-Aquitaine', 'Occitanie', 'Pays de la Loire', "Provence-Alpes-Côte d'Azur"],
  AE: ['Abu Dhabi', 'Ajman', 'Dubai', 'Fujairah', 'Ras Al Khaimah', 'Sharjah', 'Umm Al Quwain'],
};

/** Big cities and districts people put as their city, to the state they're in. */
const cityRegion: Record<string, Record<string, string>> = {
  NG: {
    ikeja: 'Lagos', lekki: 'Lagos', 'victoria island': 'Lagos', ikoyi: 'Lagos', yaba: 'Lagos', surulere: 'Lagos', abuja: 'FCT', wuse: 'FCT', garki: 'FCT',
    maitama: 'FCT', 'port harcourt': 'Rivers', ibadan: 'Oyo', 'benin city': 'Edo', benin: 'Edo', calabar: 'Cross River', uyo: 'Akwa Ibom', owerri: 'Imo',
    abeokuta: 'Ogun', jos: 'Plateau', ilorin: 'Kwara', warri: 'Delta', asaba: 'Delta', onitsha: 'Anambra', awka: 'Anambra', akure: 'Ondo',
    osogbo: 'Osun', 'ado ekiti': 'Ekiti', makurdi: 'Benue', maiduguri: 'Borno', yola: 'Adamawa', minna: 'Niger', lokoja: 'Kogi', umuahia: 'Abia', aba: 'Abia',
  },
  GH: { accra: 'Greater Accra', tema: 'Greater Accra', kumasi: 'Ashanti', tamale: 'Northern', takoradi: 'Western', 'cape coast': 'Central', koforidua: 'Eastern', ho: 'Volta' },
  KE: { eldoret: 'Uasin Gishu', thika: 'Kiambu', malindi: 'Kilifi' },
  ZA: { johannesburg: 'Gauteng', pretoria: 'Gauteng', soweto: 'Gauteng', sandton: 'Gauteng', 'cape town': 'Western Cape', durban: 'KwaZulu-Natal', 'port elizabeth': 'Eastern Cape', gqeberha: 'Eastern Cape', bloemfontein: 'Free State' },
  US: { 'new york city': 'New York', nyc: 'New York', brooklyn: 'New York', 'los angeles': 'California', 'san francisco': 'California', houston: 'Texas', dallas: 'Texas', atlanta: 'Georgia', chicago: 'Illinois', miami: 'Florida', seattle: 'Washington', boston: 'Massachusetts', washington: 'District of Columbia' },
  GB: { london: 'London', manchester: 'England', birmingham: 'England', liverpool: 'England', leeds: 'England', glasgow: 'Scotland', edinburgh: 'Scotland', cardiff: 'Wales', belfast: 'Northern Ireland' },
  CA: { toronto: 'Ontario', ottawa: 'Ontario', montreal: 'Quebec', vancouver: 'British Columbia', calgary: 'Alberta', edmonton: 'Alberta', winnipeg: 'Manitoba' },
  IN: { mumbai: 'Maharashtra', pune: 'Maharashtra', bengaluru: 'Karnataka', bangalore: 'Karnataka', chennai: 'Tamil Nadu', hyderabad: 'Telangana', kolkata: 'West Bengal', 'new delhi': 'Delhi' },
  AE: {},
};

/** Someone's state from their country and city: the city itself when it's a state, else a known city. */
export function regionOf(country: string | null | undefined, city: string | null | undefined) {
  if (!country || !city) return null;
  const c = city.trim().toLowerCase();
  const list = regions[country] ?? [];
  return list.find((r) => r.toLowerCase() === c) ?? cityRegion[country]?.[c] ?? null;
}

/** Words a venue in this state might mention: the state and its big cities (for events saved without a state). */
export function placesIn(country: string | null | undefined, region: string | null | undefined) {
  if (!country || !region) return [];
  const cities = Object.entries(cityRegion[country] ?? {})
    .filter(([, r]) => r.toLowerCase() === region.toLowerCase())
    .map(([c]) => c);
  return [region, ...cities].slice(0, 12);
}
