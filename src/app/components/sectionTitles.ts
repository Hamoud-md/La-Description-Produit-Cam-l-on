import type { SectionId } from '../../client';
import type { UiStrings } from '../core/i18n';

export function sectionTitle(id: SectionId, t: UiStrings): string {
  const titles: Record<SectionId, string> = {
    hero: '',
    'variant-picker': t.colour,
    'fit-finder': t.fitFinderTitle,
    'size-finder': t.sizeFinderTitle,
    benefits: t.benefitsTitle,
    'key-figures': t.keyFiguresTitle,
    anatomy: t.anatomySectionTitle,
    'spec-explorer': t.specTitle,
    materials: t.materialsTitle,
    durability: t.durabilityTitle,
    care: t.careTitle,
    geometry: t.geometryTitle,
    accessories: t.accessoriesTitle,
    repair: t.repairTitle,
    'guided-questions': t.glossaryTitle,
    reviews: t.reviewsTitle,
    environment: t.environmentTitle,
    transparency: t.transparencyTitle,
  };
  return titles[id];
}
