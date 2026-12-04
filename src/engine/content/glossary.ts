/**
 * MORPH editorial glossary. These are general definitions written by MORPH (origin "editorial"),
 * never product facts: an entry is shown only when its term appears in the product's official
 * text, and the UI labels it "Définition éditoriale MORPH".
 */
import type { ProductModel } from '../../data/model/product';
import type { SourceRef } from '../../data/model/provenance';
import type { GlossaryEntry } from '../types';

interface GlossaryDefinition {
  readonly term: string;
  readonly pattern: RegExp;
  readonly definition: string;
}

export const GLOSSARY: readonly GlossaryDefinition[] = [
  { term: 'Gravel', pattern: /\bgravel\b/i, definition: 'Pratique du vélo sur routes et chemins non revêtus : graviers, pistes, chemins de terre.' },
  { term: 'Bikepacking', pattern: /bikepacking/i, definition: 'Voyage à vélo en autonomie, avec des sacoches fixées directement sur le vélo.' },
  { term: 'Mono plateau', pattern: /mono plateau|1x12/i, definition: 'Un seul plateau à l’avant : les vitesses se changent uniquement à l’arrière, ce qui simplifie l’usage.' },
  { term: 'Cassette', pattern: /cassette/i, definition: 'Ensemble de pignons monté sur la roue arrière ; « 11/44 » désigne le plus petit et le plus grand pignon.' },
  { term: 'Freins à disque hydrauliques', pattern: /freins? à disques? hydrauliques?|freinage hydraulique/i, definition: 'Un liquide transmet la pression du levier aux étriers, qui pincent un disque fixé sur la roue.' },
  { term: 'Centerlock', pattern: /centerlock/i, definition: 'Fixation du disque de frein sur le moyeu par cannelures et bague de serrage, plutôt que par vis.' },
  { term: 'Flare', pattern: /\bflare\b/i, definition: 'Évasement du bas du cintre vers l’extérieur, qui élargit la prise en main en bas du cintre.' },
  { term: 'Potence', pattern: /potence/i, definition: 'Pièce qui relie le cintre à la fourche ; sa longueur modifie la position sur le vélo.' },
  { term: 'Pivot', pattern: /\bpivot\b/i, definition: 'Tube supérieur de la fourche, qui traverse le cadre et reçoit la potence.' },
  { term: 'Tubeless', pattern: /tubeless/i, definition: 'Montage de pneu sans chambre à air : pneu et jante forment l’enceinte étanche, souvent avec un liquide préventif.' },
  { term: 'Tige de selle', pattern: /tige de selle/i, definition: 'Tube qui relie la selle au cadre et permet d’en régler la hauteur.' },
  { term: 'ISO 4210', pattern: /ISO 4210/i, definition: 'Norme internationale qui fixe des exigences de sécurité pour les bicyclettes.' },
  { term: 'Bouclette', pattern: /bouclette/i, definition: 'Tricot en petites boucles qui épaissit localement le textile pour amortir et limiter les frottements.' },
  { term: 'Élasthanne', pattern: /élasthanne/i, definition: 'Fibre synthétique très élastique, ajoutée en faible proportion pour le maintien.' },
  { term: 'Polyamide', pattern: /polyamide/i, definition: 'Fibre synthétique réputée pour sa résistance à l’abrasion.' },
];

/** Official passages that can contain glossary terms, with their sources. */
export function officialPassages(product: ProductModel): { text: string; source: SourceRef }[] {
  const passages: { text: string; source: SourceRef }[] = [];
  if (product.narrative.catchline) passages.push({ text: product.narrative.catchline.text, source: product.narrative.catchline.source });
  if (product.narrative.designedFor) passages.push({ text: product.narrative.designedFor.text, source: product.narrative.designedFor.source });
  for (const benefit of product.benefits) passages.push({ text: benefit.text, source: benefit.source });
  for (const feature of product.features) passages.push({ text: `${feature.title}\n${feature.body.text}`, source: feature.body.source });
  if (product.trust.labTests) passages.push({ text: product.trust.labTests.text, source: product.trust.labTests.source });
  for (const variant of product.variants) {
    if (variant.composition) passages.push({ text: variant.composition.raw, source: variant.composition.source });
  }
  return passages;
}

export function buildGlossary(product: ProductModel): GlossaryEntry[] {
  const passages = officialPassages(product);
  return GLOSSARY.flatMap((definition): GlossaryEntry[] => {
    const seen = new Set<string>();
    const foundIn = passages
      .filter((passage) => definition.pattern.test(passage.text))
      .map((passage) => passage.source)
      .filter((source) => {
        const key = JSON.stringify(source);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    return foundIn.length > 0 ? [{ term: definition.term, definition: definition.definition, origin: 'editorial', foundIn }] : [];
  });
}
