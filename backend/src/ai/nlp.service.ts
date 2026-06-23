export interface ExtractionResult {
  type: 'credit' | 'debit';
  item: string;
  quantity: number;
  unit: string;
  amount_ngn: number;
  confidence: number;
}

export async function extractEntities(transcript: string): Promise<ExtractionResult> {
  const apiKey = process.env.AZURE_OPENAI_API_KEY;
  const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
  const deployment = process.env.AZURE_OPENAI_DEPLOYMENT || 'gpt-4o';

  if (!apiKey || !endpoint) {
    console.log('[MOCK NLP] No Azure API Key found, using mock extraction');
    await new Promise((resolve) => setTimeout(resolve, 500));
    return {
      type: 'credit',
      item: 'Indomie',
      quantity: 3,
      unit: 'cartons',
      amount_ngn: 12000,
      confidence: 0.95
    };
  }

  const prompt = `You are an AI assistant for Nigerian market traders. Your job is to parse a spoken transaction transcript into a strict JSON object.

Extract the following entities:
- type: "credit" (sales, money coming in) or "debit" (purchases, expenses, money going out). Default to "credit" if they say "I sold". Default to "debit" if they say "I bought" or "I paid".
- item: The product name (e.g., "Rice", "Indomie", "Peak Milk").
- quantity: The numeric quantity (e.g., 3). If not stated, default to 1.
- unit: The unit of measurement (e.g., "cartons", "pieces", "bags"). If none, use "units".
- amount_ngn: The total monetary value in Nigerian Naira as a raw number without commas (e.g., 79000). Convert words like "79 thousand" to 79000.
- confidence: A float between 0.0 and 1.0 indicating how confident you are in the extraction based on the clarity of the transcript.

Transcript: "${transcript}"

Return ONLY valid JSON matching this schema, with no markdown formatting or extra text.
{
  "type": "credit" | "debit",
  "item": "string",
  "quantity": number,
  "unit": "string",
  "amount_ngn": number,
  "confidence": number
}`;

  // Azure AI Foundry: use the resource-level endpoint, NOT the project-level endpoint
  // Extract just the resource base URL from the full project endpoint
  const endpointUrl = new URL(endpoint);
  const baseUrl = `${endpointUrl.protocol}//${endpointUrl.host}`;
  const url = `${baseUrl}/openai/deployments/${deployment}/chat/completions?api-version=2024-06-01`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 300,
        temperature: 0,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.error('[Azure NLP] HTTP error:', response.status, errorBody);
      throw new Error(`Azure API returned ${response.status}: ${errorBody}`);
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content?.trim() || '';
    // Strip markdown code blocks if GPT wraps the response
    const jsonStr = text.replace(/^```json\s*/, '').replace(/\s*```$/, '');

    console.log('[Azure NLP] Raw response:', text);
    return JSON.parse(jsonStr) as ExtractionResult;
  } catch (error) {
    console.error('[Azure NLP] Error extracting entities:', error);
    throw new Error('Failed to extract entities from Azure OpenAI');
  }
}
