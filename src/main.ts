// ==========================================
// 1. 型定義（データの設計図）
// ==========================================
interface WeatherData {
  date: string;
  weather: string;
  icon: string;
  maxTemp: number;
  minTemp: number;
}

// ==========================================
// 2. LocalStorageの読み書き関数
// ==========================================
function loadWeatherDatabase(): Record<string, WeatherData> {
  const data = localStorage.getItem('weather_database');
  return data ? JSON.parse(data) : {};
}

function saveWeatherDatabase(database: Record<string, WeatherData>): void {
  localStorage.setItem('weather_database', JSON.stringify(database));
}

// ==========================================
// 3. APIの天気コード（数字）を日本語とアイコンに変換する関数
// ==========================================
function convertWeatherCode(code: number): { weather: string; icon: string } {
  if (code === 0) return { weather: "快晴", icon: "☀️" };
  if (code <= 3) return { weather: "晴れ・曇り", icon: "⛅" };
  if (code <= 48) return { weather: "霧", icon: "🌫️" };
  if (code <= 67) return { weather: "雨", icon: "☔" };
  if (code <= 77) return { weather: "雪", icon: "❄️" };
  if (code <= 82) return { weather: "にわか雨", icon: "🌦️" };
  return { weather: "雷雨", icon: "⛈️" };
}

// ==========================================
// 4. お天気API（Open-Meteo）からデータを取得する関数(非同期処理)=返ってくるまで処理を待つ
// ==========================================
async function fetchAndSaveWeatherData(): Promise<void> {
  // 名古屋の緯度・経度を指定してお天気を fetch (今日と明日のデータをリクエスト)
  const url = "https://api.open-meteo.com/v1/forecast?latitude=35.18&longitude=136.91&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Asia%2FTokyo";

  try {
    const response = await fetch(url);  //fetch(url)指定したURLに「名古屋の今日と明日の天気をください」とリクエストを送る巻子
    const data = await response.json();
    console.log("APIから届いた生データはこれ！:", data); // データの中身勉強用

    // データベースを読み込む
    const database = loadWeatherDatabase();

    // APIから返ってきた今日(0番目)と明日(1番目)のデータをループで処理
    for (let i = 0; i < 2; i++) {
      const dateStr = data.daily.time[i]; // "2026-06-05" のような文字列
      const weatherInfo = convertWeatherCode(data.daily.weather_code[i]);
      
      // 新しいデータオブジェクトを作成
      const newWeather: WeatherData = {
        date: dateStr,
        weather: weatherInfo.weather,
        icon: weatherInfo.icon,
        maxTemp: Math.round(data.daily.temperature_2m_max[i]),
        minTemp: Math.round(data.daily.temperature_2m_min[i])
      };

      // データベースに上書き・追加保存
      database[dateStr] = newWeather;
    }

    // 完了したらLocalStorageに保存
    saveWeatherDatabase(database);
    console.log("最新のお天気データを取得して保存しました！");

  } catch (error) {
    console.error("APIのデータ取得に失敗しました:", error);
  }
}

// ==========================================
// 5. 状態管理 ＆ DOM要素の取得
// ==========================================
// 本日の日付（2026年6月5日）を初期値にする
const today = new Date();
let currentYear = today.getFullYear();
let currentMonth = today.getMonth() + 1;

const calendarTitle = document.getElementById('calendar-title') as HTMLSpanElement;
const calendarDays = document.getElementById('calendar-days') as HTMLDivElement;
const prevButton = document.getElementById('prev-month') as HTMLButtonElement;
const nextButton = document.getElementById('next-month') as HTMLButtonElement;

const todayDateEl = document.getElementById('today-date') as HTMLHeadingElement;
const weatherIconEl = document.getElementById('weather-icon') as HTMLDivElement;
const weatherTextEl = document.getElementById('weather-text') as HTMLDivElement;
const maxTempEl = document.getElementById('max-temp') as HTMLSpanElement;
const minTempEl = document.getElementById('min-temp') as HTMLSpanElement;

// ==========================================
// 6. 画面書き換え ＆ カレンダー描画
// ==========================================
function updateMainDisplay(year: number, month: number, date: number): void {
  const dateString = `${year}-${month.toString().padStart(2, '0')}-${date.toString().padStart(2, '0')}`;
  const database = loadWeatherDatabase();
  const dayData = database[dateString];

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

  for (let i = 0; i < startDayOfWeek; i++) {
    const emptyCell = document.createElement('div');
    calendarDays.appendChild(emptyCell);
  }

  for (let date = 1; date <= lastDate; date++) {
    const dayCell = document.createElement('div');
    dayCell.classList.add('day-cell');
    dayCell.textContent = date.toString();

    //Geminiのヒントを元に、土日の色を変えてみる。
    //特定の曜日を調べる用にDateオブジェクトを作る
    // ループの中で、その日の日付オブジェクトを作る
    const thisDate = new Date(year, month - 1, date); //年月日の順で数字を渡すが、月は0から始まるので０が1月。だから表記ｽﾞﾚ防止のため-1する

    //.getday()はJavaScript標準機能　曜日を0から6までの数値（整数）で返す
    const dayOfWeek = thisDate.getDay();

    if (dayOfWeek === 0) {
    // 日曜日のときの処理（文字を赤にするなど）
     dayCell.style.color = '#cc3000';
      dayCell.style.fontWeight = 'bold';
    } else if (dayOfWeek === 6) {
    // 土曜日のときの処理（文字を青にするなど）
     dayCell.style.color = '#0066cc';
      dayCell.style.fontWeight = 'bold';
    }

    
    //天気データを取得済みの日はカレンダー内で太字・青色にする処理
    const dateString = `${year}-${month.toString().padStart(2, '0')}-${date.toString().padStart(2, '0')}`;
    const database = loadWeatherDatabase();
    
    // データがある日はカレンダー内で太字・青色にする
    if (database[dateString]) {
      dayCell.style.color = '#0066cc';
      dayCell.style.fontWeight = 'bold';
    }

    dayCell.addEventListener('click', () => {
      updateMainDisplay(year, month, date);
    });

    calendarDays.appendChild(dayCell);
  }
}

// ==========================================
// 7. アプリの起動処理（メイン）
// ==========================================
async function initApp() {
  // ① まずはAPIから最新の天気（今日・明日）を取ってくる（非同期処理の await）
  await fetchAndSaveWeatherData();

  // ② ボタンのイベントを設定
  prevButton.addEventListener('click', () => {
    currentMonth--;
    if (currentMonth < 1) { currentMonth = 12; currentYear--; }
    renderCalendar(currentYear, currentMonth);
  });

  nextButton.addEventListener('click', () => {
    currentMonth++;
    if (currentMonth > 12) { currentMonth = 1; currentYear++; }
    renderCalendar(currentYear, currentMonth);
  });

  // ③ 今日の日付でカレンダーとメイン画面を描画
  renderCalendar(currentYear, currentMonth);
  updateMainDisplay(currentYear, currentMonth, today.getDate());
}

// アプリ起動！
initApp();