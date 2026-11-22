const MAX_FINAL_AMOUNT_MULTIPLIER = 3;

const maxFinalAmountFor = (basePrice) => Math.round(Number(basePrice || 0) * MAX_FINAL_AMOUNT_MULTIPLIER * 100) / 100;

module.exports = { MAX_FINAL_AMOUNT_MULTIPLIER, maxFinalAmountFor };
