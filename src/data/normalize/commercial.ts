/**
 * Commercial snapshot (decision 1): prices are historical data captured by Decathlon's loader.
 * They are isolated here, hidden by default, and always paired with their capture label.
 */
import type { CommercialSnapshot, Offer } from '../model/product';
import { jsonPath, official } from '../model/provenance';
import type { RawSupermodel } from '../raw/schema';

export function captureLabel(captureDate: string | null): string {
  return captureDate
    ? `Prix relevé le ${captureDate} — donnée historique, non contractuelle et non mise à jour.`
    : 'Prix relevé à une date inconnue — donnée historique, non contractuelle et non mise à jour.';
}

export function buildCommercialSnapshot(dataset: string, raw: RawSupermodel, captureDate: string | null): CommercialSnapshot {
  const offers: Offer[] = [];
  raw.models.forEach((model, modelIndex) => {
    model.skus.forEach((sku, skuIndex) => {
      if (sku.price === undefined) return;
      offers.push({
        modelId: model.modelId,
        skuCode: sku.skuCode,
        size: sku.size,
        price: sku.price,
        previousPrice: sku.previousPrice ?? null,
        currency: sku.currency ?? null,
        discountType: sku.discountType ?? null,
        discountRate: sku.discountRate ?? null,
        validFrom: sku.priceStart ?? null,
        validUntil: sku.priceEnd ?? null,
        itemQuantity: sku.itemQuantity ?? null,
        source: official(dataset, jsonPath('models', modelIndex, 'skus', skuIndex, 'price')),
      });
    });
  });
  return {
    displayByDefault: false,
    capturedAt: raw.freshness?.loaderUpdateDate ?? null,
    captureLabel: captureLabel(captureDate),
    offers,
  };
}

/** True when the offer states an end date that is before `now`. Unknown end dates are not "expired". */
export function isOfferExpired(offer: Pick<Offer, 'validUntil'>, now: Date): boolean {
  if (!offer.validUntil) return false;
  const end = Date.parse(offer.validUntil);
  return Number.isFinite(end) && end < now.getTime();
}
