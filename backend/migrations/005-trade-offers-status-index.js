/**
 * Adds an index on trade_offers.status (#414).
 *
 * fetchOpenTradeOffers filters on status = 'open' on every trade-view load,
 * and the table had no index on that column.
 *
 * Run with: `npm run migrate:up`
 */
exports.up = (pgm) => {
  pgm.createIndex('trade_offers', 'status', { name: 'idx_trade_offers_status' });
};

exports.down = (pgm) => {
  pgm.dropIndex('trade_offers', 'status', { name: 'idx_trade_offers_status' });
};
