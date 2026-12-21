import type { GameConfig, IngredientId, Language, PromoFrameType } from '../../shared/types';
import { roundMoney } from './pricing';

export function calcPromoEffectivePrice(unitPrice: number, buy: number, get: number): number {
  if (buy <= 0 || get < 0) return unitPrice;
  return roundMoney((unitPrice * buy) / (buy + get));
}

export interface PromoValidationInput {
  ingredient: IngredientId;
  unitPrice: number;
  qtyAvailable: number;
  promoType: PromoFrameType;
  promoBuy?: number;
  promoGet?: number;
  freeGiftIngredient?: IngredientId;
  freeGiftQty?: number;
}

export interface PromoValidationResult {
  valid: boolean;
  effectiveUnitPrice: number;
  error?: string;
}

export function validatePromoListing(
  input: PromoValidationInput,
  sellerStock: Record<IngredientId, number>,
  config: GameConfig
): PromoValidationResult {
  const ing = config.ingredients[input.ingredient];
  if (!ing) return { valid: false, effectiveUnitPrice: 0, error: 'Invalid ingredient' };
  if (input.unitPrice <= 0) {
    return { valid: false, effectiveUnitPrice: 0, error: 'Price must be positive' };
  }
  if (input.qtyAvailable <= 0) {
    return { valid: false, effectiveUnitPrice: input.unitPrice, error: 'Quantity must be at least 1' };
  }

  const available = sellerStock[input.ingredient] ?? 0;

  if (input.promoType === 'none') {
    if (input.unitPrice < ing.floorPrice) {
      return {
        valid: false,
        effectiveUnitPrice: input.unitPrice,
        error: `Price ($${input.unitPrice}) cannot be below floor ($${ing.floorPrice})`,
      };
    }
    if (available < input.qtyAvailable) {
      return {
        valid: false,
        effectiveUnitPrice: input.unitPrice,
        error: `Not enough stock (${available} available)`,
      };
    }
    return { valid: true, effectiveUnitPrice: roundMoney(input.unitPrice) };
  }

  if (input.promoType === 'free' || input.promoType === 'combo') {
    const buy = input.promoBuy ?? 0;
    const get = input.promoGet ?? 0;
    if (buy <= 0 || get <= 0) {
      return { valid: false, effectiveUnitPrice: input.unitPrice, error: 'Buy and get counts must be positive' };
    }
    const effective = calcPromoEffectivePrice(input.unitPrice, buy, get);
    if (effective < ing.floorPrice) {
      return {
        valid: false,
        effectiveUnitPrice: effective,
        error: `Effective unit price ($${effective}) is below floor ($${ing.floorPrice})`,
      };
    }
    const requiredStock = buy + get;
    if (available < requiredStock || input.qtyAvailable < requiredStock) {
      return {
        valid: false,
        effectiveUnitPrice: effective,
        error: `Need at least ${requiredStock} units in stock for paid (${buy}) + free (${get})`,
      };
    }
    return { valid: true, effectiveUnitPrice: effective };
  }

  // free_gift promo: "Buy X main ingredient, get Y other ingredient free"
  const buy = input.promoBuy ?? 2;
  const giftQty = input.freeGiftQty ?? 1;
  const giftIng = input.freeGiftIngredient;
  if (!giftIng || giftIng === input.ingredient) {
    return { valid: false, effectiveUnitPrice: input.unitPrice, error: 'Select a different free gift ingredient' };
  }
  if (buy <= 0 || giftQty <= 0) {
    return { valid: false, effectiveUnitPrice: input.unitPrice, error: 'Buy and gift quantities must be positive' };
  }
  if (input.unitPrice < ing.floorPrice) {
    return {
      valid: false,
      effectiveUnitPrice: input.unitPrice,
      error: `Unit price ($${input.unitPrice}) cannot be below floor ($${ing.floorPrice})`,
    };
  }
  if (available < buy || input.qtyAvailable < buy) {
    return {
      valid: false,
      effectiveUnitPrice: input.unitPrice,
      error: `Need at least ${buy} ${ing.name.en} in stock`,
    };
  }
  const giftAvailable = sellerStock[giftIng] ?? 0;
  if (giftAvailable < giftQty) {
    return {
      valid: false,
      effectiveUnitPrice: input.unitPrice,
      error: `Not enough ${config.ingredients[giftIng].name.en} for free gift (${giftAvailable} available)`,
    };
  }
  return { valid: true, effectiveUnitPrice: roundMoney(input.unitPrice) };
}

export function formatPromoLabel(
  promoType: PromoFrameType,
  buy: number | undefined,
  get: number | undefined,
  ingredientName: string,
  freeGiftName: string | undefined,
  freeGiftQty: number | undefined,
  lang: Language
): string {
  if (promoType === 'free' && buy && get) {
    return lang === 'vi'
      ? `Mua ${buy}, tặng ${get} miễn phí`
      : `Buy ${buy}, get ${get} free`;
  }
  if (promoType === 'combo' && buy && get) {
    return lang === 'vi'
      ? `Combo: ${buy + get} với giá của ${buy}`
      : `Combo: ${buy + get} for the price of ${buy}`;
  }
  if (promoType === 'free_gift' && buy && freeGiftName && freeGiftQty) {
    return lang === 'vi'
      ? `Mua ${buy} ${ingredientName}, tặng ${freeGiftQty} ${freeGiftName}`
      : `Buy ${buy} ${ingredientName}, get ${freeGiftQty} ${freeGiftName} free`;
  }
  return '';
}
