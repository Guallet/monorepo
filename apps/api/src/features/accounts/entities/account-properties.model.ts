export interface CurrentAccountProperties {
  details: {
    accountNumber: string;
    sortCode: string;
  };
  overdraft?: number | null;
}

export interface CreditCardProperties {
  accountNumber: string;
  interestRate?: number | null;
  creditLimit?: number | null;
  cycleDay?: number | string | null;
}

export interface SavingAccountProperties {
  interestRate?: number | null;
}

export interface MortgageAccountProperties {
  propertyValue?: number | null;
  mortgageAmount?: number | null;
  interestRate?: number | null;
  termLength?: number | null;
}

export interface LoanAccountProperties {
  loanAmount?: number | null;
  interestRate?: number | null;
  termLength?: number | null;
}
