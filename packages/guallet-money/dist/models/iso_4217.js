"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CURRENCIES_ARRAY = exports.CURRENCIES = void 0;
const data_1 = require("./../data/data");
// Thanks to https://github.com/Virtual-Finland-Development/codesets/blob/3de13cc1bec4641d6cf2f025c564c46f54ae4230/src/resources/library/ISO4217Currencies.ts
// for this code
const transformed = data_1.json.$data[0].$data.reduce((acc, blob) => {
    const blobData = blob.$data;
    const name = blobData.find((item) => item.$name === 'CcyNm')?.$data ?? '';
    const code = blobData.find((item) => item.$name === 'Ccy')?.$data ?? '';
    const country = blobData.find((item) => item.$name === 'CtryNm')?.$data ?? '';
    const decimalPlaces = blobData.find((item) => item.$name === 'CcyMnrUnts')?.$data ?? '';
    if (typeof acc[code] === 'undefined') {
        // Pick the first one in the dataset, prevent duplicate ids
        acc[code] = {
            name: `${name}`,
            code: `${code}`,
            country: `${country}`,
            decimalPlaces: decimalPlaces,
        };
    }
    return acc;
}, {});
exports.CURRENCIES = transformed;
exports.CURRENCIES_ARRAY = Object.values(transformed);
