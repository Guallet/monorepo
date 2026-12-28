import type { TFunction } from 'i18next';

/** A readable name for a category icon, instead of its stored identifier. */
export function getIconLabel(t: TFunction, icon: string): string {
  switch (icon) {
    case 'IconCash':
      return t('components.iconPicker.icons.cash', 'Cash');
    case 'IconBriefcase':
      return t('components.iconPicker.icons.briefcase', 'Briefcase');
    case 'IconHome':
      return t('components.iconPicker.icons.home', 'Home');
    case 'IconBuildingBank':
      return t('components.iconPicker.icons.buildingBank', 'Bank');
    case 'IconPlug':
      return t('components.iconPicker.icons.plug', 'Plug');
    case 'IconShield':
      return t('components.iconPicker.icons.shield', 'Shield');
    case 'IconShoppingCart':
      return t('components.iconPicker.icons.shoppingCart', 'Shopping cart');
    case 'IconToolsKitchen3':
      return t('components.iconPicker.icons.toolsKitchen3', 'Cutlery');
    case 'IconCup':
      return t('components.iconPicker.icons.cup', 'Cup');
    case 'IconBasket':
      return t('components.iconPicker.icons.basket', 'Basket');
    case 'IconCar':
      return t('components.iconPicker.icons.car', 'Car');
    case 'IconMovie':
      return t('components.iconPicker.icons.movie', 'Film');
    case 'IconPlane':
      return t('components.iconPicker.icons.plane', 'Plane');
    case 'IconBalloon':
      return t('components.iconPicker.icons.balloon', 'Balloon');
    case 'IconBike':
      return t('components.iconPicker.icons.bike', 'Bicycle');
    case 'IconShirt':
      return t('components.iconPicker.icons.shirt', 'Shirt');
    case 'IconLego':
      return t('components.iconPicker.icons.lego', 'Toy');
    case 'IconBabyCarriage':
      return t('components.iconPicker.icons.babyCarriage', 'Pram');
    case 'IconSchool':
      return t('components.iconPicker.icons.school', 'School');
    case 'IconStethoscope':
      return t('components.iconPicker.icons.stethoscope', 'Stethoscope');
    case 'IconPaw':
      return t('components.iconPicker.icons.paw', 'Paw');
    case 'IconPigMoney':
      return t('components.iconPicker.icons.pigMoney', 'Piggy bank');
    case 'IconCreditCard':
      return t('components.iconPicker.icons.creditCard', 'Credit card');
    case 'IconHeartHandshake':
      return t(
        'components.iconPicker.icons.heartHandshake',
        'Heart and handshake',
      );
    case 'IconGift':
      return t('components.iconPicker.icons.gift', 'Gift');
    case 'IconQuestionMark':
      return t('components.iconPicker.icons.questionMark', 'Question mark');
    default:
      return t('components.iconPicker.icons.other', 'Selected icon');
  }
}
