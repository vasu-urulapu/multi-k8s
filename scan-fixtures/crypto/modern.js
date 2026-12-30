// TEST DATA: post-quantum, so a scanner should report it as good.
const crypto = require('crypto');

exports.keyExchange = () => crypto.generateKeyPairSync('ml-kem-768');
exports.signingKey = () => crypto.generateKeyPairSync('ml-dsa-65');
