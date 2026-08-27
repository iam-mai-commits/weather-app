export default async function handler(req, res) {
  try {
    const lambdaUrl = process.env.LAMBDA_URL;

    if (!lambdaUrl) {
      return res.status(500).json({ error: '環境変数が設定されていません' });
    }

    const response = await fetch(lambdaUrl);
    const data = await response.json();

    return res.status(200).json(data);
  } catch (error) {
    return res.status(500).json({ error: 'データ取得に失敗しました' });
  }
}