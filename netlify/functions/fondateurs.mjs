// Compteur automatique des membres fondateurs.
// GET  : renvoie le nombre de places prises.
// POST : enregistre une inscription (une seule fois par email), puis renvoie le nombre.
// L'email n'est jamais stocké : seule son empreinte SHA-256 l'est, pour éviter les doublons.
import { createHash } from 'node:crypto';
import { getStore, getDeployStore } from '@netlify/blobs';

const TOTAL = 50;
const DEJA_INSCRITS = 3; // inscriptions reçues avant le compteur automatique (23/12/2026)

const json = (data, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export default async (req, context) => {
  // Les aperçus Netlify ont leur propre stockage : les tests ne faussent pas le vrai compteur.
  const store = context.deploy?.context === 'production'
    ? getStore({ name: 'fondateurs', consistency: 'strong' })
    : getDeployStore({ name: 'fondateurs', consistency: 'strong' });

  if (req.method === 'POST') {
    if (req.headers.get('origin') !== new URL(req.url).origin) return json({ erreur: 'origine' }, 403);
    const corps = await req.json().catch(() => null);
    const email = typeof corps?.email === 'string' ? corps.email.trim().toLowerCase() : '';
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ erreur: 'email' }, 400);
    await store.set(createHash('sha256').update(email).digest('hex'), new Date().toISOString());
  }

  const { blobs } = await store.list();
  return json({ total: TOTAL, prises: Math.min(DEJA_INSCRITS + blobs.length, TOTAL) });
};

export const config = {
  path: '/api/fondateurs',
  method: ['GET', 'POST'],
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
