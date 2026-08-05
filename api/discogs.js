// Mappe les formats Discogs (souvent verbeux : "Vinyl, LP, Album, Reissue")
// vers les formats simplifiés utilisés dans l'app.
function simplifyFormat(formats) {
  const joined = (formats || []).join(' ').toLowerCase();
  if (joined.includes('box set')) return 'Coffret';
  if (joined.includes('ep')) return 'EP';
  if (joined.includes('single')) return 'Single';
  return 'LP';
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Méthode non autorisée' });
    return;
  }

  const token = process.env.DISCOGS_TOKEN;
  if (!token) {
    res.status(500).json({ error: 'DISCOGS_TOKEN manquante côté serveur (variable d\u2019environnement du déploiement).' });
    return;
  }

  const barcode = String(req.query.barcode || '').replace(/[^0-9]/g, '');
  if (!barcode) {
    res.status(400).json({ error: 'Code-barre manquant ou invalide.' });
    return;
  }

  try {
    const url = `https://api.discogs.com/database/search?type=release&barcode=${encodeURIComponent(barcode)}`;
    const response = await fetch(url, {
      headers: {
        // Discogs exige un User-Agent unique par application, sinon il renvoie une réponse vide.
        'User-Agent': 'SillonApp/1.0 (+https://github.com/)',
        'Authorization': `Discogs token=${token}`,
      },
    });

    if (!response.ok) {
      const detail = await response.text();
      res.status(502).json({ error: 'Discogs a refusé la requête.', detail });
      return;
    }

    const data = await response.json();
    const first = (data.results || [])[0];
    if (!first) {
      res.status(200).json({ found: false });
      return;
    }

    // Le champ "title" de Discogs est généralement formaté "Artiste - Titre".
    const separatorIndex = (first.title || '').indexOf(' - ');
    const artiste = separatorIndex > -1 ? first.title.slice(0, separatorIndex) : '';
    const titre = separatorIndex > -1 ? first.title.slice(separatorIndex + 3) : (first.title || '');

    res.status(200).json({
      found: true,
      titre,
      artiste,
      label: (first.label && first.label[0]) || '',
      annee: first.year ? String(first.year) : '',
      format: simplifyFormat(first.format),
      genre: (first.genre && first.genre[0]) || '',
      pochette: first.cover_image || first.thumb || '',
    });
  } catch (e) {
    res.status(500).json({ error: 'Échec de la recherche Discogs.', detail: String(e) });
  }
}
