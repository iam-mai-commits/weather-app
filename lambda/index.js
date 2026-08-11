const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, PutCommand, ScanCommand } = require("@aws-sdk/lib-dynamodb");

const client = new DynamoDBClient({ region: "ap-southeast-2" }); 
const docClient = DynamoDBDocumentClient.from(client);

// 天気コード変換関数
function convertWeatherCode(code) {
  if (code === 0) return { weather: "快晴", icon: "☀️" };
  if (code <= 3) return { weather: "晴れ・曇り", icon: "⛅" };
  if (code <= 48) return { weather: "霧", icon: "🌫️" };
  if (code <= 67) return { weather: "雨", icon: "☔" };
  if (code <= 77) return { weather: "雪", icon: "❄️" };
  if (code <= 82) return { weather: "にわか雨", icon: "🌦️" };
  return { weather: "雷雨", icon: "⛈️" };
}

// 日付フォーマット関数 (YYYY-MM-DD)
function formatDate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

exports.handler = async () => {
  try {
    // ----------------------------------------------------
    // 1. 日付の計算（今日・昨日）
    // ----------------------------------------------------
    const now = new Date();
    // 日本時間（UTC+9）に合わせる
    const jstNow = new Date(now.getTime() + (9 * 60 * 60 * 1000));
    
    const yesterdayObj = new Date(jstNow);
    yesterdayObj.setDate(jstNow.getDate() - 1);
    const yesterdayStr = formatDate(yesterdayObj);

    // ----------------------------------------------------
    // 2. 昨日の「確定（実測）データ」を取得してDynamoDBに上書き保存
    // ----------------------------------------------------
    const archiveUrl = `https://archive-api.open-meteo.com/v1/archive?latitude=35.18&longitude=136.91&start_date=${yesterdayStr}&end_date=${yesterdayStr}&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Asia%2FTokyo`;
    
    const archiveRes = await fetch(archiveUrl);
    const archiveData = await archiveRes.json();

    if (archiveData.daily && archiveData.daily.time && archiveData.daily.time.length > 0) {
      const weatherInfo = convertWeatherCode(archiveData.daily.weather_code[0]);
      const yesterdayItem = {
        date: yesterdayStr,
        weather: weatherInfo.weather,
        icon: weatherInfo.icon,
        maxTemp: Math.round(archiveData.daily.temperature_2m_max[0]),
        minTemp: Math.round(archiveData.daily.temperature_2m_min[0]),
        isActual: true, // 実測データフラグ
        updatedAt: new Date().toISOString()
      };

      await docClient.send(new PutCommand({
        TableName: "weather-database",
        Item: yesterdayItem
      }));
      console.log(`【実測値】${yesterdayStr} の確定データを更新しました。`);
    }

    // ----------------------------------------------------
    // 3. 今日・明日の「予報データ」を取得してDynamoDBに保存/更新
    // ----------------------------------------------------
    const forecastUrl = "https://api.open-meteo.com/v1/forecast?latitude=35.18&longitude=136.91&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Asia%2FTokyo";
    
    const forecastRes = await fetch(forecastUrl);
    const forecastData = await forecastRes.json();

    if (forecastData.daily && forecastData.daily.time) {
      for (let i = 0; i < 2; i++) {
        const dateStr = forecastData.daily.time[i];
        const weatherInfo = convertWeatherCode(forecastData.daily.weather_code[i]);

        const forecastItem = {
          date: dateStr,
          weather: weatherInfo.weather,
          icon: weatherInfo.icon,
          maxTemp: Math.round(forecastData.daily.temperature_2m_max[i]),
          minTemp: Math.round(forecastData.daily.temperature_2m_min[i]),
          isActual: false, // 予報データフラグ
          updatedAt: new Date().toISOString()
        };

        await docClient.send(new PutCommand({
          TableName: "weather-database",
          Item: forecastItem
        }));
        console.log(`【予報値】${dateStr} のデータを保存しました。`);
      }
    }

    // ----------------------------------------------------
    // 4. DynamoDBから全データを取得してレスポンスとして返す
    // ----------------------------------------------------
    const scanResult = await docClient.send(new ScanCommand({
      TableName: "weather-database"
    }));

    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*"
      },
      body: JSON.stringify(scanResult.Items || [])
    };

  } catch (error) {
    console.error("エラーが発生しました:", error);
    return {
      statusCode: 500,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*"
      },
      body: JSON.stringify({ message: "Internal Server Error" })
    };
  }
};