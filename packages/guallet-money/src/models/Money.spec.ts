import { Money, type MoneyConverter, type RoundingMode } from './Money';
import { Currency } from './Currency';
import {
  MoneyError,
  InvalidAmountError,
  InvalidCurrencyError,
  CurrencyMismatchError,
  DivideByZeroError,
  InvalidExchangeRateError,
} from '../errors';

describe('Money', () => {
  let gbp: Currency;
  let eur: Currency;

  beforeEach(() => {
    gbp = Currency.fromISOCode('GBP');
    eur = Currency.fromISOCode('EUR');
  });

  describe('Factory Methods', () => {
    it('should create money from currency code', () => {
      const money = Money.fromCurrencyCode({
        amount: 100,
        currencyCode: 'GBP',
      });
      expect(money.amount).toBe(100);
      expect(money.currency.code).toBe('GBP');
    });

    it('should create money from currency instance', () => {
      const money = Money.from({ amount: 250.5, currency: eur });
      expect(money.amount).toBe(250.5);
      expect(money.currency).toBe(eur);
    });

    it('should create zero money', () => {
      const zero = Money.zero(gbp);
      expect(zero.amount).toBe(0);
      expect(zero.isZero()).toBe(true);
    });

    it('should throw InvalidAmountError for NaN', () => {
      expect(() =>
        Money.fromCurrencyCode({ amount: Number.NaN, currencyCode: 'GBP' }),
      ).toThrow(InvalidAmountError);
    });

    it('should throw InvalidAmountError for Infinity', () => {
      expect(() =>
        Money.fromCurrencyCode({
          amount: Number.POSITIVE_INFINITY,
          currencyCode: 'GBP',
        }),
      ).toThrow(InvalidAmountError);
      expect(() =>
        Money.fromCurrencyCode({
          amount: Number.NEGATIVE_INFINITY,
          currencyCode: 'GBP',
        }),
      ).toThrow(InvalidAmountError);
    });

    it('should throw InvalidCurrencyError for invalid currency code', () => {
      expect(() =>
        Money.fromCurrencyCode({ amount: 100, currencyCode: 'INVALID' }),
      ).toThrow(InvalidCurrencyError);
    });
  });

  describe('Arithmetic Operations', () => {
    it('should add money', () => {
      const m1 = Money.from({ amount: 100, currency: gbp });
      const m2 = Money.from({ amount: 50, currency: gbp });
      const result = m1.add(m2);

      expect(result.amount).toBe(150);
      expect(m1.amount).toBe(100); // immutable
    });

    it('should add and subtract whole minor units exactly', () => {
      const money = (amount: number) => Money.from({ amount, currency: gbp });

      expect(money(0.1).add(money(0.2)).amount).toBe(0.3);
      expect(money(100.1).subtract(money(100)).amount).toBe(0.1);
    });

    it('should not round fractions when adding and subtracting', () => {
      const money = (amount: number) => Money.from({ amount, currency: gbp });

      expect(money(0.125).add(money(0.25)).amount).toBe(0.375);
      expect(money(1).subtract(money(0.125)).amount).toBe(0.875);
    });

    it('should subtract money', () => {
      const m1 = Money.from({ amount: 100, currency: gbp });
      const m2 = Money.from({ amount: 30, currency: gbp });
      const result = m1.subtract(m2);

      expect(result.amount).toBe(70);
    });

    it('should multiply by number', () => {
      const money = Money.from({ amount: 25, currency: gbp });
      expect(money.multiply(4).amount).toBe(100);
      expect(money.multiply(1.5).amount).toBe(37.5);
      expect(money.multiply(-2).amount).toBe(-50);
    });

    it('should divide by number', () => {
      const money = Money.from({ amount: 100, currency: gbp });
      expect(money.divide(4).amount).toBe(25);
      expect(money.divide(2.5).amount).toBe(40);
      expect(money.divide(-2).amount).toBe(-50);
    });

    it('should sum a list of money', () => {
      const values = [100, 50.5, -30].map((amount) =>
        Money.from({ amount, currency: gbp }),
      );
      const result = Money.sum(values);

      expect(result.amount).toBe(120.5);
      expect(result.currency).toBe(gbp);
      expect(values.map((value) => value.amount)).toEqual([100, 50.5, -30]);
      expect(Money.sum([values[0]]).amount).toBe(100);
    });

    it('should calculate a percentage', () => {
      const balance = Money.from({ amount: 250, currency: gbp });
      const result = balance.percent(10);

      expect(result.amount).toBe(25);
      expect(result.currency).toBe(gbp);
      expect(balance.amount).toBe(250); // immutable
      expect(balance.percent(0).amount).toBe(0);
      expect(balance.percent(2.5).amount).toBe(6.25);
      expect(balance.percent(150).amount).toBe(375);
      expect(balance.percent(-10).amount).toBe(-25);
      expect(balance.negate().percent(10).amount).toBe(-25);
    });

    it('should throw InvalidAmountError for an invalid percentage', () => {
      const money = Money.from({ amount: 100, currency: gbp });
      expect(() => money.percent(Number.NaN)).toThrow(InvalidAmountError);
      expect(() => money.percent(Number.POSITIVE_INFINITY)).toThrow(
        InvalidAmountError,
      );
    });

    it('should throw CurrencyMismatchError when operating on different currencies', () => {
      const gbpMoney = Money.from({ amount: 100, currency: gbp });
      const eurMoney = Money.from({ amount: 100, currency: eur });

      expect(() => gbpMoney.add(eurMoney)).toThrow(CurrencyMismatchError);
      expect(() => gbpMoney.subtract(eurMoney)).toThrow(CurrencyMismatchError);
    });

    it('should throw DivideByZeroError when dividing by zero', () => {
      const money = Money.from({ amount: 100, currency: gbp });
      expect(() => money.divide(0)).toThrow(DivideByZeroError);
      expect(() => money.divide(0)).toThrow('Cannot divide by zero');
    });

    it('should throw InvalidAmountError for invalid multiplier/divisor', () => {
      const money = Money.from({ amount: 100, currency: gbp });
      expect(() => money.multiply(Number.NaN)).toThrow(InvalidAmountError);
      expect(() => money.divide(Number.NaN)).toThrow(InvalidAmountError);
      expect(() => money.multiply(Number.POSITIVE_INFINITY)).toThrow(
        InvalidAmountError,
      );
      expect(() => money.multiply(Number.NEGATIVE_INFINITY)).toThrow(
        InvalidAmountError,
      );
      expect(() => money.divide(Number.POSITIVE_INFINITY)).toThrow(
        InvalidAmountError,
      );
      expect(() => money.divide(Number.NEGATIVE_INFINITY)).toThrow(
        InvalidAmountError,
      );
    });
  });

  describe('ratio', () => {
    it('should divide one value by another', () => {
      const budget = Money.from({ amount: 100, currency: gbp });
      const ratio = (amount: number) =>
        Money.from({ amount, currency: gbp }).ratio(budget);

      expect(ratio(25)).toBe(0.25);
      expect(ratio(120)).toBe(1.2);
      expect(ratio(-50)).toBe(-0.5);
      expect(ratio(0)).toBe(0);
    });

    it('should throw DivideByZeroError when the other value is zero', () => {
      const money = Money.from({ amount: 25, currency: gbp });
      expect(() => money.ratio(Money.zero(gbp))).toThrow(DivideByZeroError);
    });

    it('should throw CurrencyMismatchError for different currencies', () => {
      const money = Money.from({ amount: 25, currency: gbp });
      expect(() => money.ratio(Money.zero(eur))).toThrow(CurrencyMismatchError);
    });
  });

  describe('allocate', () => {
    const allocate = (amount: number, weights: number[], currency = gbp) =>
      Money.from({ amount, currency })
        .allocate(weights)
        .map((share) => share.amount);

    it('should give the leftover pennies to the first shares', () => {
      expect(allocate(100, [1, 1, 1])).toEqual([33.34, 33.33, 33.33]);
      expect(allocate(0.05, [1, 1, 1])).toEqual([0.02, 0.02, 0.01]);
    });

    it('should split in proportion to the weights', () => {
      expect(allocate(100, [70, 30])).toEqual([70, 30]);
      expect(allocate(100, [2, 1])).toEqual([66.67, 33.33]);
      expect(allocate(100, [5])).toEqual([100]);
    });

    it('should split exactly with decimal weights', () => {
      // 0.1 + 0.2 + 0.7 is 0.9999999999999999
      expect(allocate(1, [0.1, 0.2, 0.7])).toEqual([0.1, 0.2, 0.7]);
      expect(allocate(1_000_000_000, [0.1, 0.2, 0.7])).toEqual([
        100_000_000, 200_000_000, 700_000_000,
      ]);
      expect(allocate(10, [1e-7, 3e-7])).toEqual([2.5, 7.5]);
    });

    it('should give nothing to a weight of zero', () => {
      expect(allocate(100, [0, 1, 1, 1])).toEqual([0, 33.34, 33.33, 33.33]);
      expect(allocate(-100, [0, 1])).toEqual([0, -100]);
    });

    it('should split negative amounts like positive ones', () => {
      expect(allocate(-100, [1, 1, 1])).toEqual([-33.34, -33.33, -33.33]);
    });

    it('should use the minor unit of the currency', () => {
      const jpy = Currency.fromISOCode('JPY');
      const kwd = Currency.fromISOCode('KWD');
      expect(allocate(100, [1, 1, 1], jpy)).toEqual([34, 33, 33]);
      expect(allocate(1, [1, 1, 1], kwd)).toEqual([0.334, 0.333, 0.333]);
    });

    it('should round to the currency precision before splitting', () => {
      expect(allocate(10.006, [1, 1])).toEqual([5.01, 5]);
    });

    it('should always add up to the original amount', () => {
      const wrong: string[] = [];
      for (let pennies = -300; pennies <= 300; pennies++) {
        for (const weights of [
          [1, 1, 1],
          [3, 0, 7, 11],
          [0.1, 0.35, 1.5],
        ]) {
          const amount = pennies / 100;
          const total = allocate(amount, weights).reduce((a, b) => a + b);
          if (Math.round(total * 100) !== pennies) {
            wrong.push(`${amount}: ${weights.join()}`);
          }
        }
      }
      expect(wrong).toEqual([]);
    });

    it.each([
      [[]],
      [[0, 0]],
      [[1, -1]],
      [[1, Number.NaN]],
      [[1, Number.POSITIVE_INFINITY]],
    ])('should throw InvalidAmountError for weights %j', (weights) => {
      expect(() => allocate(100, weights)).toThrow(InvalidAmountError);
    });

    it('should keep the pennies of very large amounts', () => {
      const amount = 40_000_000_000_000.02;
      expect(allocate(amount, [1])).toEqual([amount]);
      expect(allocate(amount, [1, 1])).toEqual([
        20_000_000_000_000.01, 20_000_000_000_000.01,
      ]);
    });

    it('should throw InvalidAmountError when the amount is too large', () => {
      // Numbers this large are more than a penny apart
      expect(() => allocate(80_000_000_000_000.02, [1])).toThrow(
        InvalidAmountError,
      );
      expect(() => allocate(1e15, [1, 1])).toThrow(InvalidAmountError);
    });
  });

  describe('List operations', () => {
    const list = (...amounts: number[]) =>
      amounts.map((amount) => Money.from({ amount, currency: gbp }));

    it('should find the lowest and highest values', () => {
      const values = list(20, -5, 100, 9);

      expect(Money.min(values)).toBe(values[1]);
      expect(Money.max(values)).toBe(values[2]);
    });

    it('should not build up floating point error in long lists', () => {
      const repeat = (amount: number, times: number) =>
        list(...Array.from({ length: times }, () => amount));

      expect(Money.sum(repeat(99.99, 100)).amount).toBe(9999);
      expect(Money.sum(repeat(0.01, 10_000)).amount).toBe(100);
      expect(Money.average(repeat(99.99, 100)).amount).toBe(99.99);
      expect(Money.sum(list(0.01, 1e15, -1e15)).amount).toBe(0.01);
    });

    it('should calculate the average', () => {
      const result = Money.average(list(10, 20, 60));

      expect(result.amount).toBe(30);
      expect(result.currency).toBe(gbp);
      expect(Money.average(list(1, 2)).amount).toBe(1.5);
    });

    it('should calculate the median', () => {
      // Sorted as text, the middle value would be 3
      expect(Money.median(list(100, 9, 20, 3, 4)).amount).toBe(9);
      expect(Money.median(list(100, 9, 20, 30)).amount).toBe(25);
    });

    it('should not reorder the list when calculating the median', () => {
      const values = list(100, 9, 20);
      Money.median(values);

      expect(values.map((value) => value.amount)).toEqual([100, 9, 20]);
    });

    describe.each(['sum', 'min', 'max', 'average', 'median'] as const)(
      '%s',
      (operation) => {
        it('should return the value of a single item list', () => {
          expect(Money[operation](list(42)).amount).toBe(42);
        });

        it('should throw CurrencyMismatchError for different currencies', () => {
          const eurMoney = Money.from({ amount: 15, currency: eur });

          expect(() => Money[operation]([...list(10, 20), eurMoney])).toThrow(
            CurrencyMismatchError,
          );
        });

        it('should throw MoneyError for an empty list', () => {
          expect(() => Money[operation]([])).toThrow(MoneyError);
        });
      },
    );
  });

  describe('Helper Methods', () => {
    it('should return absolute value', () => {
      const negative = Money.from({ amount: -50, currency: gbp });
      expect(negative.abs().amount).toBe(50);

      const positive = Money.from({ amount: 50, currency: gbp });
      expect(positive.abs().amount).toBe(50);
    });

    it('should negate amount', () => {
      const positive = Money.from({ amount: 50, currency: gbp });
      expect(positive.negate().amount).toBe(-50);

      const negative = Money.from({ amount: -50, currency: gbp });
      expect(negative.negate().amount).toBe(50);
    });

    it('should round to decimal places', () => {
      const money = Money.from({ amount: 10.556, currency: gbp });
      expect(money.round(2).amount).toBe(10.56);
      expect(money.round(1).amount).toBe(10.6);
      expect(money.round(0).amount).toBe(11);
    });

    it('should round to currency default decimal places', () => {
      const money = Money.from({ amount: 10.556, currency: gbp });
      expect(money.round().amount).toBe(10.56);
    });

    describe('rounding modes', () => {
      it('HALF_UP should round 1.005 to 1.01', () => {
        const m = Money.from({ amount: 1.005, currency: gbp });
        expect(m.round(2, 'HALF_UP').amount).toBe(1.01);
        expect(m.round(2, 'HALF_UP').amount).not.toBe(1);
      });

      it('HALF_EVEN should round 1.005 to 1.00 (bankers rounding)', () => {
        const m = Money.from({ amount: 1.005, currency: gbp });
        expect(m.round(2, 'HALF_EVEN').amount).toBe(1);
      });

      it('HALF_UP vs HALF_EVEN with negative ties', () => {
        const m = Money.from({ amount: -1.005, currency: gbp });
        expect(m.round(2, 'HALF_UP').amount).toBe(-1.01);
        expect(m.round(2, 'HALF_EVEN').amount).toBe(-1);
      });

      it('DOWN, UP, and TOWARDS_ZERO behave as expected', () => {
        const m = Money.from({ amount: 1.2345, currency: gbp });
        expect(m.round(3, 'DOWN').amount).toBe(1.234);
        expect(m.round(3, 'UP').amount).toBe(1.235);
        expect(m.round(3, 'TOWARDS_ZERO').amount).toBe(1.234);
      });
    });

    it('should accept only a rounding mode', () => {
      const money = Money.from({ amount: 2.345, currency: gbp });
      expect(money.round('HALF_UP').amount).toBe(2.35);
      expect(money.round('HALF_EVEN').amount).toBe(2.34);
      expect(money.round('UP').amount).toBe(2.35);
      expect(money.round('DOWN').amount).toBe(2.34);
      expect(money.round('TOWARDS_ZERO').amount).toBe(2.34);

      const jpy = Currency.fromISOCode('JPY');
      expect(Money.from({ amount: 10.2, currency: jpy }).round('UP')).toEqual(
        Money.from({ amount: 11, currency: jpy }),
      );
    });

    it.each(['HALF_UP', 'HALF_EVEN', 'DOWN', 'UP', 'TOWARDS_ZERO'] as const)(
      '%s should not change amounts already at the currency precision',
      (mode) => {
        const changed: number[] = [];
        for (const base of [0, 12_345_600, 1_234_567_890_100]) {
          for (let pennies = -2000; pennies <= 2000; pennies++) {
            const amount = (base + pennies) / 100;
            const rounded = Money.from({ amount, currency: gbp }).round(mode);
            if (rounded.amount !== amount) {
              changed.push(amount);
            }
          }
        }
        expect(changed).toEqual([]);
      },
    );

    it('should keep real fractions of large amounts', () => {
      const round = (amount: number, mode: RoundingMode) =>
        Money.from({ amount, currency: gbp }).round(mode).amount;

      expect(round(10_000_000_000_000.002, 'UP')).toBe(10_000_000_000_000.01);
      expect(round(1_234_567_890_100.0046, 'HALF_UP')).toBe(1_234_567_890_100);
      expect(round(1_234_567_890_100.0046, 'HALF_EVEN')).toBe(
        1_234_567_890_100,
      );
    });

    it('should keep tiny real fractions next to a whole penny', () => {
      const above = Money.from({ amount: 1.000000000001, currency: gbp });
      const below = Money.from({ amount: 0.999999999999, currency: gbp });

      expect(above.round(2, 'UP').amount).toBe(1.01);
      expect(below.round(2, 'DOWN').amount).toBe(0.99);
    });

    it('should detect ties in large calculated amounts', () => {
      const share = Money.from({ amount: 1_000_000.55, currency: gbp }).percent(
        30,
      ); // 300,000.165

      expect(share.round().amount).toBe(300_000.17);
      expect(share.round('HALF_EVEN').amount).toBe(300_000.16);
      expect(share.negate().round().amount).toBe(-300_000.17);
    });

    it('should ignore floating point noise from a subtraction', () => {
      // 0.09999999999999432
      const result = Money.from({ amount: 100.1 - 100, currency: gbp });
      expect(result.round('DOWN').amount).toBe(0.1);
    });

    it('should keep ties exact after adding or subtracting', () => {
      const [a, b] = [5000.03, 5000].map((amount) =>
        Money.from({ amount, currency: gbp }),
      );

      expect(a.subtract(b).divide(2).round().amount).toBe(0.02);
      expect(b.subtract(a).divide(2).round().amount).toBe(-0.02);
      expect(a.add(b.negate()).divide(2).round().amount).toBe(0.02);
      expect(Money.average([a, b.negate()]).round().amount).toBe(0.02);
      expect(Money.average([a.negate(), b]).round().amount).toBe(-0.02);
    });

    it('should keep the pennies of very large amounts', () => {
      const money = Money.from({
        amount: 40_000_000_000_000.02,
        currency: gbp,
      });
      expect(money.round().amount).toBe(40_000_000_000_000.02);
      expect(money.round('UP').amount).toBe(40_000_000_000_000.02);
      expect(money.round('DOWN').amount).toBe(40_000_000_000_000.02);
    });

    it('should ignore floating point noise from earlier operations', () => {
      // 3.3000000000000003
      const total = Money.from({ amount: 1.1 + 2.2, currency: gbp });
      expect(total.round('UP').amount).toBe(3.3);
    });

    it('should throw InvalidAmountError for negative decimalPlaces', () => {
      const money = Money.from({ amount: 10.556, currency: gbp });
      expect(() => money.round(-1)).toThrow(InvalidAmountError);
      expect(() => money.round(-1)).toThrow(
        'Decimal places must be a non-negative integer',
      );
    });

    it('should throw InvalidAmountError for non-integer decimalPlaces', () => {
      const money = Money.from({ amount: 10.556, currency: gbp });
      expect(() => money.round(1.5)).toThrow(InvalidAmountError);
      expect(() => money.round(2.7)).toThrow(InvalidAmountError);
    });

    it('should throw InvalidAmountError for invalid decimalPlaces values', () => {
      const money = Money.from({ amount: 10.556, currency: gbp });
      expect(() => money.round(Number.NaN)).toThrow(InvalidAmountError);
      expect(() => money.round(Number.POSITIVE_INFINITY)).toThrow(
        InvalidAmountError,
      );
      expect(() => money.round(Number.NEGATIVE_INFINITY)).toThrow(
        InvalidAmountError,
      );
    });
  });

  describe('Comparison Methods', () => {
    it('should check equality', () => {
      const m1 = Money.from({ amount: 100, currency: gbp });
      const m2 = Money.from({ amount: 100, currency: gbp });
      const m3 = Money.from({ amount: 50, currency: gbp });
      const m4 = Money.from({ amount: 100, currency: eur });

      expect(m1.equals(m2)).toBe(true);
      expect(m1.equals(m3)).toBe(false);
      expect(m1.equals(m4)).toBe(false);
    });

    it('should compare greater than', () => {
      const m1 = Money.from({ amount: 100, currency: gbp });
      const m2 = Money.from({ amount: 50, currency: gbp });
      const m3 = Money.from({ amount: 100, currency: gbp });

      expect(m1.greaterThan(m2)).toBe(true);
      expect(m2.greaterThan(m1)).toBe(false);
      expect(m1.greaterThan(m3)).toBe(false);
    });

    it('should compare greater than or equal', () => {
      const m1 = Money.from({ amount: 100, currency: gbp });
      const m2 = Money.from({ amount: 50, currency: gbp });
      const m3 = Money.from({ amount: 100, currency: gbp });

      expect(m1.greaterThanOrEqual(m2)).toBe(true);
      expect(m1.greaterThanOrEqual(m3)).toBe(true);
      expect(m2.greaterThanOrEqual(m1)).toBe(false);
    });

    it('should compare less than', () => {
      const m1 = Money.from({ amount: 50, currency: gbp });
      const m2 = Money.from({ amount: 100, currency: gbp });
      const m3 = Money.from({ amount: 50, currency: gbp });

      expect(m1.lessThan(m2)).toBe(true);
      expect(m2.lessThan(m1)).toBe(false);
      expect(m1.lessThan(m3)).toBe(false);
    });

    it('should compare less than or equal', () => {
      const m1 = Money.from({ amount: 50, currency: gbp });
      const m2 = Money.from({ amount: 100, currency: gbp });
      const m3 = Money.from({ amount: 50, currency: gbp });

      expect(m1.lessThanOrEqual(m2)).toBe(true);
      expect(m1.lessThanOrEqual(m3)).toBe(true);
      expect(m2.lessThanOrEqual(m1)).toBe(false);
    });

    it('should throw Error when comparing different currencies', () => {
      const gbpMoney = Money.from({ amount: 100, currency: gbp });
      const eurMoney = Money.from({ amount: 50, currency: eur });

      expect(() => gbpMoney.greaterThan(eurMoney)).toThrow(Error);
    });
  });

  describe('compareTo', () => {
    it('should return -1, 0 or 1', () => {
      const m1 = Money.from({ amount: 50, currency: gbp });
      const m2 = Money.from({ amount: 100, currency: gbp });

      expect(m1.compareTo(m2)).toBe(-1);
      expect(m2.compareTo(m1)).toBe(1);
      expect(m1.compareTo(Money.from({ amount: 50, currency: gbp }))).toBe(0);
    });

    it('should throw CurrencyMismatchError without a converter', () => {
      const gbpMoney = Money.from({ amount: 100, currency: gbp });
      const eurMoney = Money.from({ amount: 100, currency: eur });

      expect(() => gbpMoney.compareTo(eurMoney)).toThrow(CurrencyMismatchError);
    });
  });

  describe('Comparison with a converter', () => {
    // 1 EUR = 0.5 GBP
    const converter: MoneyConverter = (money, target) =>
      money.convertTo(target, money.currency.code === 'EUR' ? 0.5 : 2);

    it('should compare the converted value, not the raw amount', () => {
      const gbpMoney = Money.from({ amount: 60, currency: gbp });
      const eurMoney = Money.from({ amount: 100, currency: eur }); // 50 GBP

      expect(gbpMoney.compareTo(eurMoney, converter)).toBe(1);
      expect(eurMoney.compareTo(gbpMoney, converter)).toBe(-1);
      expect(gbpMoney.greaterThan(eurMoney, converter)).toBe(true);
      expect(gbpMoney.greaterThanOrEqual(eurMoney, converter)).toBe(true);
      expect(gbpMoney.lessThan(eurMoney, converter)).toBe(false);
      expect(gbpMoney.lessThanOrEqual(eurMoney, converter)).toBe(false);
      expect(gbpMoney.equals(eurMoney, converter)).toBe(false);
    });

    it('should treat equivalent values as equal', () => {
      const gbpMoney = Money.from({ amount: 50, currency: gbp });
      const eurMoney = Money.from({ amount: 100, currency: eur });

      expect(gbpMoney.equals(eurMoney, converter)).toBe(true);
      expect(gbpMoney.compareTo(eurMoney, converter)).toBe(0);
      expect(gbpMoney.greaterThanOrEqual(eurMoney, converter)).toBe(true);
      expect(gbpMoney.lessThanOrEqual(eurMoney, converter)).toBe(true);
      expect(gbpMoney.greaterThan(eurMoney, converter)).toBe(false);
      expect(gbpMoney.lessThan(eurMoney, converter)).toBe(false);
    });

    it('should compare in the currency of the receiver', () => {
      const rounding: MoneyConverter = (money, target) =>
        converter(money, target).round();
      const gbpMoney = Money.from({ amount: 0.51, currency: gbp });
      const eurMoney = Money.from({ amount: 1.01, currency: eur });

      // Rounding makes the result depend on the direction:
      // 1.01 EUR is 0.505 GBP, but 0.51 GBP is 1.02 EUR
      expect(gbpMoney.equals(eurMoney, rounding)).toBe(true);
      expect(eurMoney.equals(gbpMoney, rounding)).toBe(false);
    });

    it('should not call the converter for the same currency', () => {
      const spy = vi.fn(converter);
      const m1 = Money.from({ amount: 50, currency: gbp });
      const m2 = Money.from({ amount: 100, currency: gbp });

      expect(m1.lessThan(m2, spy)).toBe(true);
      expect(spy).not.toHaveBeenCalled();
    });

    it('should throw when the converter returns the wrong currency', () => {
      const gbpMoney = Money.from({ amount: 50, currency: gbp });
      const eurMoney = Money.from({ amount: 100, currency: eur });

      expect(() => gbpMoney.compareTo(eurMoney, (money) => money)).toThrow(
        CurrencyMismatchError,
      );
      expect(() => gbpMoney.equals(eurMoney, (money) => money)).toThrow(
        CurrencyMismatchError,
      );
    });
  });

  describe('State Check Methods', () => {
    it('should check if zero', () => {
      expect(Money.zero(gbp).isZero()).toBe(true);
      expect(Money.from({ amount: 10, currency: gbp }).isZero()).toBe(false);
      expect(Money.from({ amount: -10, currency: gbp }).isZero()).toBe(false);
    });

    it('should check if positive', () => {
      expect(Money.from({ amount: 10, currency: gbp }).isPositive()).toBe(true);
      expect(Money.zero(gbp).isPositive()).toBe(false);
      expect(Money.from({ amount: -10, currency: gbp }).isPositive()).toBe(
        false,
      );
    });

    it('should check if negative', () => {
      expect(Money.from({ amount: -10, currency: gbp }).isNegative()).toBe(
        true,
      );
      expect(Money.zero(gbp).isNegative()).toBe(false);
      expect(Money.from({ amount: 10, currency: gbp }).isNegative()).toBe(
        false,
      );
    });
  });

  describe('Currency Conversion', () => {
    it('should convert to another currency', () => {
      const gbpMoney = Money.from({ amount: 100, currency: gbp });
      const eurMoney = gbpMoney.convertTo(eur, 0.85);

      expect(eurMoney.amount).toBe(85);
      expect(eurMoney.currency.code).toBe('EUR');
      expect(gbpMoney.amount).toBe(100); // immutable
    });

    it('should throw InvalidExchangeRateError for invalid exchange rate', () => {
      const money = Money.from({ amount: 100, currency: gbp });
      expect(() => money.convertTo(eur, 0)).toThrow(InvalidExchangeRateError);
      expect(() => money.convertTo(eur, -1)).toThrow(InvalidExchangeRateError);
      expect(() => money.convertTo(eur, Number.NaN)).toThrow(
        InvalidExchangeRateError,
      );
      expect(() => money.convertTo(eur, Number.POSITIVE_INFINITY)).toThrow(
        InvalidExchangeRateError,
      );
      expect(() => money.convertTo(eur, Number.NEGATIVE_INFINITY)).toThrow(
        InvalidExchangeRateError,
      );
    });
  });

  describe('Formatting', () => {
    it('formats exact decimal strings beyond the safe integer range', () => {
      expect(Money.formatDecimal('9007199254740993305e-3', gbp, 'en-GB')).toBe(
        '£9,007,199,254,740,993.31',
      );
    });

    it('formats negative decimal strings', () => {
      expect(Money.formatDecimal('-1234.5', gbp, 'en-GB')).toBe('-£1,234.50');
    });

    it('shows a positive sign only when the rounded amount is not zero', () => {
      const options = { locale: 'en-GB', showPositiveSign: true };
      expect(Money.formatDecimal('1.5', gbp, options)).toBe('+£1.50');
      expect(Money.formatDecimal('0.001', gbp, options)).toBe('£0.00');
      expect(Money.formatDecimal('0', gbp, options)).toBe('£0.00');
      expect(Money.formatDecimal('-2', gbp, options)).toBe('-£2.00');
    });

    it('should format with default options', () => {
      const money = Money.from({ amount: 1234.56, currency: gbp });
      const formatted = money.format();

      expect(formatted).toContain('£');
      expect(formatted).toContain('1,234.56');
    });

    it('should format in different locales', () => {
      const money = Money.from({ amount: 1000, currency: gbp });
      const usFormat = money.format({ locale: 'en-US' });
      const deFormat = money.format({ locale: 'de-DE' });

      expect(usFormat).toContain('£');
      expect(deFormat).toContain('£');
    });

    it('should respect currency decimal places', () => {
      const jpy = Currency.fromISOCode('JPY');
      const money = Money.from({ amount: 1234, currency: jpy });
      const formatted = money.format();

      expect(formatted).not.toContain('.');
    });

    it('should handle negative amounts', () => {
      const money = Money.from({ amount: -100, currency: gbp });
      const formatted = money.format();

      expect(formatted).toContain('-');
    });

    it('should convert to string', () => {
      const money = Money.from({ amount: 100.5, currency: gbp });
      const str = money.toString();
      expect(str).toContain('£');
      expect(str).toContain('100.50');
    });

    it('should convert to JSON', () => {
      const money = Money.from({ amount: 100, currency: gbp });
      expect(money.toJSON()).toEqual({
        amount: 100,
        currency: 'GBP',
      });
      expect(JSON.stringify(money)).toBe('{"amount":100,"currency":"GBP"}');
    });

    it('should format with currency symbol by default', () => {
      const money = Money.from({ amount: 100, currency: gbp });
      const formatted = money.format();
      expect(formatted).toContain('£');
      expect(formatted).not.toContain('GBP');
    });

    it('should format with currency code when useSymbol is false', () => {
      const money = Money.from({ amount: 100, currency: gbp });
      const formatted = money.format({ useSymbol: false });
      expect(formatted).toContain('GBP');
      expect(formatted).toContain('100');
    });

    it('should format with currency symbol when useSymbol is true', () => {
      const money = Money.from({ amount: 100, currency: gbp });
      const formatted = money.format({ useSymbol: true });
      expect(formatted).toContain('£');
    });
  });

  describe('Immutability', () => {
    it('should not modify original on operations', () => {
      const original = Money.from({ amount: 100, currency: gbp });
      const other = Money.from({ amount: 50, currency: gbp });

      original.add(other);
      original.subtract(other);
      original.multiply(2);
      original.divide(2);
      original.abs();
      original.negate();
      original.round(2);

      expect(original.amount).toBe(100);
    });
  });

  describe('Complex Scenarios', () => {
    it('should calculate tax and total', () => {
      const price = Money.from({ amount: 100, currency: gbp });
      const tax = price.multiply(0.2); // 20% tax
      const total = price.add(tax);

      expect(tax.amount).toBe(20);
      expect(total.amount).toBe(120);
    });

    it('should split amount evenly', () => {
      const total = Money.from({ amount: 100, currency: gbp });
      const perPerson = total.divide(3).round(2);

      expect(perPerson.amount).toBe(33.33);
    });

    it('should chain multiple operations', () => {
      const result = Money.from({ amount: 100, currency: gbp })
        .add(Money.from({ amount: 50, currency: gbp }))
        .subtract(Money.from({ amount: 25, currency: gbp }))
        .multiply(2)
        .divide(5)
        .round(2);

      expect(result.amount).toBe(50);
    });

    it('should find max and min', () => {
      const amounts = [
        Money.from({ amount: 100, currency: gbp }),
        Money.from({ amount: 50, currency: gbp }),
        Money.from({ amount: 150, currency: gbp }),
        Money.from({ amount: 75, currency: gbp }),
      ];

      const max = amounts.reduce(
        (a, b) => (a.greaterThan(b) ? a : b),
        amounts[0],
      );
      const min = amounts.reduce((a, b) => (a.lessThan(b) ? a : b), amounts[0]);

      expect(max.amount).toBe(150);
      expect(min.amount).toBe(50);
    });

    it('should handle floating point precision', () => {
      const m1 = Money.from({ amount: 0.1, currency: gbp });
      const m2 = Money.from({ amount: 0.2, currency: gbp });
      const result = m1.add(m2).round(2);

      expect(result.amount).toBe(0.3);
    });
  });

  it('formats an amount in a currency that the package leaves out', () => {
    const options = { locale: 'en-GB', showPositiveSign: true };
    const format = (amount: number, code: string) =>
      Money.formatAmount(amount, code, options).replace(/\s/g, ' ');

    expect(() => Currency.fromISOCode('XAU')).toThrow(InvalidCurrencyError);
    expect(format(1250.5, 'XAU')).toBe('+XAU 1,250.50');
    expect(format(-1250.5, 'XAU')).toBe('-XAU 1,250.50');
    expect(format(12.5, 'GBP')).toBe(
      Money.fromCurrencyCode({ amount: 12.5, currencyCode: 'GBP' }).format(
        options,
      ),
    );
  });
});
