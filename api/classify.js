export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Méthode non autorisée' });
    return;
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: 'ANTHROPIC_API_KEY manquante côté serveur (variable d\u2019environnement du déploiement).' });
    return;
  }

  const { records } = req.body || {};
  if (!Array.isArray(records) || records.length === 0) {
    res.status(400).json({ error: 'Aucun disque à classer.' });
    return;
  }

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-5',
        max_tokens: 1000,
        messages: [{
          role: 'user',
          content: 'Voici une collection de vinyls, au format JSON : ' + JSON.stringify(records) + '. Propose un classement original (pas un classement par genre musical classique) qui regroupe ces disques en 3 à 6 catégories évocatrices, basées sur l\'ambiance, le contexte d\'écoute ou des points communs subtils entre les disques. Réponds UNIQUEMENT avec un objet JSON valide, sans texte autour, sans balises markdown, de cette forme exacte : {"categories":[{"nom":"Nom de la catégorie","description":"une phrase courte","ids":["id1","id2"]}]}. Utilise uniquement les id fournis ci-dessus, sans en inventer.',
        }],
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      res.status(502).json({ error: 'Anthropic a refusé la requête.', detail });
      return;
    }

    const data = await response.json();
    const text = (data.content || []).map((b) => b.text || '').join('');
    const clean = text.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(clean);
    res.status(200).json(parsed);
  } catch (e) {
    res.status(500).json({ error: 'Échec du classement IA.', detail: String(e) });
  }
}
