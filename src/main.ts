import './style.css';

// ==========================================
// 1. 型定義 & 設定
// ==========================================
interface WeatherData {
  date: string;
  weather: string;
  icon: string;
  maxTemp: number;
  minTemp: number;
}

// const LAMBDA_URL = "https://rpoasuh5yjydryck7beieghyem0wsrfs.lambda-url.ap-southeast-2.on.aws/";
const API_URL = "/api/weather";

// アプリ全体で保持する天気データベース
let weatherDatabase: Record<string, WeatherData> = {};

// ==========================================
// 2. ユーティリティ関数（共通処理）
// ==========================================
function formatDateString(year: number, month: number, date: number): string {
  const m = month.toString().padStart(2, '0');
  const d = date.toString().padStart(2, '0');
  return `${year}-${m}-${d}`;
}

// ==========================================
// 3. API通信処理
// ==========================================
async function fetchWeatherData(): Promise<void> {
  try {
    //const response = await fetch(LAMBDA_URL);
    const response = await fetch(API_URL);
    if (!response.ok) {
      throw new Error("AWSからのデータ取得に失敗しました");
    }

    const responseData = await response.json();
    const dataArray: WeatherData[] = Array.isArray(responseData) ? responseData : [];

    weatherDatabase = {};
    dataArray.forEach(item => {
      weatherDatabase[item.date] = item;
    });

    console.log("お天気データの読み込みが完了しました");
  } catch (error) {
    console.error("データ取得エラー:", error);
  }
}

// ==========================================
// 4. DOM要素の取得
// ==========================================
const calendarTitle = document.getElementById('calendar-title') as HTMLSpanElement;
const calendarDays = document.getElementById('calendar-days') as HTMLDivElement;
const prevButton = document.getElementById('prev-month') as HTMLButtonElement;
const nextButton = document.getElementById('next-month') as HTMLButtonElement;

const todayDateEl = document.getElementById('today-date') as HTMLHeadingElement;
const weatherIconEl = document.getElementById('weather-icon') as HTMLDivElement;
const weatherTextEl = document.getElementById('weather-text') as HTMLDivElement;
const maxTempEl = document.getElementById('max-temp') as HTMLSpanElement;
const minTempEl = document.getElementById('min-temp') as HTMLSpanElement;

// 現在表示中の年月状態
const today = new Date();
let currentYear = today.getFullYear();
let currentMonth = today.getMonth() + 1;

// ==========================================
// 5. 画面描画処理
// ==========================================
function updateMainDisplay(year: number, month: number, date: number): void {
  const dateString = formatDateString(year, month, date);
  const dayData = weatherDatabase[dateString];

  todayDateEl.textContent = `${year}年${month}月${date}日`;

  if (dayData) {
    weatherIconEl.textContent = dayData.icon;
    weatherTextEl.textContent = dayData.weather;
    maxTempEl.textContent = dayData.maxTemp.toString();
    minTempEl.textContent = dayData.minTemp.toString();
  } else {
    weatherIconEl.textContent = "❓";
    weatherTextEl.textContent = "データなし";
    maxTempEl.textContent = "--";
    minTempEl.textContent = "--";
  }
}

function renderCalendar(year: number, month: number): void {
  calendarTitle.textContent = `${year}年 ${month}月`;
  calendarDays.innerHTML = '';

  const firstDay = new Date(year, month - 1, 1);
  const startDayOfWeek = firstDay.getDay();
  const lastDate = new Date(year, month, 0).getDate();

  // 月初の空セル作成
  for (let i = 0; i < startDayOfWeek; i++) {
    const emptyCell = document.createElement('div');
    calendarDays.appendChild(emptyCell);
  }

  // 日付セル作成
  for (let date = 1; date <= lastDate; date++) {
    const dayCell = document.createElement('div');
    dayCell.classList.add('day-cell');

    // ① 日付の数字部分
    const dateNumEl = document.createElement('div');
    dateNumEl.classList.add('date-num');
    dateNumEl.textContent = date.toString();
    dayCell.appendChild(dateNumEl);

    // 曜日に応じた色クラス付与
    const dayOfWeek = new Date(year, month - 1, date).getDay();
    if (dayOfWeek === 0) dayCell.classList.add('sun');
    if (dayOfWeek === 6) dayCell.classList.add('sat');

    // ② データが存在する日の処理 ＆ 最高気温の追加表示
    const dateString = formatDateString(year, month, date);
    const dayData = weatherDatabase[dateString];

    if (dayData) {
      dayCell.classList.add('has-data');

      const tempEl = document.createElement('div');
      tempEl.classList.add('day-temp');
      tempEl.textContent = `${dayData.maxTemp}°C`;
      dayCell.appendChild(tempEl);
    }

    // クリックイベント
    dayCell.addEventListener('click', () => {
      updateMainDisplay(year, month, date);
    });

    calendarDays.appendChild(dayCell);
  }
}

// ==========================================
// 6. アプリケーション初期化
// ==========================================
async function initApp(): Promise<void> {
  await fetchWeatherData();

  prevButton.addEventListener('click', () => {
    currentMonth--;
    if (currentMonth < 1) {
      currentMonth = 12;
      currentYear--;
    }
    renderCalendar(currentYear, currentMonth);
  });

  nextButton.addEventListener('click', () => {
    currentMonth++;
    if (currentMonth > 12) {
      currentMonth = 1;
      currentYear++;
    }
    renderCalendar(currentYear, currentMonth);
  });

  renderCalendar(currentYear, currentMonth);
  updateMainDisplay(currentYear, currentMonth, today.getDate());
}

initApp();