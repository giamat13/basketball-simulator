/* נתוני המשחק: יריבות, שדרוגים ומידות מגרש. שינוי איזון? זה הקובץ. */

/* main = צבע הגופייה והממשק, alt = צבע משני, accent = צבע הדגשה.
   time = שעת היום במשחק: ככל שהיריב קשה יותר, המשחק מאוחר יותר ביום. */
const COUNTRIES = [
    { id: 'it', name: 'איטליה',    difficulty: 75, reward: 680,  time: 'day',    main: '#008547', alt: '#D42A35', accent: '#FFFFFF', skin: 1, hair: 'short', hairColor: '#2A1B14' },
    { id: 'gr', name: 'יוון',      difficulty: 78, reward: 720,  time: 'day',    main: '#0F74C4', alt: '#8FD0F5', accent: '#FFFFFF', skin: 3, hair: 'fade',  hairColor: '#17110E' },
    { id: 'de', name: 'גרמניה',    difficulty: 80, reward: 750,  time: 'day',    main: '#24242B', alt: '#DC2328', accent: '#FFC91F', skin: 0, hair: 'bun',   hairColor: '#B98A4A' },
    { id: 'ar', name: 'ארגנטינה',  difficulty: 82, reward: 780,  time: 'golden', main: '#5DB4EA', alt: '#FFFFFF', accent: '#F7B21B', skin: 1, hair: 'curly', hairColor: '#2B1A10' },
    { id: 'au', name: 'אוסטרליה',  difficulty: 83, reward: 800,  time: 'golden', main: '#FFC72C', alt: '#00713D', accent: '#FFFFFF', skin: 2, hair: 'short', hairColor: '#7A4A22' },
    { id: 'rs', name: 'סרביה',     difficulty: 84, reward: 800,  time: 'golden', main: '#B81B33', alt: '#173F86', accent: '#FFFFFF', skin: 0, hair: 'fade',  hairColor: '#4A2F1C' },
    { id: 'fr', name: 'צרפת',      difficulty: 85, reward: 820,  time: 'golden', main: '#2347B5', alt: '#EB3B46', accent: '#FFFFFF', skin: 4, hair: 'curly', hairColor: '#14100E' },
    { id: 'es', name: 'ספרד',      difficulty: 88, reward: 850,  time: 'night',  main: '#D3151F', alt: '#FFC21A', accent: '#FFFFFF', skin: 2, hair: 'bun',   hairColor: '#1C1310' },
    { id: 'us', name: 'ארה״ב',     difficulty: 95, reward: 1000, time: 'night',  main: '#1E2C68', alt: '#D3202E', accent: '#FFFFFF', skin: 3, hair: 'afro',  hairColor: '#15100D' }
];

const HOME = { id: 'il', name: 'ישראל', main: '#FFFFFF', alt: '#0B3BC2', accent: '#0B3BC2', skin: 2, hair: 'curly', hairColor: '#2A1A12' };

const UPGRADES = [
    { id: 'speed',    name: 'מהירות',    text: 'תנועה מהירה יותר', cost: 500, max: 10 },
    { id: 'shooting', name: 'כוח זריקה', text: 'קליעה מרחוק יותר',     cost: 600, max: 10 },
    { id: 'accuracy', name: 'דיוק',      text: 'אזור לבן רחב יותר במד',   cost: 550, max: 10 },
    { id: 'stamina',  name: 'סטמינה',    text: 'ספרינט ארוך יותר',  cost: 700, max: 10 },
    { id: 'defense',  name: 'חטיפה',     text: 'יותר סיכוי לחטוף כדור',     cost: 650, max: 10 }
];

/* מידות במטרים. השחקן תוקף לכיוון ‎-z (הסל הרחוק), היריב לכיוון ‎+z. */
const COURT = {
    halfW: 7.5, halfL: 13,          // קווי המגרש
    wallX: 9.3, wallZ: 15,          // הגדר הנמוכה: הכדור קופץ ממנה חזרה
    hoopZ: 11.35, rimY: 3.05, rimR: 0.29,
    boardZ: 11.86, boardW: 1.9, boardH: 1.15, boardY: 3.45,
    three: 6.75, keyW: 4.9, keyL: 5.8, circle: 1.8,
    ballR: 0.15
};

const MATCH_SECONDS = 240;
