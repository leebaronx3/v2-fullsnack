const { col, fn, where, Op } = require('sequelize');

// Case-insensitive "contains" where % and _ have no special meaning, unlike LIKE.
const contains = (column, text) => where(fn('instr', fn('lower', col(column)), text.toLowerCase()), Op.gt, 0);

module.exports = { contains };
