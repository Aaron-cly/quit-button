import type { Locale } from './locale';

/**
 * Client-side localization for server-stored English event locations.
 * Keeps Durable Object storage canonical while rendering natural Traditional Chinese
 * for known fallback phrases, countries, and major cities.
 */
const ZH_TW_LOCATIONS: Record<string, string> = {
  // Server FALLBACK_LOCATIONS
  'an open-plan office': '某間開放式辦公室',
  'a slack huddle': '某場 Slack 臨時通話',
  'a quiet cubicle': '某個安靜的辦公隔間',
  'somewhere nearby': '附近某張辦公桌',

  // Server COUNTRY_NAMES
  'the us': '美國',
  'the uk': '英國',
  canada: '加拿大',
  australia: '澳洲',
  germany: '德國',
  france: '法國',
  'the netherlands': '荷蘭',
  sweden: '瑞典',
  norway: '挪威',
  denmark: '丹麥',
  ireland: '愛爾蘭',
  switzerland: '瑞士',
  spain: '西班牙',
  italy: '義大利',
  portugal: '葡萄牙',
  poland: '波蘭',
  japan: '日本',
  'south korea': '南韓',
  singapore: '新加坡',
  india: '印度',
  'new zealand': '紐西蘭',
  brazil: '巴西',
  mexico: '墨西哥',
  taiwan: '台灣',
  china: '中國',
  'hong kong': '香港',
  macau: '澳門',
  israel: '以色列',
  monaco: '摩納哥',
  'vatican city': '梵蒂岡',
  gibraltar: '直布羅陀',
  'san marino': '聖馬利諾',

  // Major cities frequently seen in CF geolocation
  taipei: '台北',
  'new taipei': '新北',
  taichung: '台中',
  tainan: '台南',
  kaohsiung: '高雄',
  hsinchu: '新竹',
  taoyuan: '桃園',
  keelung: '基隆',
  shanghai: '上海',
  beijing: '北京',
  tianjin: '天津',
  chongqing: '重慶',
  shenzhen: '深圳',
  guangzhou: '廣州',
  hangzhou: '杭州',
  chengdu: '成都',
  nanjing: '南京',
  wuhan: '武漢',
  suzhou: '蘇州',
  xiamen: '廈門',
  tokyo: '東京',
  osaka: '大阪',
  seoul: '首爾',
  busan: '釜山',
  incheon: '仁川',
  london: '倫敦',
  'new york': '紐約',
  'san francisco': '舊金山',
  seattle: '西雅圖',
  'los angeles': '洛杉磯',
  chicago: '芝加哥',
  austin: '奧斯汀',
  boston: '波士頓',
  toronto: '多倫多',
  vancouver: '溫哥華',
  sydney: '雪梨',
  melbourne: '墨爾本',
  berlin: '柏林',
  paris: '巴黎',
  amsterdam: '阿姆斯特丹',
  bangkok: '曼谷',
};

const ZH_HK_LOCATIONS: Record<string, string> = {
  ...ZH_TW_LOCATIONS,
  // Server FALLBACK_LOCATIONS in Hong Kong Cantonese office slang
  'an open-plan office': '某個開放式寫字樓',
  'a slack huddle': '某個 Slack 突襲 call',
  'a quiet cubicle': '某個靜靜哋嘅位',
  'somewhere nearby': '附近某張寫字枱',

  // Hong Kong geographic spellings
  italy: '意大利',
  'new zealand': '新西蘭',
  'san francisco': '三藩市',
  sydney: '悉尼',
  'san marino': '聖馬力諾',
};

export function localizeLocation(location: string, locale: Locale = 'en'): string {
  if (locale === 'en') return location;
  const trimmed = location.trim();
  if (!trimmed) return location;
  const map = locale === 'zh-HK' ? ZH_HK_LOCATIONS : ZH_TW_LOCATIONS;
  return map[trimmed.toLowerCase()] ?? trimmed;
}
