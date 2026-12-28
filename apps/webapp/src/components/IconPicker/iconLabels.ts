import type { TFunction } from 'i18next';

/** English names. Those of each language are under `components.iconPicker.icons.*`. */
export const ICON_LABELS: Record<string, string> = {
  IconCash: 'Cash',
  IconBriefcase: 'Briefcase',
  IconHome: 'Home',
  IconBuildingBank: 'Bank',
  IconPlug: 'Plug',
  IconShield: 'Shield',
  IconShoppingCart: 'Shopping cart',
  IconToolsKitchen3: 'Cutlery',
  IconCup: 'Cup',
  IconBasket: 'Basket',
  IconCar: 'Car',
  IconMovie: 'Film',
  IconPlane: 'Plane',
  IconBalloon: 'Balloon',
  IconBike: 'Bicycle',
  IconShirt: 'Shirt',
  IconLego: 'Toy',
  IconBabyCarriage: 'Pram',
  IconSchool: 'School',
  IconStethoscope: 'Stethoscope',
  IconPaw: 'Paw',
  IconPigMoney: 'Piggy bank',
  IconCreditCard: 'Credit card',
  IconHeartHandshake: 'Heart and handshake',
  IconGift: 'Gift',
  IconQuestionMark: 'Question mark',
};

/** A readable name for a category icon, instead of its stored identifier. */
export function getIconLabel(t: TFunction, icon: string): string {
  const label = ICON_LABELS[icon];
  return label
    ? t(`components.iconPicker.icons.${icon}`, label)
    : t('components.iconPicker.otherIcon', 'Selected icon');
}
